/** A workout started from the Workouts tab still counts for the plan when that workout is planned today. */
import { hydrate, type Persistence } from '../../shared/storage';
import { getStore } from '../workouts/store';
import { getWeekSchedule } from '../workouts/schedule';
import { actOnSession } from './session-model';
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
