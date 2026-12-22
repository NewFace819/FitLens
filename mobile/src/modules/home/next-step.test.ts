import { nextStep, quietDayLine } from './next-step';

const today = '2026-12-02'; // a Wednesday
const base = { date: today, today, week: { done: 0, goal: 3 } };

test('a brand-new user is asked to plan the week', () => {
  expect(nextStep(base)).toEqual({ label: 'Plan your week', hint: 'Takes about a minute', action: { type: 'plan', build: true } });
});

test('a planned session today is named on the button', () => {
  const step = nextStep({
    ...base,
    planned: { id: 'ss-1', name: 'Upper Body', minutes: 45, exercises: 6, time: '18:30' },
  });
  expect(step.label).toBe('Start Upper Body');
  expect(step.hint).toBe('About 45 min · 6 exercises · 18:30');
  expect(step.action).toEqual({ type: 'start', sessionId: 'ss-1' });
});

test('an unfinished workout beats today’s plan', () => {
  const step = nextStep({
    ...base,
    live: { title: 'Upper Body', detail: '4 of 12 sets done · 14 min' },
    planned: { id: 'ss-1', name: 'Lower Body' },
  });
  expect(step.label).toBe('Resume Upper Body');
  expect(step.hint).toBe('4 of 12 sets done · 14 min');
  expect(step.action).toEqual({ type: 'resume' });
});

test('after training today the button opens the recap', () => {
  const step = nextStep({ ...base, doneToday: { historyId: 'hs-1' }, week: { done: 1, goal: 3 } });
  expect(step).toEqual({
    label: 'See today’s recap',
    hint: '1 of 3 sessions this week',
    action: { type: 'recap', historyId: 'hs-1' },
  });
});

test('a rest day points at the next session', () => {
  const step = nextStep({ ...base, next: { name: 'Lower Body', date: '2026-12-03' } });
  expect(step.label).toBe('See your week');
  expect(step.hint).toBe('Next: Lower Body · Thu');
  expect(step.action).toEqual({ type: 'plan' });
});

test('another day in the week strip always offers the way back', () => {
  const step = nextStep({
    ...base,
    date: '2026-12-04',
    live: { title: 'Upper Body', detail: '' },
  });
  expect(step.label).toBe('Back to today');
  expect(step.hint).toBe('Showing Fri, Dec 4');
  expect(step.action).toEqual({ type: 'today' });
});

test('today’s card never leads with bad news', () => {
  expect(quietDayLine({ date: today, today }).title).toBe('Nothing planned today');
  expect(quietDayLine({ date: today, today, next: { name: 'Lower Body', date: '2026-12-03' } }).title).toBe('Rest day');
  expect(quietDayLine({ date: today, today, doneToday: { historyId: 'hs-1' } }).title).toBe('Done for today');
  expect(quietDayLine({ date: '2026-12-05', today }).title).toBe('Nothing planned');
  // A pain stop is not celebrated, and a run on a day without a workout is not "nothing".
  expect(quietDayLine({ date: today, today, doneToday: { historyId: 'hs-1', stoppedForPain: true } }).title).toBe('Take it easy today');
  expect(quietDayLine({ date: today, today, activitiesToday: 1 }).title).toBe('You moved today');
  // Marked as done in Plan: done, but there is no recap to open.
  expect(quietDayLine({ date: today, today, doneToday: { historyId: null } }).title).toBe('Done for today');
  expect(nextStep({ ...base, doneToday: { historyId: null } }).action.type).toBe('plan');
});
