"""Gemini client (free tier). The only file that talks to Google.

The free tier often answers 503 (overloaded) or 429 (rate limit) for the bigger models, so the
planner tries a short list of models in order and uses the first that answers.
"""

from google import genai
from google.genai import errors, types

from .schemas import LlmPlan


class LlmUnavailable(RuntimeError):
    """Rate-limited, overloaded, timed out or unreachable. The app falls back to its own suggestion."""


class GeminiPlanner:
    def __init__(self, api_key: str, models: list[str], timeout_s: float = 12.0):
        if not models:
            raise ValueError("at least one model is required")
        self.models = models
        self.model = models[0]  # updated to the model that actually answered
        self._client = genai.Client(
            api_key=api_key,
            # One attempt per model: falling back to the next model is faster than retrying a busy one.
            http_options=types.HttpOptions(
                timeout=int(timeout_s * 1000),
                retry_options=types.HttpRetryOptions(attempts=1),
            ),
        )

    def _call(self, model: str, system_prompt: str, user_payload: str) -> LlmPlan:
        try:
            response = self._client.models.generate_content(
                model=model,
                contents=user_payload,
                config=types.GenerateContentConfig(
                    system_instruction=system_prompt,
                    response_mime_type="application/json",
                    response_schema=LlmPlan,
                    temperature=0.4,
                ),
            )
        except errors.APIError as e:
            raise LlmUnavailable(f"{model}: Gemini error {e.code}") from e
        except Exception as e:  # network errors, timeouts
            raise LlmUnavailable(f"{model}: {type(e).__name__}") from e
        if not response.text:
            raise LlmUnavailable(f"{model}: empty response")
        return LlmPlan.model_validate_json(response.text)

    def generate(self, system_prompt: str, user_payload: str) -> LlmPlan:
        failures = []
        for model in self.models:
            try:
                plan = self._call(model, system_prompt, user_payload)
                self.model = model
                return plan
            except LlmUnavailable as e:
                failures.append(str(e))
        raise LlmUnavailable("; ".join(failures))
