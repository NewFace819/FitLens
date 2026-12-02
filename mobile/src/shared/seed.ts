/**
 * Shared sample data — DATA_CONTRACT §8. Loaded once while `fitlens.seed` is
 * unset. Each owner seeds only their own data; this file just calls them.
 * All data is synthetic.
 */
import { seedActivities } from '../modules/activity/activity';
import { getHistory, seedHistory } from '../modules/history/history';
import type { HistoryEntry, SetRecord } from '../modules/history/history-model';
import { seedProfile } from '../modules/profile/profile';
import { seedReminders } from '../modules/reminders/reminders';
import { seedRhythm } from '../modules/rhythm/rhythm';
import { seedSchedule } from '../modules/workouts/schedule';
import { addDays, toDateKey, weekStartOf, type DateKey } from './dates';
import { KEYS, clearAll, read, write } from './storage';

const SEED_VERSION = 3;

function setsForInsightsWorkout(workoutId: string, intensityBump: number): SetRecord[] {
  if (workoutId === 'tpl-lower') {
    return [
      { exerciseId: 'goblet-squat', kg: 20 + intensityBump, reps: 10 },
      { exerciseId: 'goblet-squat', kg: 22 + intensityBump, reps: 10 },
      { exerciseId: 'romanian-deadlift', kg: 50 + intensityBump * 2, reps: 8 },
      { exerciseId: 'leg-press', kg: 110 + intensityBump * 5, reps: 12 },
      { exerciseId: 'calf-raise', kg: 35, reps: 15 },
    ];
  }
  if (workoutId === 'tpl-full') {
    return [
      { exerciseId: 'romanian-deadlift', kg: 55 + intensityBump * 2, reps: 8 },
      { exerciseId: 'bench-press', kg: 50 + intensityBump * 2, reps: 8 },
      { exerciseId: 'seated-row', kg: 45 + intensityBump * 2, reps: 10 },
      { exerciseId: 'goblet-squat', kg: 22 + intensityBump, reps: 10 },
      { exerciseId: 'biceps-curl', kg: 14, reps: 12 },
    ];
  }
  return [
    { exerciseId: 'bench-press', kg: 55 + intensityBump * 2, reps: 8 },
    { exerciseId: 'bench-press', kg: 57.5 + intensityBump * 2, reps: 8 },
    { exerciseId: 'lat-pulldown', kg: 50 + intensityBump * 2, reps: 10 },
    { exerciseId: 'shoulder-press', kg: 24 + intensityBump, reps: 10 },
    { exerciseId: 'triceps-pushdown', kg: 25, reps: 12 },
  ];
}

/**
 * Enrich seeded workout history with multi-month progressive sets (for Monthly Recap)
 * while keeping `seedHistory` itself strictly at 20 entries per history module tests.
 * Week 7 stays a 1-session deload so the consecutive-goal streak remains 6 weeks.
 */
function extendHistoryForInsights(entries: readonly HistoryEntry[], today: DateKey, monday: DateKey): HistoryEntry[] {
  const baseEntries = entries.map((entry) => {
    const weeksAgo = Math.max(0, Math.round((Date.parse(monday) - Date.parse(entry.date)) / (7 * 86400000)));
    const bump = weeksAgo <= 2 ? 3 : weeksAgo <= 4 ? 2 : 1;
    return {
      ...entry,
      durationSec: Math.max(entry.durationSec, 44 * 60),
      sets: setsForInsightsWorkout(entry.workoutId, bump),
    };
  });
  return [...baseEntries, ...buildInsightsSampleHistory(today, 7)];
}

export function buildInsightsSampleHistory(today: DateKey, mostRecentWeek = 1): HistoryEntry[] {
  const monday = weekStartOf(today);
  const workouts = ['tpl-upper', 'tpl-lower', 'tpl-full'] as const;
  const extra: HistoryEntry[] = [];
  const addExtra = (date: DateKey, workoutId: string, durationMin: number, bump: number) => {
    if (date > today) return;
    extra.push({
      id: `hs-insights-${extra.length}`,
      sessionId: null,
      workoutId,
      date,
      durationSec: durationMin * 60,
      stoppedByPain: false,
      sets: setsForInsightsWorkout(workoutId, bump),
    });
  };

  for (let w = 16; w >= mostRecentWeek; w--) {
    const start = addDays(monday, -7 * w);
    const bump = Math.floor((16 - w) / 4) + (w <= 4 ? 1 : 0) + (w <= 2 ? 1 : 0);
    const offsets = w === 7 ? [2] : w > 7 && w % 3 === 0 ? [0, 2, 4, 5] : [0, 2, 4];
    offsets.forEach((dayOffset, i) => {
      addExtra(
        addDays(start, dayOffset),
        workouts[(w + i) % workouts.length],
        44 + ((w + i) % 4) * 5,
        bump,
      );
    });
  }

  for (let w = 59; w >= 53; w--) {
    const start = addDays(monday, -7 * w);
    [0, 3].forEach((dayOffset, i) => {
      addExtra(addDays(start, dayOffset), workouts[(w + i) % workouts.length], 38 + i * 6, -2);
    });
  }

  return extra;
}

export function seedAll(now: Date = new Date()): void {
  const today = toDateKey(now);
  const monday = weekStartOf(today);
  seedProfile();
  seedSchedule(today, monday);
  seedHistory(today, monday);
  write(KEYS.history, extendHistoryForInsights(getHistory(), today, monday));
  seedActivities(today);
  seedRhythm();
  seedReminders();
  write(KEYS.seed, SEED_VERSION);
}

export function ensureSeeded(now?: Date): void {
  if (read<unknown>(KEYS.seed, null) !== SEED_VERSION) seedAll(now);
}

/** Sample history ids come from seedHistory (`hs-seed…`) and extendHistoryForInsights (`hs-insights-…`). */
const SAMPLE_HISTORY_ID = /^hs-(seed|insights-)/;

/** True once the user has logged at least one workout of their own (not sample data). */
export function hasUserHistory(): boolean {
  return getHistory().some((entry) => !SAMPLE_HISTORY_ID.test(entry.id));
}

/**
 * App start (#40). The release APK starts clean: no sample data, only the default reminder
 * setting on a fresh install. Debug builds (`sampleData`) still load the sample data, but never
 * over workouts the user logged themselves, because seedAll overwrites history, schedule,
 * activities and rhythm whenever SEED_VERSION changes.
 */
export function prepareStartData(sampleData: boolean, now?: Date): void {
  if (sampleData) {
    if (!hasUserHistory()) ensureSeeded(now);
    return;
  }
  if (read<unknown>(KEYS.reminders, null) === null) seedReminders();
}

/** "Reset sample data": wipe every fitlens.* key, then seed again. */
export function resetSampleData(now?: Date): void {
  clearAll();
  seedAll(now);
}
