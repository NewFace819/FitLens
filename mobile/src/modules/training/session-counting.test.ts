/** One rule everywhere: a session is done with at least one set, or when the user marked it done in Plan. */
import { hydrate } from '../../shared/storage';
import { getHistory } from '../history/history';
import { monthTotals } from '../history/history-summary';
import { getMonthlyRecap } from '../insights/monthly-recap-model';
import { getStrength } from '../mascot/strength';
import { getMarkedDoneSessions, getRhythm } from '../rhythm/rhythm';
import { getSession, reopenSessionDurable } from '../workouts/schedule';
import { getStore } from '../workouts/store';
import { actOnSession } from './session-model';
import { beginWorkout, completeWorkout } from './training-service';

const NOW = new Date(2026, 10, 12, 10, 0).getTime(); // Thursday 2026-11-12
const TODAY = '2026-11-12';
const counts = () => ({
  history: monthTotals(getHistory(), TODAY).sessions,
  rhythm: getRhythm(TODAY).thisWeek.length,
  recap: getMonthlyRecap('2026-11', getHistory(), [], new Date(NOW))?.workoutCount ?? 0,
});

beforeEach(async () => {
  const disk = new Map<string, string>();
  await hydrate({
    loadAll: async () => [...disk],
    save: async (k, v) => { disk.set(k, v); },
    remove: async () => {},
  });
});

const plan = () => {
  const added = getStore().addSession({ workoutId: 'tpl-core', date: TODAY });
  if (!added.ok) throw new Error('setup');
  return added.session.id;
};

test('stopped for pain before the first set: kept in History, counted as a session nowhere', async () => {
  const id = plan();
  const workout = actOnSession(await beginWorkout({ session: id }, 0, NOW), { type: 'stopByPain' }, NOW + 1000);
  await completeWorkout(workout);
  expect(getHistory()).toHaveLength(1);
  expect(getSession(id)?.status).toBe('skipped');
  expect(getStore().getNextSession(new Date(NOW))).toBeNull(); // not offered again today
  expect(counts()).toEqual({ history: 0, rhythm: 0, recap: 0 });
  // Deleting the entry from History puts the session back in the plan.
  expect((await reopenSessionDurable(id))?.status).toBe('planned');
});

test('stopped for pain after a set: the set counts and the session is done, everywhere', async () => {
  const id = plan();
  let workout = await beginWorkout({ session: id }, 0, NOW);
  workout = actOnSession(workout, { type: 'editSet', setIndex: 0, kg: null, reps: 8 }, NOW + 1000);
  workout = actOnSession(workout, { type: 'completeSet', setIndex: 0 }, NOW + 2000);
  await completeWorkout(actOnSession(workout, { type: 'stopByPain' }, NOW + 3000));
  expect(getSession(id)?.status).toBe('done');
  expect(counts()).toEqual({ history: 1, rhythm: 1, recap: 1 });
  expect(getMarkedDoneSessions()).toEqual([]); // recorded, so not counted a second time
});

test('marked as done in Plan: counts for the weekly goal and the mascot, and undoing takes it back', () => {
  const id = plan();
  const before = getStrength(TODAY).points;
  getStore().markSessionDone(id);
  expect(getRhythm(TODAY).thisWeek).toMatchObject([{ id, title: 'A little core work' }]);
  expect(getStrength(TODAY).points).toBe(before + 10);
  getStore().reopenSession(id);
  expect(getRhythm(TODAY).thisWeek).toEqual([]);
  expect(getStrength(TODAY).points).toBe(before);
});

test('a planned session runs with the length Plan shows', async () => {
  const draft = getStore().generateDraft({ goal: 'habit', daysPerWeek: 3, minutes: 45, equipment: [], avoidRegions: [] }, '2026-11-09', 0, { fromDate: TODAY })!;
  getStore().applyDraft(draft, { replace: true });
  const session = getStore().getWeekSchedule('2026-11-09')[0];
  const shown = getStore().sessionWorkout(getStore().getWorkout(session.workoutId)!, session);
  const workout = await beginWorkout({ session: session.id }, undefined, NOW);
  expect(workout.training.exercises.map(e => e.sets.length)).toEqual(shown.items.map(i => i.sets));
  expect(getStore().estimateMinutes(shown)).toBeGreaterThan(getStore().estimateMinutes(getStore().getWorkout(session.workoutId)!));
});
