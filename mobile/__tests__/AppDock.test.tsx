import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppDock, showsDock, tabState } from '../src/modules/home/Dock';

const metrics = { frame: { x: 0, y: 0, width: 400, height: 800 }, insets: { top: 0, left: 0, right: 0, bottom: 24 } };
const inApp = (ui: React.ReactElement) => <SafeAreaProvider initialMetrics={metrics}>{ui}</SafeAreaProvider>;

test('the dock shows on the five tabs only, never during a focused task or on a pushed page', () => {
  for (const tab of ['Home', 'Workouts', 'Plan', 'History', 'Insights']) {
    expect(showsDock(tab)).toBe(true);
  }
  for (const page of ['Workout', 'Camera', 'CheckIn', 'Recap', 'Welcome', 'Onboarding', 'WorkoutDetail', 'Profile', 'Reminders', 'Rhythm', undefined]) {
    expect(showsDock(page)).toBe(false);
  }
});

test('switching tabs keeps Today at the root and never stacks tabs', () => {
  expect(tabState('Home')).toEqual({ index: 0, routes: [{ name: 'Home' }] });
  expect(tabState('Plan')).toEqual({ index: 1, routes: [{ name: 'Home' }, { name: 'Plan' }] });
});

test('the dock marks the current tab and reports the tab the user picks', async () => {
  const onSelect = jest.fn();
  let r!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    r = ReactTestRenderer.create(inApp(<AppDock current="Workouts" onSelect={onSelect} />));
  });
  expect(r.root.findByProps({ testID: 'dock-Workouts' }).props.accessibilityState).toEqual({ selected: true });
  await act(async () => r.root.findByProps({ testID: 'dock-Workouts' }).props.onPress());
  expect(onSelect).not.toHaveBeenCalled(); // already there
  await act(async () => r.root.findByProps({ testID: 'dock-Plan' }).props.onPress());
  expect(onSelect).toHaveBeenCalledWith('Plan');
});

test('no dock while a workout is in progress', async () => {
  let r!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    r = ReactTestRenderer.create(inApp(<AppDock current="Workout" onSelect={jest.fn()} />));
  });
  expect(r.root.findAll(n => n.props.testID === 'app-dock')).toHaveLength(0);
});
