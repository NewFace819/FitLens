/**
 * Rhythm public API — OWNER: Tu. Contract: getRhythm(date) → Rhythm (sync).
 * Writes only `fitlens.rhythm`; reads history and profile through their owners.
 */
import { toDateKey, type DateKey } from '../../shared/dates';
import { KEYS, read, write } from '../../shared/storage';
import { getHistory } from '../history/history';
import { getProfile } from '../profile/profile';
import { getWorkout, listSessions, type Session } from '../workouts/schedule';
import {
  EMPTY_STATE, computeRhythm, parseState, withPause, withProfileGoalChange, withResume, withWeeklyGoal,
  type Rhythm, type RhythmState,
} from './rhythm-model';

const VERSION = 1;
const loadState = (): RhythmState => read(KEYS.rhythm, EMPTY_STATE, { version: VERSION, parse: parseState });
const saveState = (s: RhythmState) => write(KEYS.rhythm, s, VERSION);

/**
 * Plan sessions the user marked as done without recording a workout. They count for the weekly goal,
 * but have no sets or time, so Recap and Insights (built from recorded workouts) leave them out.
 */
export function getMarkedDoneSessions(): Session[] {
  const recorded = new Set(getHistory().map((h) => h.sessionId));
  return listSessions().filter((s) => s.status === 'done' && !recorded.has(s.id));
}

export function getRhythm(date: DateKey = toDateKey(new Date())): Rhythm {
  // A workout stopped before its first set (e.g. "I feel pain" right away) is in History but is not a session.
  const sessions = [
    ...getHistory()
      .filter((h) => h.sets.length > 0)
      .map((h) => ({ id: h.id, date: h.date, title: h.workoutTitle ?? getWorkout(h.workoutId)?.title ?? 'Workout' })),
    ...getMarkedDoneSessions()
      .map((s) => ({ id: s.id, date: s.date, title: getWorkout(s.workoutId)?.title ?? 'Workout' })),
  ];
  return computeRhythm(sessions, loadState(), getProfile().daysPerWeek, date);
}

/**
 * First goal: this week, or next Monday if asked. Once the rhythm is running
 * (an explicit goal or the profile goal with history), changes start next Monday
 * so the week in progress keeps the goal it started with.
 */
export function setWeeklyGoal(weeklyGoal: number, opts: { startNextMonday?: boolean } = {}, date: DateKey = toDateKey(new Date())): Rhythm {
  const running = !['empty', 'scheduled'].includes(getRhythm(date).status);
  saveState(withWeeklyGoal(loadState(), weeklyGoal, date, { startNextMonday: opts.startNextMonday || running }));
  return getRhythm(date);
}

/**
 * Call just before saving a new Profile.daysPerWeek. Once the rhythm is running, the week in
 * progress and the weeks before keep the old goal and the new one counts from next Monday, like
 * setWeeklyGoal. Before that (nothing to judge yet) the new goal simply applies.
 */
export function noteProfileGoalChange(nextGoal: number, date: DateKey = toDateKey(new Date())): void {
  if (['empty', 'scheduled'].includes(getRhythm(date).status)) return;
  saveState(withProfileGoalChange(loadState(), getProfile().daysPerWeek, nextGoal, date));
}

export function pauseRhythm(date: DateKey = toDateKey(new Date())): Rhythm {
  saveState(withPause(loadState(), date));
  return getRhythm(date);
}

export function resumeRhythm(date: DateKey = toDateKey(new Date())): Rhythm {
  saveState(withResume(loadState(), date));
  return getRhythm(date);
}

/** Sample data follows the profile goal (weeklyGoal = null), contract §8. */
export function seedRhythm(): void {
  saveState(EMPTY_STATE);
}
