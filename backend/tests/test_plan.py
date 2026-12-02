"""POST /v1/plan with a fake LLM: the server must reject anything that breaks the rules."""

import pytest
from fastapi.testclient import TestClient

from app.llm import LlmUnavailable
from app.main import RateLimiter, create_app
from app.schemas import LlmPlan, LlmSession

UPPER = {"id": "tpl-upper", "title": "Upper Body", "minutes": 30, "goals": ["strength"],
         "muscles": ["chest", "arms"], "regions": ["shoulders", "wrists"], "equipment": ["dumbbells"],
         "exercises": ["Bench Press", "Lat Pulldown"]}
LOWER = {"id": "tpl-lower", "title": "Lower Body", "minutes": 30, "goals": ["strength"],
         "muscles": ["legs", "glutes"], "regions": ["knees", "hips"], "equipment": [],
         "exercises": ["Goblet Squat"]}
FULL = {"id": "tpl-full", "title": "Full Body", "minutes": 25, "goals": ["habit"],
        "muscles": ["legs", "chest", "core"], "regions": ["knees"], "equipment": [],
        "exercises": ["Push-up", "Squat"]}


def body(**over):
    req = {
        "week_start": "2026-11-30",
        "profile": {"goal": "strength", "experience": "beginner", "days_per_week": 3, "minutes": 30,
                    "equipment": ["dumbbells"], "avoid_regions": []},
        "adjust": {"reason": None, "days_per_week": 3, "minutes": 30},
        "candidates": [UPPER, LOWER, FULL],
    }
    req.update(over)
    return req


class FakeLlm:
    model = "fake-model"

    def __init__(self, answer=None, error=None):
        self.answer, self.error, self.payloads = answer, error, []

    def generate(self, system_prompt, user_payload):
        self.payloads.append(user_payload)
        if self.error:
            raise self.error
        return self.answer


def plan(*sessions, summary="A balanced week."):
    return LlmPlan(summary=summary, sessions=[LlmSession(workout_id=w, day_offset=d, reason="Fresh legs.")
                                              for w, d in sessions])


def client(llm, per_minute=100):
    return TestClient(create_app(llm, per_minute=per_minute))


def test_valid_plan_comes_back_sorted_with_dates():
    llm = FakeLlm(plan(("tpl-full", 4), ("tpl-upper", 0), ("tpl-lower", 2)))
    r = client(llm).post("/v1/plan", json=body())
    assert r.status_code == 200
    data = r.json()
    assert data["source"] == "gemini" and data["model"] == "fake-model"
    assert [(s["workout_id"], s["date"]) for s in data["sessions"]] == [
        ("tpl-upper", "2026-11-30"), ("tpl-lower", "2026-12-02"), ("tpl-full", "2026-12-04")]


def test_avoided_areas_are_filtered_again_before_the_llm_sees_them():
    llm = FakeLlm(plan(("tpl-upper", 0), ("tpl-upper", 2), ("tpl-upper", 4)))
    req = body(profile={**body()["profile"], "avoid_regions": ["knees"]})
    r = client(llm).post("/v1/plan", json=req)
    assert r.status_code == 200
    sent = llm.payloads[0]
    assert "tpl-upper" in sent and "tpl-lower" not in sent and "tpl-full" not in sent


def test_llm_naming_a_filtered_workout_is_rejected():
    llm = FakeLlm(plan(("tpl-upper", 0), ("tpl-lower", 2), ("tpl-upper", 4)))
    req = body(profile={**body()["profile"], "avoid_regions": ["knees"]})
    assert client(llm).post("/v1/plan", json=req).status_code == 502


def test_missing_equipment_is_filtered():
    llm = FakeLlm(plan(("tpl-lower", 0), ("tpl-full", 2), ("tpl-lower", 4)))
    req = body(profile={**body()["profile"], "equipment": []})
    assert client(llm).post("/v1/plan", json=req).status_code == 200
    assert "tpl-upper" not in llm.payloads[0]


