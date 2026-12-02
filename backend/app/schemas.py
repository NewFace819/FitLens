"""Request and response shapes for POST /v1/plan.

Privacy: every model forbids extra fields, so a client cannot send a name, email or free text.
The profile is already coarse (goal, experience, numbers, enum lists); nothing identifies a person.
Enum values match docs/design/DATA_CONTRACT.md section 1.
"""

from datetime import date
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

Goal = Literal["habit", "strength", "muscle", "endurance"]
# The app uses these (mobile/src/shared/constants.ts EXPERIENCES); the contract doc still lists older names.
Experience = Literal["beginner", "intermediate", "advanced"]
Region = Literal["knees", "back", "wrists", "shoulders", "ankles", "hips"]
Equipment = Literal["dumbbells", "bands", "mat", "bench", "barbell", "machine"]
Muscle = Literal["chest", "back", "shoulders", "arms", "legs", "glutes", "core"]
AdjustReason = Literal["pain", "hard", "easy"]

Id = Field(min_length=1, max_length=64, pattern=r"^[a-z0-9][a-z0-9-]*$")
ShortText = Field(min_length=1, max_length=80)


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class PlanProfile(Strict):
    goal: Goal
    experience: Experience = "beginner"
    days_per_week: int = Field(ge=2, le=5)
    minutes: int = Field(ge=10, le=120)
    equipment: list[Equipment] = Field(default_factory=list, max_length=6)
    avoid_regions: list[Region] = Field(default_factory=list, max_length=6)


class PlanAdjust(Strict):
    """What the app's rules already decided after last week's check-in (draft-model.js adjustFor)."""

    reason: AdjustReason | None = None
    # Sessions to place. Late in the week the app asks for fewer (only the days left), down to 1.
    days_per_week: int = Field(ge=1, le=5)
    minutes: int = Field(ge=10, le=120)


class Candidate(Strict):
    """A workout the app has already checked as safe for this profile (equipment and avoided areas)."""

    id: str = Id
    title: str = ShortText
    minutes: int = Field(ge=1, le=240)
    goals: list[Goal] = Field(default_factory=list, max_length=4)
    muscles: list[Muscle] = Field(default_factory=list, max_length=7)
    regions: list[Region] = Field(default_factory=list, max_length=6)
    equipment: list[Equipment] = Field(default_factory=list, max_length=6)
    exercises: list[str] = Field(default_factory=list, max_length=20)


class PlanRequest(Strict):
    week_start: date
    # First day still available (0 = Monday … 6 = Sunday). Days before it are already over.
    first_day_offset: int = Field(default=0, ge=0, le=6)
    profile: PlanProfile
    adjust: PlanAdjust
    candidates: list[Candidate] = Field(min_length=1, max_length=40)


class PlannedSession(BaseModel):
    workout_id: str
    date: date
    reason: str


class PlanResponse(BaseModel):
    source: Literal["gemini"] = "gemini"
    model: str
    summary: str
    sessions: list[PlannedSession]
    # AI weeks this install may still ask for this calendar week (after this one).
    left_this_week: int | None = None


# What Gemini must return (sent as its response schema). Kept flat and small on purpose.
class LlmSession(BaseModel):
    workout_id: str
    day_offset: int  # 0 = Monday … 6 = Sunday
    reason: str


class LlmPlan(BaseModel):
    summary: str
    sessions: list[LlmSession]
