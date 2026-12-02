import { hydrate, type Persistence } from '../../shared/storage';
import {
  averageDailySteps,
  getStoredSteps,
  saveStepsBatch,
  syncStepsHistory,
} from './steps-history';
import type { HealthConnectAdapter } from './health-connect';

let disk: Map<string, string>;
let persistence: Persistence;

beforeEach(async () => {
  disk = new Map();
  persistence = {
    loadAll: async () => [...disk],
    save: async (k, v) => {
      disk.set(k, v);
    },
    remove: async keys => {
      keys.forEach(k => disk.delete(k));
    },
  };
  await hydrate(persistence);
});

test('syncStepsHistory stores multi-day Health Connect buckets and survives reload', async () => {
  const adapter: HealthConnectAdapter = {
    getSdkStatus: async () => 'available',
    checkPermission: async () => true,
    requestPermission: async () => true,
    getTodaySteps: async () => ({ hasData: true, steps: 4200 }),
    getStepsHistory: async () => [
      { date: '2026-12-01', steps: 6100 },
      { date: '2026-12-02', steps: 5300 },
    ],
    openHealthConnectSettings: async () => true,
    openHealthConnectProvider: async () => true,
  };

  const result = await syncStepsHistory(adapter, 30, new Date('2026-12-03T10:00:00Z'));
  expect(result).toEqual({
    '2026-12-01': 6100,
    '2026-12-02': 5300,
    '2026-12-03': 4200,
  });

  await hydrate(persistence);
  expect(getStoredSteps()).toEqual({
    '2026-12-01': 6100,
    '2026-12-02': 5300,
    '2026-12-03': 4200,
  });
  expect(averageDailySteps(getStoredSteps())).toBe(5200);
});

test('saveStepsBatch prunes entries older than 90 days and preserves recent cached days', () => {
  saveStepsBatch(
    [
      { date: '2026-08-01', steps: 9000 }, // > 90 days old -> pruned
      { date: '2026-11-30', steps: 7500 },
    ],
    '2026-12-03',
  );
  const after = saveStepsBatch([{ date: '2026-12-03', steps: 3200 }], '2026-12-03');
  expect(after['2026-08-01']).toBeUndefined();
  expect(after['2026-11-30']).toBe(7500);
  expect(after['2026-12-03']).toBe(3200);
});