@pytest.mark.parametrize("answer", [
    plan(("tpl-upper", 0), ("tpl-lower", 2)),                         # too few
    plan(("tpl-upper", 0), ("tpl-lower", 0), ("tpl-full", 4)),        # same day twice
    plan(("tpl-upper", 0), ("tpl-lower", 2), ("tpl-full", 7)),        # not a weekday
    plan(("tpl-upper", 0), ("tpl-lower", 2), ("tpl-made-up", 4)),     # invented workout
    plan(("tpl-upper", 0), ("tpl-lower", 2), ("tpl-full", 4), summary="  "),
])
def test_broken_answers_are_rejected(answer):
    assert client(FakeLlm(answer)).post("/v1/plan", json=body()).status_code == 502


def test_session_count_follows_the_adjusted_week_not_the_profile():
    llm = FakeLlm(plan(("tpl-upper", 1), ("tpl-lower", 4)))
    req = body(adjust={"reason": "pain", "days_per_week": 2, "minutes": 21})
    assert client(llm).post("/v1/plan", json=req).status_code == 200
    assert '"last_week": "pain"' in llm.payloads[0]


def test_personal_fields_are_refused():
    req = body(profile={**body()["profile"], "name": "Alex"})
    assert client(FakeLlm()).post("/v1/plan", json=req).status_code == 422
    assert client(FakeLlm()).post("/v1/plan", json={**body(), "email": "a@b.c"}).status_code == 422


def test_week_must_start_on_monday():
    assert client(FakeLlm()).post("/v1/plan", json=body(week_start="2026-12-01")).status_code == 422


def test_llm_outage_is_503():
    r = client(FakeLlm(error=LlmUnavailable("429"))).post("/v1/plan", json=body())
    assert r.status_code == 503


def test_no_key_configured_is_503():
    r = client(None).post("/v1/plan", json=body())
    assert r.status_code == 503
    assert client(None).get("/health").json() == {"ok": True, "llm": False}


def test_rate_limit_per_ip():
    c = client(FakeLlm(plan(("tpl-upper", 0), ("tpl-lower", 2), ("tpl-full", 4))), per_minute=2)
    codes = [c.post("/v1/plan", json=body()).status_code for _ in range(3)]
    assert codes == [200, 200, 429]


def test_rate_limiter_window_slides():
    rl = RateLimiter(1)
    assert rl.allow("ip", now=0) and not rl.allow("ip", now=30) and rl.allow("ip", now=61)


def test_long_text_is_clipped():
    llm = FakeLlm(plan(("tpl-upper", 0), ("tpl-lower", 2), ("tpl-full", 4), summary="word " * 200))
    data = client(llm).post("/v1/plan", json=body()).json()
    assert len(data["summary"]) <= 240


def test_planner_falls_back_to_the_next_model(monkeypatch):
    from app.llm import GeminiPlanner

    calls = []
    good = plan(("tpl-upper", 0), ("tpl-lower", 2), ("tpl-full", 4))

    def fake_call(self, model, system_prompt, user_payload):
        calls.append(model)
        if model == "big":
            raise LlmUnavailable("big: Gemini error 503")
        return good

    monkeypatch.setattr(GeminiPlanner, "_call", fake_call)
    planner = GeminiPlanner("test-key", ["big", "lite"])
    data = client(planner).post("/v1/plan", json=body()).json()
    assert calls == ["big", "lite"] and data["model"] == "lite"


def test_all_models_down_is_503(monkeypatch):
    from app.llm import GeminiPlanner

    def down(self, model, *_):
        raise LlmUnavailable(f"{model}: 429")

    monkeypatch.setattr(GeminiPlanner, "_call", down)
    r = client(GeminiPlanner("test-key", ["big", "lite"])).post("/v1/plan", json=body())
    assert r.status_code == 503


