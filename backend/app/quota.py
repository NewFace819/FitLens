"""Usage caps that protect the free Gemini quota (and the bill, if billing is ever turned on).

- Weekly: each app install gets WEEKLY_PLAN_LIMIT AI weeks per calendar week (Monday start,
  Asia/Ho_Chi_Minh, the same week the app uses). Only successful answers count.
- Daily: the whole server makes at most DAILY_LLM_LIMIT Gemini calls per day, counted per attempt,
  because a failed or rejected answer still costs tokens.

Counts live in memory of one function instance. On Vercel (serverless) requests may land on
different instances and instances are recycled, so these caps are best-effort: they stop bursts
that hit a warm instance, not a determined caller. The app keeps its own weekly count
(mobile/src/modules/workouts/ai-plan.ts), which is what normal users actually hit. With accounts and
a database (Supabase, later), move both counts to a table keyed by user id.
"""

import re
import threading
from datetime import date, datetime, timedelta, timezone

VN = timezone(timedelta(hours=7))
INSTALL_ID = re.compile(r"^[a-z0-9]{12,40}$")


def today_vn(now: datetime | None = None) -> date:
    return (now or datetime.now(timezone.utc)).astimezone(VN).date()


def week_of(day: date) -> date:
    return day - timedelta(days=day.weekday())


class Quota:
    def __init__(self, weekly_limit: int, daily_limit: int):
        self.weekly_limit = weekly_limit
        self.daily_limit = daily_limit
        self._weekly: dict[tuple[str, date], int] = {}
        self._daily: dict[date, int] = {}
        self._lock = threading.Lock()

    def used_this_week(self, key: str, day: date) -> int:
        with self._lock:
            return self._weekly.get((key, week_of(day)), 0)

    def weekly_left(self, key: str, day: date) -> int:
        return max(0, self.weekly_limit - self.used_this_week(key, day))

    def take_daily(self, day: date) -> bool:
        """Reserve one Gemini call for today; False when the server's daily budget is spent."""
        with self._lock:
            used = self._daily.get(day, 0)
            if used >= self.daily_limit:
                return False
            # Keep only today's counter; old days are never read again.
            self._daily = {day: used + 1}
            return True

    def record_success(self, key: str, day: date) -> int:
        """Counts one AI week for this install; returns how many are left this week."""
        week = week_of(day)
        with self._lock:
            n = self._weekly.get((key, week), 0) + 1
            # Drop counters from earlier weeks so memory stays small.
            self._weekly = {k: v for k, v in self._weekly.items() if k[1] >= week}
            self._weekly[(key, week)] = n
            return max(0, self.weekly_limit - n)
