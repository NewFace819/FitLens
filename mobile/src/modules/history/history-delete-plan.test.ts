/** Deleting a workout from History puts the planned session it completed back to planned. */
import { hydrate, type Persistence } from '../../shared/storage';
import { getStore } from '../workouts/store';
import { getSession } from '../workouts/schedule';
import { actOnSession } from '../training/session-model';
import { beginWorkout, completeWorkout } from '../training/training-service';
import { deleteHistoryBatchDurable, getHistory, saveHistory, type HistoryEntry } from './history';

const NOW = new Date(2026, 10, 12, 10, 0).getTime(); // Thursday 2026-11-12, 10:00 local

beforeEach(async () => {
  const disk = new Map<string, string>();
  const persistence: Persistence = {
    loadAll: async () => [...disk],
    save: async (k, v) => { disk.set(k, v); },
    remove: async () => {},
  };
  await hydrate(persistence);
});

/** Plans tpl-upper today, does one set from the plan and saves it. */
async function finishPlannedWorkout(): Promise<{ sessionId: string; history: HistoryEntry }> {
  const planned = getStore().addSession({ workoutId: 'tpl-upper', date: '2026-11-12', time: null });
  if (!planned.ok) throw new Error('setup');
  let workout = await beginWorkout({ session: planned.session.id }, 0, NOW);
  workout = actOnSession(workout, { type: 'editSet', setIndex: 0, kg: 10, reps: 8 }, NOW + 1000);
  workout = actOnSession(workout, { type: 'completeSet', setIndex: 0 }, NOW + 2000);
  workout = actOnSession(workout, { type: 'finish' }, NOW + 3000);
  const { history } = await completeWorkout(workout);
  if (!history) throw new Error('setup');
  return { sessionId: planned.session.id, history };
}

test('deleting the workout puts its planned session back to planned', async () => {
  const { sessionId, history } = await finishPlannedWorkout();
  expect(getSession(sessionId)?.status).toBe('done');
  await deleteHistoryBatchDurable([history.id]);
  expect(getHistory()).toHaveLength(0);
  expect(getSession(sessionId)?.status).toBe('planned');
});

test('a session still linked to another saved workout stays done', async () => {
  const { sessionId, history } = await finishPlannedWorkout();
  const second = await saveHistory({ ...history, id: 'hs-second', completedAt: new Date(NOW + 60_000).toISOString() });
  await deleteHistoryBatchDurable([history.id]);
  expect(getSession(sessionId)?.status).toBe('done');
  await deleteHistoryBatchDurable([second.id]);
  expect(getSession(sessionId)?.status).toBe('planned');
});

test('deleting an unrelated workout leaves sessions marked done by hand alone', async () => {
  const byHand = getStore().addSession({ workoutId: 'tpl-lower', date: '2026-11-11', time: null });
  if (!byHand.ok) throw new Error('setup');
  getStore().markSessionDone(byHand.session.id);
  const { sessionId, history } = await finishPlannedWorkout();
  await deleteHistoryBatchDurable([history.id]);
  expect(getSession(byHand.session.id)?.status).toBe('done');
  expect(getSession(sessionId)?.status).toBe('planned');
});

test('a removed session does not make the delete fail', async () => {
  const { sessionId, history } = await finishPlannedWorkout();
  getStore().removeSession(sessionId);
  await expect(deleteHistoryBatchDurable([history.id])).resolves.toEqual({ removedIds: [history.id], removedReviews: [] });
  expect(getSession(sessionId)).toBeNull();
});
