import React from 'react';
import {
  Alert,
  NativeModules,
  PermissionsAndroid,
  StyleSheet,
} from 'react-native';
import Renderer from 'react-test-renderer';
import { hydrate } from '../../shared/storage';
import { getBodyProfile } from '../profile/body-profile';
import { getMonthlyRecap } from '../insights/monthly-recap-model';
import { buildYearlyMoments } from '../insights/yearly-moments';
import type { Activity } from './activity';
import { ActivityWheel } from './ActivityWheel';
import { workoutEntry, type Recording } from './live-workout';
import { WorkoutFlow } from './WorkoutFlow';

test('Outdoor Walk recalls its goal, records past it, and saves actual metrics', async () => {
  await hydrate({
    loadAll: async () => [],
    save: async () => {},
    remove: async () => {},
  });
  const save = jest.fn(async (_entry: Activity, _close?: boolean) => true);
  const close = jest.fn();
  const alerts = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const permission = jest
    .spyOn(PermissionsAndroid, 'check')
    .mockResolvedValue(true);
  const cameraPermission = jest
    .spyOn(PermissionsAndroid, 'request')
    .mockResolvedValue(PermissionsAndroid.RESULTS.GRANTED);
  const photoUri =
    'file:///data/user/0/com.fitlens/files/checkin-photos/qa.jpg';
  const summaryPhotoUri =
    'file:///data/user/0/com.fitlens/files/checkin-photos/qa-summary.jpg';
  const takePhoto = jest
    .fn()
    .mockResolvedValueOnce(photoUri)
    .mockResolvedValueOnce(null)
    .mockResolvedValueOnce(summaryPhotoUri);
  NativeModules.FitLensCheckInPhoto = { takePhoto, deletePhoto: jest.fn() };
  let state: Recording | null = null;
  const bridge = {
    snapshot: async () => (state ? JSON.stringify(state) : null),
    canUseGps: async () => true,
    canSpeak: async () => true,
    start: jest.fn(async (raw: string) => {
      const options = JSON.parse(raw);
      state = {
        ...options,
        startedAt: new Date(2026, 11, 3, 10).getTime(),
        phase: 'running',
        elapsedMs: 0,
        meters: 0,
        hasFix: false,
        reached: false,
      };
      return JSON.stringify(state);
    }),
    change: jest.fn(async (_id: string, action: string) => {
      if (!state) throw new Error('Workout missing');
      if (action === 'clear') {
        state = null;
        return null;
      }
      state = {
        ...state,
        elapsedMs: 2_040_000,
        meters: 3400,
        ...(action === 'finish' ? { elevationM: 70 } : {}),
        hasFix: true,
        reached: true,
        phase:
          action === 'finish'
            ? 'finished'
            : action === 'pause'
            ? 'paused'
            : 'running',
      };
      return JSON.stringify(state);
    }),
  };
  NativeModules.FitLensLiveActivity = bridge;
  let tree!: Renderer.ReactTestRenderer;
  const mount = async () => {
    await Renderer.act(async () => {
      tree = Renderer.create(
        <WorkoutFlow
          date="2026-12-03"
          saving={false}
          save={save}
          onClose={close}
          onTab={jest.fn()}
        />,
      );
    });
  };
  const press = async (
    key: 'label' | 'accessibilityLabel' | 'testID',
    value: string,
  ) => {
    const node = tree.root.findAll(
      n => n.props[key] === value && typeof n.props.onPress === 'function',
    )[0];
    await Renderer.act(async () => {
      await node.props.onPress();
    });
  };
  try {
    await mount();
    expect(
      tree.root.findAll(
        n =>
          typeof n.props.testID === 'string' &&
          n.props.testID.startsWith('workout-start-') &&
          typeof n.props.onPress === 'function',
      ),
    ).toEqual(
      expect.arrayContaining(
        ['walk', 'run', 'hike', 'cycle'].map(kind =>
          expect.objectContaining({
            props: expect.objectContaining({ testID: 'workout-start-' + kind }),
          }),
        ),
      ),
    );
    await press('accessibilityLabel', 'Goals for Outdoor Walk');
    await press('testID', 'workout-target-edit-time');
    await press('testID', 'workout-target-value');
    const band = StyleSheet.flatten(
      tree.root.findAllByProps({ testID: 'workout-target-wheel-band' })[0].props
        .style,
    );
    for (const wheel of tree.root.findAllByType(ActivityWheel)) {
      const { height, row } = wheel.props.viewport;
      expect((height - row) / 2).toBe(band.top);
      expect(row).toBe(band.height);
    }
    const minuteWheel = tree.root.findAll(
      n =>
        n.props.accessibilityLabel === 'min' &&
        typeof n.props.onAccessibilityAction === 'function',
    )[0];
    await Renderer.act(async () =>
      minuteWheel.props.onAccessibilityAction({
        nativeEvent: { actionName: 'increment' },
      }),
    );
    expect(JSON.stringify(tree.toJSON())).toContain('Time value, 31 min');
    expect(bridge.start).not.toHaveBeenCalled();
    const editorBack = tree.root
      .findAll(
        n =>
          n.props.accessibilityLabel === 'Back' &&
          typeof n.props.onPress === 'function',
      )
      .at(-1);
    await Renderer.act(async () => editorBack?.props.onPress());
    await press('accessibilityLabel', 'Back');
    await press('accessibilityLabel', 'Voice cues for Outdoor Walk');
    await Renderer.act(async () => tree.unmount());
    await mount();
    jest.useFakeTimers();
    await press('testID', 'workout-start-walk');
    expect(JSON.stringify(tree.toJSON())).toContain('workout-countdown');
    await Renderer.act(async () => {
      await jest.advanceTimersByTimeAsync(3850);
    });
    jest.useRealTimers();
    expect(JSON.parse(bridge.start.mock.calls[0][0])).toMatchObject({
      kind: 'walk',
      goalType: 'time',
      goalValue: 1860,
      voice: true,
    });
    await press('accessibilityLabel', 'Pause');
    await press('accessibilityLabel', 'Resume');
    expect(JSON.stringify(tree.toJSON())).toContain('✓ Goal reached · 31 min');
    await press('accessibilityLabel', 'Workout controls');
    await press('accessibilityLabel', 'Lock Controls');
    const pauseControl = () =>
      tree.root.findAll(
        node =>
          node.props.accessibilityLabel === 'Pause' &&
          typeof node.props.onPress === 'function',
      )[0];
    expect(pauseControl().props.disabled).toBe(true);
    const slider = tree.root.findAll(
      node =>
        node.props.accessibilityLabel === 'Slide to unlock controls' &&
        typeof node.props.onAccessibilityAction === 'function',
    )[0];
    await Renderer.act(async () => {
      slider.props.onAccessibilityAction({
        nativeEvent: { actionName: 'increment' },
      });
    });
    expect(pauseControl().props.disabled).toBe(false);
    await press('accessibilityLabel', 'Workout controls');
    await press('accessibilityLabel', 'Take check-in photo');
    expect(takePhoto).toHaveBeenCalledTimes(1);
    await press('accessibilityLabel', 'Retake check-in photo');
    expect(takePhoto).toHaveBeenCalledTimes(2);
    await Renderer.act(async () => tree.unmount());
    await mount();
    await press('accessibilityLabel', 'Workout controls');
    await press('accessibilityLabel', 'End');
    const end = alerts.mock.calls
      .at(-1)?.[2]
      ?.find(button => button.text === 'End workout');
    await Renderer.act(async () => {
      await end?.onPress?.();
    });
    expect(JSON.stringify(tree.toJSON())).toContain(photoUri);
    expect(JSON.stringify(tree.toJSON())).toContain('Elevation Gain');
    await press('accessibilityLabel', 'View check-in photo');
    await press('accessibilityLabel', 'Retake check-in photo');
    expect(takePhoto).toHaveBeenCalledTimes(3);
    expect(JSON.stringify(tree.toJSON())).toContain(summaryPhotoUri);
    await press('accessibilityLabel', 'Close check-in photo');
    const workoutNote = '  Lúc đó mệt quá trời.\nVui vì đi hết vòng :)  ';
    await press('accessibilityLabel', 'Add Note');
    const input = tree.root
      .findAllByProps({ accessibilityLabel: 'Workout note' })
      .find(node => typeof node.props.onChangeText === 'function');
    await Renderer.act(async () => input?.props.onChangeText(workoutNote));
    await press('accessibilityLabel', 'Save note');
    await press('accessibilityLabel', 'Add Effort');
    const scale = tree.root
      .findAllByProps({ accessibilityLabel: 'Workout effort' })
      .find(node => typeof node.props.onAccessibilityAction === 'function');
    await Renderer.act(async () =>
      scale?.props.onAccessibilityAction({
        nativeEvent: { actionName: 'increment' },
      }),
    );
    await press('accessibilityLabel', 'Save effort');
    await press('label', 'Save workout');
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({
        source: 'live',
        durationSec: 2040,
        distanceKm: 3.4,
        elevationM: 70,
        note: workoutNote,
        effort: 2,
        photoUri: summaryPhotoUri,
      }),
      false,
    );
    expect(bridge.change).toHaveBeenLastCalledWith(expect.any(String), 'clear');
    expect(close).toHaveBeenCalledTimes(1);
    const entry = save.mock.calls[0][0];
    const recap = getMonthlyRecap(
      '2026-12',
      [],
      [entry],
      new Date(2026, 11, 4),
    );
    expect(
      recap?.calendarDays.find(day => day.dateKey === entry.date)?.photoUri,
    ).toBe(summaryPhotoUri);
    expect(buildYearlyMoments(recap ? [recap] : [])).toContainEqual(
      expect.objectContaining({
        id: entry.id,
        photo: { uri: summaryPhotoUri },
        elevationM: 70,
        note: workoutNote,
        effort: 2,
      }),
    );
    await Renderer.act(async () => tree.unmount());
    await mount();
    await press('accessibilityLabel', 'Goals for Outdoor Walk');
    await press('testID', 'workout-target-edit-distance');
    await press('testID', 'workout-target-unit');
    const unitWheel = tree.root.findAll(
      n =>
        n.props.accessibilityLabel === 'Units' &&
        typeof n.props.onAccessibilityAction === 'function',
    )[0];
    await Renderer.act(async () =>
      unitWheel.props.onAccessibilityAction({
        nativeEvent: { actionName: 'decrement' },
      }),
    );
    expect(JSON.stringify(tree.toJSON())).toContain('Distance value, 3281 yd');
    const distanceBack = tree.root
      .findAll(
        n =>
          n.props.accessibilityLabel === 'Back' &&
          typeof n.props.onPress === 'function',
      )
      .at(-1);
    await Renderer.act(async () => distanceBack?.props.onPress());
    expect(bridge.start).toHaveBeenCalledTimes(1);
    jest.useFakeTimers();
    await press('testID', 'workout-target-start-distance');
    expect(JSON.stringify(tree.toJSON())).toContain('workout-countdown');
    await Renderer.act(async () => {
      await jest.advanceTimersByTimeAsync(3850);
    });
    jest.useRealTimers();
    expect(JSON.parse(bridge.start.mock.calls[1][0])).toMatchObject({
      kind: 'walk',
      goalType: 'distance',
      goalValue: 3000,
    });
    await Renderer.act(async () => tree.unmount());
    state = null;
    await mount();
    await press('accessibilityLabel', 'Goals for Outdoor Walk');
    await press('testID', 'workout-target-edit-calories');
    await press('testID', 'workout-target-value');
    const calorieWheel = tree.root.findAll(
      n =>
        n.props.accessibilityLabel === 'Kilocalories' &&
        typeof n.props.onAccessibilityAction === 'function',
    )[0];
    await Renderer.act(async () =>
      calorieWheel.props.onAccessibilityAction({
        nativeEvent: { actionName: 'increment' },
      }),
    );
    expect(JSON.stringify(tree.toJSON())).toContain(
      'Kilocalories value, 105 kcal',
    );
    await press('testID', 'workout-target-start-editor');
    expect(bridge.start).toHaveBeenCalledTimes(2);
    const weightInput = tree.root.findAll(
      n =>
        n.props.accessibilityLabel === 'Body weight in kilograms' &&
        typeof n.props.onChangeText === 'function',
    )[0];
    await Renderer.act(async () => weightInput.props.onChangeText('72,5'));
    jest.useFakeTimers();
    await press('label', 'Start workout');
    expect(JSON.stringify(tree.toJSON())).toContain('workout-countdown');
    await Renderer.act(async () => {
      await jest.advanceTimersByTimeAsync(3850);
    });
    jest.useRealTimers();
    expect(JSON.parse(bridge.start.mock.calls[2][0])).toMatchObject({
      kind: 'walk',
      goalType: 'calories',
      goalValue: 105,
      weightKg: 72.5,
    });
    expect(getBodyProfile().weightKg).toBe(72.5);
  } finally {
    jest.useRealTimers();
    await Renderer.act(async () => tree?.unmount());
    delete NativeModules.FitLensLiveActivity;
    delete NativeModules.FitLensCheckInPhoto;
    alerts.mockRestore();
    permission.mockRestore();
    cameraPermission.mockRestore();
  }
}, 20000);

test('a recording without an accepted GPS fix leaves distance unknown', () => {
  expect(
    workoutEntry({
      id: 'ac-1',
      kind: 'hike',
      title: 'Hiking',
      startedAt: new Date(2026, 11, 3, 10).getTime(),
      phase: 'finished',
      elapsedMs: 6900,
      goalType: 'open',
      goalValue: 0,
      meters: 0,
      hasFix: false,
      gps: true,
      voice: false,
      reached: false,
    }),
  ).toMatchObject({
    source: 'live',
    type: 'hike',
    distanceKm: null,
    durationSec: 6,
  });
});
