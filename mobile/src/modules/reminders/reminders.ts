/**
 * Reminder public API — OWNER: Tu. Contract (DATA_CONTRACT §6):
 *   getReminder(sessionId) → Reminder | null   (falls back to the schedule default)
 *   setReminder(sessionId, {enabled, minutesBefore}) → Reminder
 * Sync, no React Native imports. Device notifications live in notifications.ts.
 */
import { addDays, toDateKey, weekStartOf } from '../../shared/dates';
import { newId } from '../../shared/ids';
import { KEYS, read, write } from '../../shared/storage';
import { getHistory } from '../history/history';
import { getRhythm } from '../rhythm/rhythm';
import { getWeekSchedule, getWorkout } from '../workouts/schedule';
import type { NudgeStyle } from './nudge-bank';
import {
  MINUTES_BEFORE, notificationPlan, parseReminders, resolveReminder,
  type MinutesBefore, type PlannedSession, type Reminder, type ScheduledNotification,
} from './reminder-model';
import { DEFAULT_SMART_NUDGE_PREFS, planSmartNudges, type SmartNudgePrefs } from './smart-nudges';

const NUDGE_PREFS_KEY = 'fitlens.smart-nudges';
const STYLES: readonly NudgeStyle[] = ['warm', 'minimal', 'all'];

const load = () => read(KEYS.reminders, [] as Reminder[], { parse: parseReminders });

function parseSmartNudgePrefs(data: unknown): SmartNudgePrefs {
  if (!data || typeof data !== 'object') return DEFAULT_SMART_NUDGE_PREFS;
  const raw = data as Partial<SmartNudgePrefs>;
  return {
    enabled: raw.enabled !== false,
    style: STYLES.includes(raw.style as NudgeStyle) ? (raw.style as NudgeStyle) : 'warm',
  };
}

export function getSmartNudgesPrefs(): SmartNudgePrefs {
  return read(NUDGE_PREFS_KEY, DEFAULT_SMART_NUDGE_PREFS, { parse: parseSmartNudgePrefs });
}

export function setSmartNudgesPrefs(patch: Partial<SmartNudgePrefs>): SmartNudgePrefs {
  const current = getSmartNudgesPrefs();
  const next: SmartNudgePrefs = {
    enabled: patch.enabled ?? current.enabled,
    style: patch.style && STYLES.includes(patch.style) ? patch.style : current.style,
  };
  write(NUDGE_PREFS_KEY, next);
  return next;
}

export function getReminder(sessionId: string | null): Reminder | null {
  return resolveReminder(load(), sessionId);
}

/** True when the session has its own reminder instead of the default. */
export function hasOwnReminder(sessionId: string): boolean {
  return load().some((r) => r.sessionId === sessionId);
}

export function setReminder(sessionId: string | null, patch: { enabled: boolean; minutesBefore: MinutesBefore }): Reminder {
  const list = load();
  const existing = list.find((r) => r.sessionId === sessionId);
  const next: Reminder = {
    id: existing?.id ?? (sessionId === null ? 'rm-default' : newId('rm')),
    sessionId,
    enabled: patch.enabled === true,
    minutesBefore: (MINUTES_BEFORE as readonly number[]).includes(patch.minutesBefore) ? patch.minutesBefore : 15,
  };
  write(KEYS.reminders, [...list.filter((r) => r.sessionId !== sessionId), next]);
  return next;
}

/**
 * Turns the default session reminder on (15 min before) when the user never set one.
 * Used when Build my week gives sessions a time. A default the user switched off stays off.
 * Returns true when it was turned on.
 */
export function enableDefaultReminderIfUnset(): boolean {
  if (load().some((r) => r.sessionId === null)) return false;
  setReminder(null, { enabled: true, minutesBefore: 15 });
  return true;
}

/** Go back to the schedule default for this session. */
export function clearSessionReminder(sessionId: string): void {
  write(KEYS.reminders, load().filter((r) => r.sessionId !== sessionId));
}

/** Sessions of this week and next, shaped for reminders. */
export function upcomingSessions(now: Date = new Date()): PlannedSession[] {
  const monday = weekStartOf(toDateKey(now));
  return [...getWeekSchedule(monday), ...getWeekSchedule(addDays(monday, 7))].map((s) => ({
    ...s,
    title: getWorkout(s.workoutId)?.title ?? 'Workout',
  }));
}

export function pendingSmartNudges(now: Date = new Date()): ScheduledNotification[] {
  const reminders = load();
  const masterEnabled = resolveReminder(reminders, null).enabled;
  const prefs = getSmartNudgesPrefs();
  if (!masterEnabled || !prefs.enabled) return [];

  const today = toDateKey(now);
  const rhythm = getRhythm(today);
  const history = getHistory();
  const latest = history[0] ?? null;
  const threeDaysAgo = addDays(today, -3);
  const lastStoppedByPain = Boolean(latest && latest.stoppedByPain && latest.date >= threeDaysAgo);

  return planSmartNudges(
    {
      sessions: upcomingSessions(now),
      reminders,
      paused: rhythm.paused,
      lastStoppedByPain,
      lastActivityDate: latest?.date ?? null,
      prefs,
    },
    now,
  );
}

export function pendingNotifications(now: Date = new Date()): ScheduledNotification[] {
  const prefs = getSmartNudgesPrefs();
  const upcoming = notificationPlan(upcomingSessions(now), load(), now, prefs.style);
  const nudges = pendingSmartNudges(now);
  return [...upcoming, ...nudges].sort((a, b) => a.at.getTime() - b.at.getTime());
}

export function seedReminders(): void {
  write(KEYS.reminders, [{ id: 'rm-default', sessionId: null, enabled: true, minutesBefore: 15 }]);
}
