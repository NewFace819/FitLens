/**
 * Smart Nudges planner — OWNER: Tu. Pure (no React Native imports).
 *
 * Schedules empathetic, anti-spam local follow-ups across 4 tiers + Post-Pain:
 * - Tier 2 (overdue): +45 min after a timed planned session if not completed
 * - Tier 3 (missed): ≥ 2 missed sessions this week → Quick exercise suggestion next morning
 * - Tier 4A (inactive3): 3 days since last workout/app anchor
 * - Tier 4B (inactive7): 7 days final gentle wave, then silence (true backoff)
 * - Bonus (pain): if the latest workout stopped for pain, replaces all nudges with 1 rest check-in
 *
 * Guardrails:
 * - Max 1 nudge per calendar day (priority: overdue > missed > inactive3 > inactive7).
 * - Quiet hours (21:30–08:00): nudges shift to 08:30 the next morning.
 * - Respects Rhythm pause: paused = true → 0 nudges scheduled.
 */
import { addDays, isDateKey, toDateKey, toLocalDate, weekStartOf, type DateKey } from '../../shared/dates';
import { formatPhrase, pickPhrase, type NudgeStyle } from './nudge-bank';
import type { PlannedSession, Reminder, ScheduledNotification } from './reminder-model';
import { resolveReminder } from './reminder-model';

export const OVERDUE_DELAY_MIN = 45;
export const QUIET_START_MIN = 21 * 60 + 30; // 21:30
export const QUIET_END_MIN = 8 * 60;         // 08:00
export const MORNING_DELIVERY_HOUR = 8;
export const MORNING_DELIVERY_MIN = 30;

export type SmartNudgePrefs = {
  enabled: boolean;
  style: NudgeStyle;
};

export const DEFAULT_SMART_NUDGE_PREFS: SmartNudgePrefs = {
  enabled: true,
  style: 'warm',
};

export type SmartNudgeInput = {
  sessions: PlannedSession[];
  reminders: Reminder[];
  paused: boolean;
  lastStoppedByPain: boolean;
  lastActivityDate: DateKey | null;
  prefs: SmartNudgePrefs;
};

/** Shift any timestamp in quiet hours (21:30–08:00) to 08:30 the next morning. */
export function clampQuietHours(at: Date): Date {
  const mins = at.getHours() * 60 + at.getMinutes();
  if (mins >= QUIET_START_MIN) {
    const next = new Date(at.getFullYear(), at.getMonth(), at.getDate() + 1, MORNING_DELIVERY_HOUR, MORNING_DELIVERY_MIN, 0, 0);
    return next;
  }
  if (mins < QUIET_END_MIN) {
    return new Date(at.getFullYear(), at.getMonth(), at.getDate(), MORNING_DELIVERY_HOUR, MORNING_DELIVERY_MIN, 0, 0);
  }
  return at;
}

export function planSmartNudges(input: SmartNudgeInput, now: Date): ScheduledNotification[] {
  if (!input.prefs.enabled || input.paused) return [];

  const today = toDateKey(now);
  const style = input.prefs.style;

  // Bonus Tier: Post-Pain overrides all other nudges — never push workouts after a pain stop.
  if (input.lastStoppedByPain) {
    const tomorrow = addDays(today, 1);
    const at = clampQuietHours(toLocalDate(tomorrow, '10:00'));
    if (at.getTime() <= now.getTime()) return [];
    return [
      {
        sessionId: `nudge:pain:${tomorrow}`,
        at,
        title: 'Take it easy today',
        body: pickPhrase('pain', `${tomorrow}:pain`, style),
      },
    ];
  }

  const out: ScheduledNotification[] = [];
  const usedDays = new Set<DateKey>();
  const tryAdd = (n: ScheduledNotification) => {
    if (n.at.getTime() <= now.getTime()) return;
    const day = toDateKey(n.at);
    if (usedDays.has(day)) return;
    usedDays.add(day);
    out.push(n);
  };

  // Tier 2: Overdue (+45 min) for timed planned sessions in the next 7 days (when reminder enabled).
  const weekAhead = addDays(today, 7);
  for (const s of input.sessions) {
    if (s.status !== 'planned' || !s.time || !isDateKey(s.date)) continue;
    if (s.date < today || s.date > weekAhead) continue;
    if (!resolveReminder(input.reminders, s.id).enabled) continue;
    const rawAt = new Date(toLocalDate(s.date, s.time).getTime() + OVERDUE_DELAY_MIN * 60_000);
    const at = clampQuietHours(rawAt);
    tryAdd({
      sessionId: `nudge:overdue:${s.id}`,
      at,
      title: `Still up for ${s.title}?`,
      body: formatPhrase(pickPhrase('overdue', `${s.date}:overdue:${s.id}`, style), { workout: s.title }),
    });
  }

  // Tier 3: Missed ≥ 2 planned sessions earlier this week → suggest Quick exercise next morning.
  const monday = weekStartOf(today);
  const missedThisWeek = input.sessions.filter((s) => {
    if (s.status !== 'planned' || !isDateKey(s.date)) return false;
    if (s.date < monday || s.date > today) return false;
    if (s.date < today) return true;
    if (!s.time) return false;
    return toLocalDate(s.date, s.time).getTime() + OVERDUE_DELAY_MIN * 60_000 <= now.getTime();
  }).length;

  if (missedThisWeek >= 2) {
    const tomorrow = addDays(today, 1);
    const at = clampQuietHours(toLocalDate(tomorrow, '09:30'));
    tryAdd({
      sessionId: `nudge:missed:${tomorrow}`,
      at,
      title: 'A 3-minute win?',
      body: pickPhrase('missed', `${tomorrow}:missed`, style),
    });
  }

  // Tier 4A (Day 3) & Tier 4B (Day 7) inactivity nudges, then true backoff (silence after Day 7).
  const anchor = input.lastActivityDate && input.lastActivityDate <= today ? input.lastActivityDate : today;
  const day3 = addDays(anchor, 3);
  tryAdd({
    sessionId: `nudge:inactive3:${day3}`,
    at: clampQuietHours(toLocalDate(day3, '18:00')),
    title: 'Your mascot misses you',
    body: pickPhrase('inactive3', `${day3}:inactive3`, style),
  });

  const day7 = addDays(anchor, 7);
  tryAdd({
    sessionId: `nudge:inactive7:${day7}`,
    at: clampQuietHours(toLocalDate(day7, '18:00')),
    title: 'No rush at all',
    body: pickPhrase('inactive7', `${day7}:inactive7`, style),
  });

  return out.sort((a, b) => a.at.getTime() - b.at.getTime());
}
