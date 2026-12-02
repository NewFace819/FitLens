"""Plan logic around the LLM: build the prompt input, then check every answer before it reaches the app.

Rule: the rules decide the facts, the LLM only chooses and explains. The app sends workouts it has
already filtered for safety; here we filter again, ask the LLM to pick and order them, and reject any
answer that names an unknown workout, the wrong number of days, or a workout that breaks the profile.
"""

import json
from datetime import timedelta
from typing import Protocol

from .schemas import Candidate, LlmPlan, PlannedSession, PlanRequest, PlanResponse

MAX_SUMMARY = 240
MAX_REASON = 120


class PlanLlm(Protocol):
    model: str

    def generate(self, system_prompt: str, user_payload: str) -> LlmPlan: ...


class InvalidPlan(ValueError):
    """The LLM answer broke a rule; the app falls back to its own suggestion."""


def safe_candidates(req: PlanRequest) -> list[Candidate]:
    """Defence in depth: drop any workout that needs missing equipment or loads an avoided area."""
    have = set(req.profile.equipment)
    avoid = set(req.profile.avoid_regions)
    return [
        c
        for c in req.candidates
        if set(c.equipment) <= have and not (set(c.regions) & avoid)
    ]


def build_payload(req: PlanRequest, candidates: list[Candidate]) -> str:
    """Only coarse, non-identifying fields go to the LLM (the free tier may be used for training)."""
    return json.dumps(
        {
            "goal": req.profile.goal,
            "experience": req.profile.experience,
            "sessions_this_week": req.adjust.days_per_week,
            "first_day": req.first_day_offset,
            "minutes_per_session": req.adjust.minutes,
            "last_week": req.adjust.reason or "normal",
            "avoid_areas": req.profile.avoid_regions,
            "workouts": [
                {
                    "id": c.id,
                    "title": c.title,
                    "minutes": c.minutes,
                    "goals": c.goals,
                    "muscles": c.muscles,
                    "exercises": c.exercises,
                }
                for c in candidates
            ],
        },
        ensure_ascii=False,
    )


def _clip(text: str, limit: int) -> str:
    text = " ".join(text.split())
    return text if len(text) <= limit else text[: limit - 1].rstrip() + "…"


def validate(req: PlanRequest, candidates: list[Candidate], plan: LlmPlan, model: str) -> PlanResponse:
    known = {c.id for c in candidates}
    want = req.adjust.days_per_week
    if len(plan.sessions) != want:
        raise InvalidPlan(f"expected {want} sessions, got {len(plan.sessions)}")
    offsets = [s.day_offset for s in plan.sessions]
    if any(o < 0 or o > 6 for o in offsets) or len(set(offsets)) != len(offsets):
        raise InvalidPlan("days must be distinct and within Monday-Sunday")
    if any(o < req.first_day_offset for o in offsets):
        raise InvalidPlan("a session is on a day that is already over")
    unknown = [s.workout_id for s in plan.sessions if s.workout_id not in known]
    if unknown:
        raise InvalidPlan(f"unknown workouts: {unknown}")
    if not plan.summary.strip() or any(not s.reason.strip() for s in plan.sessions):
        raise InvalidPlan("summary and reasons must not be empty")
    sessions = sorted(plan.sessions, key=lambda s: s.day_offset)
    return PlanResponse(
        model=model,
        summary=_clip(plan.summary, MAX_SUMMARY),
        sessions=[
            PlannedSession(
                workout_id=s.workout_id,
                date=req.week_start + timedelta(days=s.day_offset),
                reason=_clip(s.reason, MAX_REASON),
            )
            for s in sessions
        ],
    )


def make_plan(req: PlanRequest, llm: PlanLlm, system_prompt: str) -> PlanResponse:
    if 7 - req.first_day_offset < req.adjust.days_per_week:
        raise InvalidPlan("not enough days left this week")
    candidates = safe_candidates(req)
    if not candidates:
        raise InvalidPlan("no safe workouts to choose from")
    plan = llm.generate(system_prompt, build_payload(req, candidates))
    return validate(req, candidates, plan, llm.model)
