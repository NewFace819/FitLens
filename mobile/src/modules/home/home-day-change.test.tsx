/** Home follows the calendar day when the app stays open past midnight or comes back the next day. */
import React from 'react';
import { AppState } from 'react-native';
import Renderer from 'react-test-renderer';
import Home from '../../screens/home';
import { hydrate } from '../../shared/storage';
import { ensureSeeded } from '../../shared/seed';

jest.mock('../../navigation', () => ({ useAppNavigation: () => ({ navigate: jest.fn() }) }));
const noHealth = {
  getSdkStatus: async () => 'unavailable' as const,
  checkPermission: async () => false,
  requestPermission: async () => false,
  getTodaySteps: async () => ({ hasData: false, steps: null }),
  openHealthConnectSettings: async () => true,
  openHealthConnectProvider: async () => true,
};

let tree: Renderer.ReactTestRenderer;
let appState: (state: string) => void;
beforeEach(async () => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date(2026, 10, 11, 23, 58)); // Wednesday 2026-11-11, 23:58 local
  appState = () => {};
  jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, cb: (state: string) => void) => {
    const previous = appState;
    appState = state => { previous(state); cb(state); };
    return { remove: jest.fn() };
  }) as any);
  await hydrate(null);
  ensureSeeded();
  await Renderer.act(async () => {
    tree = Renderer.create(<Home healthAdapter={noHealth} />);
  });
});
afterEach(async () => {
  await Renderer.act(async () => tree.unmount());
  jest.restoreAllMocks();
  jest.useRealTimers();
});

/** The day chip shown as selected in the week strip, e.g. "2026-11-11, today". */
const selectedDay = () =>
  tree.root
    .findAll(n => n.props.accessibilityState?.selected === true && /^\d{4}-\d\d-\d\d/.test(n.props.accessibilityLabel ?? ''))
    .map(n => n.props.accessibilityLabel as string)[0];
const pressDay = (day: string) =>
  Renderer.act(() => {
    tree.root.findAll(n => n.props.accessibilityLabel?.startsWith(day) && typeof n.props.onPress === 'function')[0].props.onPress();
  });

test('left open past midnight, Home moves from yesterday to the new today', async () => {
  expect(selectedDay()).toMatch(/^2026-11-11, today/);
  await Renderer.act(async () => {
    jest.advanceTimersByTime(3 * 60000); // 00:01 on Thursday
  });
  expect(selectedDay()).toMatch(/^2026-11-12, today/);
});

test('coming back to the app the next day shows the new today', async () => {
  jest.setSystemTime(new Date(2026, 10, 12, 8, 0)); // the interval did not run while in the background
  await Renderer.act(async () => appState('active'));
  expect(selectedDay()).toMatch(/^2026-11-12, today/);
});

test('a day the user picked stays picked when the date changes', async () => {
  pressDay('2026-11-09');
  await Renderer.act(async () => {
    jest.advanceTimersByTime(3 * 60000);
  });
  expect(selectedDay()).toMatch(/^2026-11-09/);
  // The strip still knows which day is today now.
  expect(tree.root.findAll(n => n.props.accessibilityLabel?.startsWith('2026-11-12, today')).length).toBeGreaterThan(0);
});
