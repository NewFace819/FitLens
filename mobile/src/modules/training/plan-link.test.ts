/** A workout started from the Workouts tab still counts for the plan when that workout is planned today. */
import { hydrate, type Persistence } from '../../shared/storage';
import { getStore } from '../workouts/store';
import { getWeekSchedule } from '../workouts/schedule';
import { actOnSession, type ActiveTraining } from './session-model';
import { beginWorkout, completeWorkout, discardTraining, plannedTodayFor } from './training-service';

const NOW = new Date(2026, 10, 12, 10, 0).getTime(); // Thursday 2026-11-12, 10:00 local
const WEEK = '2026-11-09';

beforeEach(async () => {
  const disk = new Map<string, string>();
  const persistence: Persistence = {
    loadAll: async () => [...disk],
    save: async (k, v) => { disk.set(k, v); },
    remove: async () => {},
  };
  await hydrate(persistence);
});

test('starting a planned workout from the Workouts tab links it to today’s session, and finishing marks it done', async () => {
  const planned = getStore().addSession({ workoutId: 'tpl-upper', date: '2026-11-12', time: '18:00' });
  if (!planned.ok) throw new Error('setup');
  let workout = await beginWorkout({ workout: 'tpl-upper' }, 0, NOW);
  expect(workout.sessionId).toBe(planned.session.id);
  workout = actOnSession(workout, { type: 'editSet', setIndex: 0, kg: 10, reps: 8 }, NOW + 1000);
  workout = actOnSession(workout, { type: 'completeSet', setIndex: 0 }, NOW + 2000);
  workout = actOnSession(workout, { type: 'finish' }, NOW + 3000);
  await completeWorkout(workout);
  expect(getWeekSchedule(WEEK).find(s => s.id === planned.session.id)?.status).toBe('done');
});

test('a different workout, or the same one planned on another day, is not linked', async () => {
  getStore().addSession({ workoutId: 'tpl-upper', date: '2026-11-13', time: null });
  getStore().addSession({ workoutId: 'tpl-lower', date: '2026-11-12', time: null });
  expect(plannedTodayFor('tpl-upper', NOW)).toBeNull();
  const workout = await beginWorkout({ workout: 'tpl-upper' }, 0, NOW);
  expect(workout.sessionId).toBeNull();
  await discardTraining(workout.id);
});

test('a session already done today is not linked again', async () => {
  const s = getStore().addSession({ workoutId: 'tpl-upper', date: '2026-11-12', time: null });
  if (!s.ok) throw new Error('setup');
  getStore().markSessionDone(s.session.id);
  expect(plannedTodayFor('tpl-upper', NOW)).toBeNull();
});

test('a session planned after a hard or pain week runs with fewer sets; the template is not changed', async () => {
  const sets = (w: ActiveTraining) => w.training.exercises.map(e => e.sets.length);
  const hard = getStore().addSession({ workoutId: 'tpl-core', date: '2026-11-12', time: null, light: 1 });
  if (!hard.ok) throw new Error('setup');
  expect(hard.session.light).toBe(1);
  // From the Plan (session id) and from the Workouts tab (today's planned session) alike.
  for (const params of [{ session: hard.session.id }, { workout: 'tpl-core' }]) {
    const workout = await beginWorkout(params, 0, NOW);
    expect(workout.sessionId).toBe(hard.session.id);
    expect(workout.workoutId).toBe('tpl-core');
    expect(sets(workout)).toEqual([1, 2, 2]); // 5 sets: one off the hardest exercise (dead bug)
    await discardTraining(workout.id);
  }
  expect(getStore().getWorkout('tpl-core')!.items.map(i => i.sets)).toEqual([2, 2, 2]);

  // Pain week: two sets fewer; a timed workout loses two minutes per block instead.
  const pain = getStore().addSession({ workoutId: 'tpl-walk', date: '2026-11-12', time: '18:00', light: 2 });
  if (!pain.ok) throw new Error('setup');
  const walk = await beginWorkout({ session: pain.session.id }, 0, NOW);
  expect(walk.training.exercises.map(e => e.targetReps)).toEqual(['3 min', '3 min', '3 min']);
  await discardTraining(walk.id);
  expect(getStore().getWorkout('tpl-walk')!.items.map(i => i.reps)).toEqual(['5 min', '5 min', '5 min']);
});

test('a session without the flag, or a workout that is not planned today, runs as written', async () => {
  const plain = getStore().addSession({ workoutId: 'tpl-core', date: '2026-11-12', time: null });
  if (!plain.ok) throw new Error('setup');
  let workout = await beginWorkout({ session: plain.session.id }, 0, NOW);
  expect(workout.training.exercises.map(e => e.sets.length)).toEqual([2, 2, 2]);
  await discardTraining(workout.id);
  getStore().addSession({ workoutId: 'tpl-bands', date: '2026-11-13', time: null, light: 2 }); // tomorrow
  workout = await beginWorkout({ workout: 'tpl-bands' }, 0, NOW);
  expect(workout.sessionId).toBeNull();
  expect(workout.training.exercises.reduce((n, e) => n + e.sets.length, 0)).toBe(6);
  await discardTraining(workout.id);
});
