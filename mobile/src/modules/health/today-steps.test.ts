import { readTodaySteps } from './today-steps';
import type { HealthConnectAdapter } from './health-connect';

const adapter = (over: Partial<HealthConnectAdapter>): HealthConnectAdapter => ({
  getSdkStatus: async () => 'available',
  checkPermission: async () => true,
  requestPermission: async () => true,
  getTodaySteps: async () => ({ hasData: true, steps: 1234 }),
  openHealthConnectSettings: async () => true,
  openHealthConnectProvider: async () => true,
  ...over,
});

test('connected with data gives the step count', async () => {
  expect(await readTodaySteps(adapter({}))).toEqual({ status: 'steps', steps: 1234 });
});

test('connected but no record today is "no-data", not a made-up number', async () => {
  expect(await readTodaySteps(adapter({ getTodaySteps: async () => ({ hasData: false, steps: null }) }))).toEqual({ status: 'no-data' });
});

test('no permission is "not-connected"; no Health Connect or an error is "unavailable"', async () => {
  expect(await readTodaySteps(adapter({ checkPermission: async () => false }))).toEqual({ status: 'not-connected' });
  expect(await readTodaySteps(adapter({ getSdkStatus: async () => 'provider-update-required' }))).toEqual({ status: 'unavailable' });
  expect(await readTodaySteps(adapter({ getTodaySteps: async () => { throw new Error('boom'); } }))).toEqual({ status: 'unavailable' });
});
