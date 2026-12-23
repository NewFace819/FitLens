/** Cases where a saved change could be lost: overlapping writes and a delete cut off half way. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { join } = require('node:path');
const load = file => require(join(process.env.FITLENS_TEST_BUILD, file));
const { hydrate, read, write, updateDurable, writeDurable, localStorageView } = load('shared/storage.js');
const { deleteHistoryBatchDurable, getHistory, saveHistory } = load('modules/history/history.js');
const { getSession } = load('modules/workouts/schedule.js');
const { getStore } = load('modules/workouts/store.js');
const { getActiveTraining, discardDamagedTraining, beginWorkout } = load('modules/training/training-service.js');

function device(initial = []) {
  const disk = new Map(initial);
  return {
    disk,
    loadAll: async () => [...disk],
    save: async (k, v) => { disk.set(k, v); },
    remove: async keys => keys.forEach(k => disk.delete(k)),
  };
}
/** Holds the next save until `open()` is called. */
function holdNextSave(p) {
  const save = p.save;
  let open;
  const gate = new Promise(resolve => { open = resolve; });
  p.save = async (k, v) => { p.save = save; await gate; await save(k, v); };
  return () => open();
}

test('a plain write during a durable update keeps both changes, also after a restart', async () => {
  const p = device();
  await hydrate(p);
  write('fitlens.list', ['a']);
  await writeDurable('fitlens.barrier', true);
  const open = holdNextSave(p);
  const durable = updateDurable('fitlens.list', list => [...list, 'durable']);
  await Promise.resolve();
  write('fitlens.list', [...read('fitlens.list', []), 'plain']);
  open();
  const saved = await durable;
  assert.deepEqual([...saved].sort(), ['a', 'durable', 'plain']);
  await writeDurable('fitlens.barrier', true);
  assert.deepEqual([...read('fitlens.list', [])].sort(), ['a', 'durable', 'plain']);
  await hydrate(p);
  assert.deepEqual([...read('fitlens.list', [])].sort(), ['a', 'durable', 'plain']);
});

test('removing a key during a durable update still removes it', async () => {
  const p = device();
  await hydrate(p);
  write('fitlens.list', ['a']);
  await writeDurable('fitlens.barrier', true);
  const open = holdNextSave(p);
  const durable = updateDurable('fitlens.list', list => [...(list ?? []), 'b']);
  await Promise.resolve();
  localStorageView.removeItem('fitlens.list');
  open();
  await durable;
  await writeDurable('fitlens.barrier', true);
  assert.equal(read('fitlens.list', null), null);
  assert.equal(p.disk.has('fitlens.list'), false);
});

test('a delete cut off half way can be repeated and still reopens the planned session', async () => {
  const p = device();
  await hydrate(p);
  const planned = getStore().addSession({ workoutId: 'tpl-upper', date: '2026-11-12', time: null });
  getStore().markSessionDone(planned.session.id);
  await saveHistory({
    id: 'hs-1', sessionId: planned.session.id, workoutId: 'tpl-upper', date: '2026-11-12', durationSec: 600,
    stoppedByPain: false, sets: [{ exerciseId: 'bench-press', kg: 20, reps: 8 }], completedAt: '2026-11-12T03:00:00.000Z',
  });
  // The phone fails (or the app is closed) at the second save of the delete.
  const save = p.save;
  let saves = 0;
  const cut = async (k, v) => {
    if (k === 'fitlens.sessions' || k === 'fitlens.history') saves += 1;
    if (saves === 2) throw new Error('cut off');
    await save(k, v);
  };
  p.save = cut;
  await assert.rejects(deleteHistoryBatchDurable(['hs-1']), /cut off/);
  p.save = save;
  await hydrate(p);
  assert.equal(getHistory().length, 1, 'the workout is still there, so the user can delete it again');
  await deleteHistoryBatchDurable(['hs-1']);
  assert.equal(getHistory().length, 0);
  assert.equal(getSession(planned.session.id).status, 'planned');
});

test('a damaged unfinished workout can be removed, so new workouts can start again', async () => {
  const p = device([['fitlens.active-training', JSON.stringify({ v: 1, data: { v: 1, id: 'hs-x' } })]]);
  await hydrate(p);
  assert.throws(() => getActiveTraining(), /needs recovery/);
  await assert.rejects(beginWorkout({ workout: 'tpl-upper' }));
  await discardDamagedTraining();
  assert.equal(getActiveTraining(), null);
  const started = await beginWorkout({ workout: 'tpl-upper' });
  await assert.rejects(discardDamagedTraining(), /can still be opened/);
  assert.equal(getActiveTraining().id, started.id);
});
