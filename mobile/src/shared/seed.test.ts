/**
 * App start data (#40): the release APK starts clean, debug builds keep the sample data,
 * and sample data never overwrites workouts the user logged themselves.
 */
import { getHistory } from '../modules/history/history';
import type { HistoryEntry } from '../modules/history/history-model';
import { getReminder, setReminder } from '../modules/reminders/reminders';
import { getWeekSchedule } from '../modules/workouts/schedule';
import { weekStartOf } from './dates';
import { hasUserHistory, prepareStartData } from './seed';
import { hydrate, KEYS, read, write } from './storage';

// Thursday 2026-11-12, 10:00 local.
const NOW = new Date(2026, 10, 12, 10, 0);
const MONDAY = weekStartOf('2026-11-12');

const userWorkout: HistoryEntry = {
  id: 'hs-user-1',
  sessionId: null,
  workoutId: 'tpl-upper',
  date: '2026-11-10',
  durationSec: 1800,
  stoppedByPain: false,
  sets: [{ exerciseId: 'bench-press', kg: 40, reps: 8 }],
};

beforeEach(async () => {
  await hydrate(null); // empty device
});

describe('release build (no sample data)', () => {
  test('a fresh install has no history, no planned sessions and no sample marker', () => {
    prepareStartData(false, NOW);
    expect(getHistory()).toEqual([]);
    expect(getWeekSchedule(MONDAY)).toEqual([]);
    expect(read(KEYS.seed, null)).toBe(null);
    expect(hasUserHistory()).toBe(false);
  });

  test('a fresh install still gets the default reminder setting', () => {
    prepareStartData(false, NOW);
    expect(getReminder(null)).toMatchObject({ enabled: true, minutesBefore: 15 });
  });

  test('a reminder the user changed is kept on the next start', () => {
    prepareStartData(false, NOW);
    setReminder(null, { enabled: false, minutesBefore: 15 });
    prepareStartData(false, NOW);
    expect(getReminder(null)).toMatchObject({ enabled: false });
  });

  test("the user's own workouts are kept", () => {
    write(KEYS.history, [userWorkout]);
    prepareStartData(false, NOW);
    expect(getHistory().map((h) => h.id)).toEqual(['hs-user-1']);
  });
});

describe('debug build (sample data)', () => {
  test('a fresh install loads the sample data', () => {
    prepareStartData(true, NOW);
    expect(getHistory().length).toBeGreaterThan(0);
    expect(getWeekSchedule(MONDAY).length).toBeGreaterThan(0);
    expect(hasUserHistory()).toBe(false); // all of it is sample data
  });

  test('sample data never overwrites workouts the user logged, even after a seed version change', () => {
    write(KEYS.seed, 1); // an older seed version, so ensureSeeded alone would reseed
    write(KEYS.history, [userWorkout]);
    prepareStartData(true, NOW);
    expect(getHistory().map((h) => h.id)).toEqual(['hs-user-1']);
  });

  test('a workout logged on top of the sample data counts as user history', () => {
    prepareStartData(true, NOW);
    write(KEYS.history, [...getHistory(), userWorkout]);
    expect(hasUserHistory()).toBe(true);
  });
});
