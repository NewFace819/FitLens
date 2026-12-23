/**
 * The one "what do I do now" action pinned above the dock on Home.
 * Pure: the screen gathers the facts, this picks the label and what a tap should do.
 * Order matters: an unfinished workout beats today's plan, so Home never invites a second start.
 */
export type NextStepInput = {
  /** Day selected in the week strip (YYYY-MM-DD). */
  date: string;
  /** Today (YYYY-MM-DD). */
  today: string;
  live?: { title: string; detail: string } | null;
  /** A session planned on the selected day. */
  planned?: { id: string; name: string; minutes?: number; exercises?: number; time?: string | null } | null;
  /**
   * Training finished today, if any. historyId null = marked as done in Plan, so there is no recap.
   * stoppedForPain: the workout ended because something hurt.
   */
  doneToday?: { historyId: string | null; stoppedForPain?: boolean } | null;
  week: { done: number; goal: number };
  /** The next planned session after today's, if the user has a plan. */
  next?: { name: string; date: string } | null;
};

export type NextStepAction =
  | { type: 'today' }
  | { type: 'resume' }
  | { type: 'start'; sessionId: string }
  | { type: 'recap'; historyId: string }
  | { type: 'plan'; build?: boolean };

export type NextStep = { label: string; hint: string; action: NextStepAction };

const dayName = (date: string) =>
  new Date(date + 'T12:00:00').toLocaleDateString('en', { weekday: 'short' });
const shortDate = (date: string) =>
  new Date(date + 'T12:00:00').toLocaleDateString('en', { weekday: 'short', month: 'short', day: 'numeric' });

export function nextStep(input: NextStepInput): NextStep {
  const { date, today, live, planned, doneToday, week, next } = input;
  if (date !== today) {
    return { label: 'Back to today', hint: `Showing ${shortDate(date)}`, action: { type: 'today' } };
  }
  if (live) {
    return { label: `Resume ${live.title}`, hint: live.detail, action: { type: 'resume' } };
  }
  if (planned) {
    const hint = [
      planned.minutes ? `About ${planned.minutes} min` : null,
      planned.exercises ? `${planned.exercises} exercises` : null,
      planned.time ?? null,
    ]
      .filter(Boolean)
      .join(' · ');
    return { label: `Start ${planned.name}`, hint, action: { type: 'start', sessionId: planned.id } };
  }
  if (doneToday?.historyId) {
    return {
      label: 'See today’s recap',
      hint: `${week.done} of ${week.goal} sessions this week`,
      action: { type: 'recap', historyId: doneToday.historyId },
    };
  }
  if (next) {
    return { label: 'See your week', hint: `Next: ${next.name} · ${dayName(next.date)}`, action: { type: 'plan' } };
  }
  return { label: 'Plan your week', hint: 'Takes about a minute', action: { type: 'plan', build: true } };
}

/** One line for today's card when nothing is running or planned on the selected day. */
export function quietDayLine(
  input: Pick<NextStepInput, 'date' | 'today' | 'doneToday' | 'next'> & {
    /** Runs, walks and other activities saved today. */
    activitiesToday?: number;
  },
): {
  title: string;
  detail: string;
} {
  const { date, today, doneToday, next, activitiesToday = 0 } = input;
  if (date > today) return { title: 'Nothing planned', detail: 'Open Plan to add a workout on this day.' };
  if (doneToday?.stoppedForPain) {
    return { title: 'Take it easy today', detail: 'You stopped because something hurt. Rest, and come back when it feels better.' };
  }
  if (doneToday) return { title: 'Done for today', detail: 'Nice work. Rest is part of training too.' };
  if (activitiesToday > 0) return { title: 'You moved today', detail: 'Every bit of movement counts.' };
  if (next) return { title: 'Rest day', detail: 'Recovery counts too.' };
  return { title: 'Nothing planned today', detail: 'Plan your week to get a schedule that fits you.' };
}
