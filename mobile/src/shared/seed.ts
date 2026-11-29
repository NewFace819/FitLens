/**
 * Shared sample data — DATA_CONTRACT §8. Loaded once while `fitlens.seed` is
 * unset. Each owner seeds only their own data; this file just calls them.
 * All data is synthetic.
 */
import { seedActivities } from '../modules/activity/activity';
import { seedHistory } from '../modules/history/history';
import { seedProfile } from '../modules/profile/profile';
import { seedReminders } from '../modules/reminders/reminders';
import { seedRhythm } from '../modules/rhythm/rhythm';
import { seedSchedule } from '../modules/workouts/schedule';
import { toDateKey, weekStartOf } from './dates';
import { KEYS, clearAll, read, write } from './storage';

const SEED_VERSION = 3;

export function seedAll(now: Date = new Date()): void {
  const today = toDateKey(now);
  const monday = weekStartOf(today);
  seedProfile();
  seedSchedule(today, monday);
  seedHistory(today, monday);
  seedActivities(today);
  seedRhythm();
  seedReminders();
  write(KEYS.seed, SEED_VERSION);
}

export function ensureSeeded(now?: Date): void {
  if (read<unknown>(KEYS.seed, null) !== SEED_VERSION) seedAll(now);
}

/** "Reset sample data": wipe every fitlens.* key, then seed again. */
export function resetSampleData(now?: Date): void {
  clearAll();
  seedAll(now);
}
