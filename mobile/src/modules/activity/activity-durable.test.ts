import { hydrate, KEYS, write, type Persistence } from '../../shared/storage';
import { toDateKey } from '../../shared/dates';
import { getActivities, saveActivityDurable, type Activity } from './activity';
let disk: Map<string, string>;
let storage: Persistence;
const entry = (): Activity => ({
  id: 'ac-qa',
  type: 'walk',
  name: 'QA walk',
  date: toDateKey(new Date()),
  durationSec: 600,
  distanceKm: null,
  elevationM: null,
  note: '',
  effort: null,
  source: 'manual',
  at: new Date().toISOString(),
});
beforeEach(async () => {
  disk = new Map();
  storage = {
    loadAll: async () => [...disk],
    save: async (key, value) => {
      disk.set(key, value);
    },
    remove: async keys => {
      keys.forEach(key => disk.delete(key));
    },
  };
  await hydrate(storage);
});
afterEach(() => jest.restoreAllMocks());
test('activity is acknowledged and published only after the device write completes', async () => {
  let release!: () => void;
  jest.spyOn(storage, 'save').mockImplementationOnce(
    (key, value) =>
      new Promise(resolve => {
        release = () => {
          disk.set(key, value);
          resolve();
        };
      }),
  );
  const pending = saveActivityDurable(entry());
  await Promise.resolve();
  try {
    expect(getActivities()).toHaveLength(0);
  } finally {
    release();
    await pending;
  }
  expect(getActivities()).toHaveLength(1);
  await hydrate(storage);
  expect(getActivities()[0]).toMatchObject({ id: 'ac-qa', durationSec: 600 });
});
test('a failed device write leaves cache and disk unchanged; retry saves once', async () => {
  jest.spyOn(storage, 'save').mockRejectedValueOnce(new Error('disk full'));
  await expect(saveActivityDurable(entry())).rejects.toThrow('disk full');
  expect(getActivities()).toHaveLength(0);
  expect(disk.has(KEYS.activities)).toBe(false);
  await saveActivityDurable(entry());
  await hydrate(storage);
  expect(getActivities()).toHaveLength(1);
});
test('concurrent saves preserve both entries and repeated IDs upsert rather than duplicate', async () => {
  const a = entry(),
    b = { ...entry(), id: 'ac-other' };
  await Promise.all([saveActivityDurable(a), saveActivityDurable(b)]);
  await saveActivityDurable({ ...a, name: 'Edited walk' });
  await hydrate(storage);
  expect(getActivities()).toHaveLength(2);
  expect(getActivities().find(item => item.id === a.id)?.name).toBe(
    'Edited walk',
  );
});
test('a newer-version envelope is preserved and cannot be overwritten', async () => {
  const a = entry();
  write(KEYS.activities, [a], 2);
  await expect(saveActivityDurable({ ...a, id: 'ac-new' })).rejects.toThrow();
  expect(getActivities().map(item => item.id)).toEqual([a.id]);
  expect(JSON.parse(disk.get(KEYS.activities)!).v).toBe(2);
});