def quota_client(llm, weekly=3, daily=100, day="2026-12-02"):
    from datetime import date as d

    from app.quota import Quota

    return TestClient(create_app(llm, per_minute=100, quota=Quota(weekly, daily), clock=lambda: d.fromisoformat(day)))


GOOD = plan(("tpl-upper", 0), ("tpl-lower", 2), ("tpl-full", 4))
A = {"X-FitLens-Install": "abc123def456ghi7"}
B = {"X-FitLens-Install": "zzz999yyy888xxx7"}


def test_three_ai_weeks_per_install_per_week():
    c = quota_client(FakeLlm(GOOD))
    lefts = [c.post("/v1/plan", json=body(), headers=A).json()["left_this_week"] for _ in range(3)]
    assert lefts == [2, 1, 0]
    r = c.post("/v1/plan", json=body(), headers=A)
    assert r.status_code == 429 and r.json()["detail"] == "weekly_limit"
    assert c.post("/v1/plan", json=body(), headers=B).status_code == 200  # another phone is not affected


def test_failed_answers_do_not_use_up_the_week():
    llm = FakeLlm(plan(("tpl-upper", 0)))  # wrong number of sessions → 502
    c = quota_client(llm)
    assert [c.post("/v1/plan", json=body(), headers=A).status_code for _ in range(4)] == [502] * 4
    llm.answer = GOOD
    assert c.post("/v1/plan", json=body(), headers=A).json()["left_this_week"] == 2


def test_the_week_resets_on_monday():
    from datetime import date as d

    from app.quota import Quota

    q = Quota(1, 100)
    sunday = TestClient(create_app(FakeLlm(GOOD), per_minute=100, quota=q, clock=lambda: d(2026, 12, 6)))
    monday = TestClient(create_app(FakeLlm(GOOD), per_minute=100, quota=q, clock=lambda: d(2026, 12, 7)))
    assert sunday.post("/v1/plan", json=body(), headers=A).status_code == 200
    assert sunday.post("/v1/plan", json=body(), headers=A).status_code == 429
    assert monday.post("/v1/plan", json=body(), headers=A).status_code == 200


def test_missing_install_id_shares_the_ip_allowance():
    c = quota_client(FakeLlm(GOOD), weekly=1)
    assert c.post("/v1/plan", json=body()).status_code == 200
    assert c.post("/v1/plan", json=body(), headers={"X-FitLens-Install": "BAD!"}).status_code == 429


def test_daily_budget_counts_every_gemini_call():
    llm = FakeLlm(plan(("tpl-upper", 0)))  # rejected answers still cost tokens
    c = quota_client(llm, daily=2)
    codes = [c.post("/v1/plan", json=body(), headers=h).status_code for h in (A, B, A)]
    assert codes == [502, 502, 503]


def test_midweek_the_llm_is_told_the_first_day_and_past_days_are_rejected():
    llm = FakeLlm(plan(("tpl-upper", 2), ("tpl-lower", 4), ("tpl-full", 6)))
    r = client(llm).post("/v1/plan", json=body(first_day_offset=2))
    assert r.status_code == 200
    assert '"first_day": 2' in llm.payloads[0]
    past = FakeLlm(plan(("tpl-upper", 0), ("tpl-lower", 4), ("tpl-full", 6)))
    assert client(past).post("/v1/plan", json=body(first_day_offset=2)).status_code == 502


def test_late_in_the_week_one_session_is_allowed_but_not_more_than_the_days_left():
    one = FakeLlm(plan(("tpl-full", 6)))
    req = body(first_day_offset=6, adjust={"reason": None, "days_per_week": 1, "minutes": 30})
    assert client(one).post("/v1/plan", json=req).status_code == 200
    too_many = FakeLlm(plan(("tpl-full", 5), ("tpl-upper", 6)))
    req = body(first_day_offset=6, adjust={"reason": None, "days_per_week": 2, "minutes": 30})
    r = client(too_many).post("/v1/plan", json=req)
    assert r.status_code == 502 and too_many.payloads == []
