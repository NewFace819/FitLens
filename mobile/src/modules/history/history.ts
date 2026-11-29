/** Owner: npdwuy. Stable facade for check-in, rhythm and seed consumers. */
import { addDays, type DateKey } from '../../shared/dates';
import { KEYS, write } from '../../shared/storage';
import type { HistoryEntry } from './history-model';
export * from './history-repository';

/** Synthetic gym history spanning recent months + last-year baseline. Never real data. */
export function seedHistory(today: DateKey, monday: DateKey): void {
  const workouts = ['tpl-upper', 'tpl-lower', 'tpl-full'] as const;
  const entries: HistoryEntry[] = [];

  const setsForWorkout = (workoutId: string, intensityBump: number) => {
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
  };

  const add = (date: DateKey, workoutId: string, durationMin: number, intensityBump = 0) => {
    if (date > today) return;
    entries.push({
      id: `hs-seed${entries.length}`,
      sessionId: null,
      workoutId,
      date,
      durationSec: durationMin * 60,
      stoppedByPain: false,
      sets: setsForWorkout(workoutId, intensityBump),
    });
  };

  // Recent 16 weeks (~4 months) of gym sessions. Week 7 is a light deload week (1 session)
  // so the active consecutive-goal streak remains 6 weeks matching the rhythm contract.
  for (let w = 16; w >= 1; w--) {
    const start = addDays(monday, -7 * w);
    const bump = Math.floor((16 - w) / 4) + (w <= 4 ? 1 : 0) + (w <= 2 ? 1 : 0);
    const scheduleOffsets = w === 7 ? [2] : w > 7 && w % 3 === 0 ? [0, 2, 4, 5] : [0, 2, 4];
    scheduleOffsets.forEach((dayOffset, i) => {
      const wk = workouts[(w + i) % workouts.length];
      add(addDays(start, dayOffset), wk, 44 + ((w + i) % 4) * 5, bump);
    });
  }

  // Last-year same-season baseline (~55–58 weeks back) for YoY comparison chips
  for (let w = 59; w >= 53; w--) {
    const start = addDays(monday, -7 * w);
    [0, 3].forEach((dayOffset, i) => {
      add(addDays(start, dayOffset), workouts[(w + i) % workouts.length], 38 + i * 6, -2);
    });
  }

  // This week: sample-schedule sessions already in the past (seedSchedule marks those `done`).
  const thisWeek: [number, string][] = [[0, 'tpl-upper'], [2, 'tpl-lower'], [4, 'tpl-full']];
  for (const [day, workoutId] of thisWeek) {
    const date = addDays(monday, day);
    if (date >= today) continue;
    entries.push({
      id: `hs-seednow${day}`,
      sessionId: `ss-seed0${day}`,
      workoutId,
      date,
      durationSec: 48 * 60,
      stoppedByPain: false,
      sets: setsForWorkout(workoutId, 3),
    });
  }
  write(KEYS.history, entries);
}
