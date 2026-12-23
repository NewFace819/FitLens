import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import { TextInput } from 'react-native';
import { activityTypes } from './activity';
import { ActivityScreen } from './ActivityForm';
import { estimateMinutesFromSteps, stepsToDistanceKm } from './steps-distance';
import { toDateKey } from '../../shared/dates';

test('stepsToDistanceKm and estimateMinutesFromSteps scale sensibly for run vs walk', () => {
  expect(stepsToDistanceKm(5000, 'run')).toBe(4.25);
  expect(stepsToDistanceKm(5000, 'walk')).toBe(3.75);
  expect(stepsToDistanceKm(0, 'run')).toBe(0);
  expect(estimateMinutesFromSteps(3100, 'run')).toBe(20);
  expect(estimateMinutesFromSteps(3000, 'walk')).toBe(30);
});

test('walking uses body measurements; a measured step length overrides either fallback', () => {
  expect(stepsToDistanceKm(1000, 'walk', { heightCm: 180, sex: 'male' })).toBe(0.75);
  expect(stepsToDistanceKm(1000, 'walk', { heightCm: 150 })).toBe(0.62);
  expect(stepsToDistanceKm(1000, 'run', { heightCm: 150 })).toBe(0.85);
  expect(stepsToDistanceKm(1000, 'walk', { heightCm: 150, stepLengthCm: 80 })).toBe(0.8);
  expect(stepsToDistanceKm(1000, 'run', { stepLengthCm: 100 })).toBe(1);
});

test('Running activity can sync distance from Health Connect steps or live run tracker', async () => {
  const todayKey = toDateKey(new Date());
  let currentSteps = 4000;
  let tree: Renderer.ReactTestRenderer;

  await act(async () => {
    tree = Renderer.create(
      <ActivityScreen
        date={todayKey}
        save={async () => true}
        enabled
        stepsForDate={() => currentSteps}
        readCurrentSteps={async () => currentSteps}
      />,
    );
  });

  // Switch to Running via the type wheel
  await act(async () => {
    tree!.root
      .findAllByProps({ testID: 'activity-type' })
      .find(n => typeof n.props.onPress === 'function')!
      .props.onPress();
  });
  await act(async () => {
    const runIndex = Object.keys(activityTypes).indexOf('run');
    tree!.root.findByProps({ testID: 'activity-type-wheel' }).props.onChange(runIndex);
  });

  // Tap "Use steps" -> fills 4000 * 0.85m = 3.4 km
  await act(async () => {
    await tree!.root.findByProps({ testID: 'activity-use-steps' }).props.onPress();
  });

  const distanceInput = () =>
    tree!.root
      .findAllByType(TextInput)
      .find(n => n.props.accessibilityLabel === 'Distance · km (optional)')!;
  expect(distanceInput().props.value).toBe('3.4');

  // Start live run, simulate +2000 steps (1.7 km), then Stop & fill
  await act(async () => {
    await tree!.root.findByProps({ testID: 'activity-live-start' }).props.onPress();
  });
  currentSteps = 6000;
  await act(async () => {
    await tree!.root.findByProps({ testID: 'activity-live-stop' }).props.onPress();
  });
  expect(distanceInput().props.value).toBe('1.7');

  await act(async () => tree!.unmount());
});
