"""FitLens backend: one endpoint that asks Gemini to arrange a safe weekly plan.

Run locally:  uvicorn app.main:app --reload   (from backend/, with GEMINI_API_KEY in .env)
Deployed on Vercel: it finds the FastAPI `app` in app/main.py automatically (backend/vercel.json).

Error contract (the app treats every non-200 as "use the on-device suggestion"):
  422 bad input · 429 too many requests or this week's AI weeks used up (detail "weekly_limit")
  502 the LLM answer broke a rule · 503 LLM not available or the server's daily budget is spent
No auth yet (no accounts in the app). The app sends an anonymous random install id in the
X-FitLens-Install header; quota.py caps AI weeks per install per week and Gemini calls per day.
"""

import logging
import os
import threading
import time
from collections import defaultdict, deque
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, Header, HTTPException, Request

from .llm import GeminiPlanner, LlmUnavailable
from .planner import InvalidPlan, PlanLlm, make_plan
from .quota import INSTALL_ID, Quota, today_vn
from .schemas import PlanRequest, PlanResponse

HERE = Path(__file__).parent
PROMPT = (HERE / "prompts" / "plan_v1.md").read_text(encoding="utf-8")
log = logging.getLogger("fitlens")


class RateLimiter:
    """Sliding window per client IP, in memory of one instance (best-effort on serverless, see quota.py)."""

    def __init__(self, per_minute: int):
        self.per_minute = per_minute
        self._hits: dict[str, deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def allow(self, key: str, now: float | None = None) -> bool:
        now = time.monotonic() if now is None else now
        with self._lock:
            hits = self._hits[key]
            while hits and now - hits[0] > 60:
                hits.popleft()
            if len(hits) >= self.per_minute:
                return False
            hits.append(now)
            return True


def client_ip(request: Request) -> str:
    # Vercel (and most hosts) put the real client first in X-Forwarded-For.
    forwarded = request.headers.get("x-forwarded-for", "")
    return forwarded.split(",")[0].strip() or (request.client.host if request.client else "unknown")


def default_llm() -> PlanLlm | None:
    key = os.getenv("GEMINI_API_KEY", "").strip()
    if not key:
        return None
    primary = os.getenv("GEMINI_MODEL", "gemini-3.8-flash").strip()
    fallbacks = os.getenv("GEMINI_FALLBACK_MODELS", "gemini-flash-lite-latest")
    models = [primary] + [m.strip() for m in fallbacks.split(",") if m.strip() and m.strip() != primary]
    return GeminiPlanner(key, models)


def create_app(
    llm: PlanLlm | None = None,
    per_minute: int | None = None,
    quota: Quota | None = None,
    clock=today_vn,
) -> FastAPI:
    app = FastAPI(title="FitLens API", version="0.1.0", docs_url="/docs", redoc_url=None)
    limiter = RateLimiter(per_minute or int(os.getenv("RATE_LIMIT_PER_MINUTE", "6")))
    quota = quota or Quota(
        weekly_limit=int(os.getenv("WEEKLY_PLAN_LIMIT", "3")),
        daily_limit=int(os.getenv("DAILY_LLM_LIMIT", "500")),
    )

    @app.get("/health")
    def health() -> dict:
        return {"ok": True, "llm": llm is not None}

    @app.post("/v1/plan", response_model=PlanResponse)
    def plan(
        req: PlanRequest,
        request: Request,
        x_fitlens_install: str | None = Header(default=None),
    ) -> PlanResponse:
        if req.week_start.weekday() != 0:
            raise HTTPException(422, "week_start must be a Monday")
        ip = client_ip(request)
        if not limiter.allow(ip):
            raise HTTPException(429, "Too many requests. Try again in a minute.")
        # Without a valid install id, everyone behind one IP shares a single weekly allowance.
        install = x_fitlens_install if x_fitlens_install and INSTALL_ID.match(x_fitlens_install) else f"ip:{ip}"
        day = clock()
        if quota.weekly_left(install, day) <= 0:
            raise HTTPException(429, "weekly_limit")
        if llm is None:
            raise HTTPException(503, "Plan suggestions are not configured on this server.")
        if not quota.take_daily(day):
            log.warning("daily llm budget spent")
            raise HTTPException(503, "Plan suggestions are busy. Try again tomorrow.")
        try:
            result = make_plan(req, llm, PROMPT)
            result.left_this_week = quota.record_success(install, day)
            return result
        except LlmUnavailable as e:
            log.warning("llm unavailable: %s", e)
            raise HTTPException(503, "Plan suggestions are busy. Try again later.") from e
        except (InvalidPlan, ValueError) as e:
            log.warning("invalid plan from llm: %s", e)
            raise HTTPException(502, "The suggestion didn't pass the safety checks.") from e

    return app


load_dotenv(HERE.parent / ".env")
app = create_app(default_llm())
