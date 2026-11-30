import React from 'react';
import Renderer from 'react-test-renderer';
import { CommonActions } from '@react-navigation/native';
import CameraScreen from './camera';
import { LiveCamera } from '../modules/camera/LiveCamera';
import { getHistory } from '../modules/history/history';
import { ConfirmDialog } from '../ui/parts';
import { hydrate, type Persistence } from '../shared/storage';
const mockDispatch = jest.fn();
const mockBack = jest.fn();
const mockSetParams = jest.fn();
const mockReplace = jest.fn();
let mockRoutes = [
  { name: 'Workout', key: 'workout-existing' },
  { name: 'Camera', key: 'camera' },
];
jest.mock('../navigation', () => ({
  useAppNavigation: () => ({
    dispatch: mockDispatch,
    setParams: mockSetParams,
    replace: mockReplace,
    getState: () => ({ routes: mockRoutes }),
  }),
  useAppRoute: () => ({
    params: { exerciseId: 'goblet-squat', targetReps: 12 },
  }),
  goBackOrHome: () => mockBack(),
}));
jest.mock('../modules/camera/LiveCamera', () => ({ LiveCamera: () => null }));
let tree: Renderer.ReactTestRenderer;
let disk: Map<string, string>;
let persistence: Persistence;
beforeEach(async () => {
  jest.clearAllMocks();
  mockReplace.mockReset();
  jest.useFakeTimers();
  jest.setSystemTime(new Date('2026-11-30T10:00:00Z'));
  disk = new Map<string, string>();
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
  mockRoutes = [
    { name: 'Workout', key: 'workout-existing' },
    { name: 'Camera', key: 'camera' },
  ];
  Renderer.act(() => {
    tree = Renderer.create(<CameraScreen />);
  });
});
afterEach(() => {
  Renderer.act(() => tree.unmount());
  jest.useRealTimers();
  jest.restoreAllMocks();
});
test('Done returns the count to the existing Workout route without replacing its session params', () => {
  const camera = tree.root.findByType(LiveCamera);
  expect(camera.props.exerciseId).toBe('goblet-squat');
  expect(camera.props.targetReps).toBe(12);
  Renderer.act(() => camera.props.onFinish(12));
  expect(mockDispatch).toHaveBeenCalledWith({
    ...CommonActions.setParams({ cameraReps: 12 }),
    source: 'workout-existing',
  });
  expect(mockBack).toHaveBeenCalledTimes(1);
});
test('Back cancels without returning a count', () => {
  Renderer.act(() => tree.root.findByType(LiveCamera).props.onBack());
  expect(mockDispatch).not.toHaveBeenCalled();
  expect(mockBack).toHaveBeenCalledTimes(1);
});
test('Done opened from Home offers Check in or Done and never changes a Workout route', () => {
  mockRoutes = [
    { name: 'Home', key: 'home' },
    { name: 'Camera', key: 'camera' },
  ];
  Renderer.act(() => tree.root.findByType(LiveCamera).props.onFinish(12));
  expect(mockDispatch).not.toHaveBeenCalled();
  expect(mockBack).not.toHaveBeenCalled();
  Renderer.act(() =>
    tree.root.findByProps({ testID: 'camera-practice-done' }).props.onPress(),
  );
  expect(mockBack).toHaveBeenCalledTimes(1);
  expect(getHistory()).toHaveLength(0);
});

test('Practice with camera can save the session and navigate to CheckIn', async () => {
  mockRoutes = [
    { name: 'Home', key: 'home' },
    { name: 'Camera', key: 'camera' },
  ];
  Renderer.act(() => tree.root.findByType(LiveCamera).props.onFinish(12));
  await Renderer.act(async () => {
    await tree.root
      .findByProps({ testID: 'camera-practice-checkin' })
      .props.onPress();
  });
  expect(getHistory()).toHaveLength(1);
  expect(getHistory()[0].workoutTitle).toBe('Squat (Camera)');
  expect(getHistory()[0].sets).toEqual([
    { exerciseId: 'goblet-squat', kg: 0, reps: 12 },
  ]);
  expect(mockReplace).toHaveBeenCalledWith('CheckIn', {
    history: getHistory()[0].id,
    fromWorkout: true,
  });
});

test('practice camera lists all five distinct exercises and can select Push-up', () => {
  mockRoutes = [
    { name: 'Home', key: 'home' },
    { name: 'Camera', key: 'camera' },
  ];
  Renderer.act(() => tree.update(<CameraScreen />));
  Renderer.act(() =>
    tree.root.findByProps({ label: 'Choose camera exercise' }).props.onPress(),
  );
  for (const name of [
    'Squat',
    'Biceps Curl',
    'Lateral Raise',
    'Push-up',
    'Glute Bridge',
  ])
    expect(tree.root.findByProps({ label: name })).toBeDefined();
  Renderer.act(() =>
    tree.root.findByProps({ label: 'Push-up' }).props.onPress(),
  );
  expect(mockSetParams).toHaveBeenCalledWith({ exerciseId: 'push-up' });
});
test('a Workout camera cannot change to a different exercise and fill the wrong set', () => {
  expect(
    tree.root.findAllByProps({ label: 'Choose camera exercise' }),
  ).toHaveLength(0);
});

function finishPractice(reps = 12) {
  mockRoutes = [
    { name: 'Home', key: 'home' },
    { name: 'Camera', key: 'camera' },
  ];
  jest.advanceTimersByTime(60000);
  Renderer.act(() => tree.root.findByType(LiveCamera).props.onFinish(reps));
}
const confirmPractice = () =>
  tree.root.findByProps({ testID: 'camera-practice-checkin' }).props.onPress();

test('practice result uses the Done timestamp, not time spent on the confirmation sheet', async () => {
  finishPractice();
  jest.advanceTimersByTime(24 * 60 * 60 * 1000);
  await Renderer.act(async () => {
    await confirmPractice();
  });
  expect(getHistory()[0]).toMatchObject({
    durationSec: 60,
    date: '2026-11-30',
    completedAt: '2026-11-30T10:01:00.000Z',
  });
});
test('same-tick double confirmation saves only once and cannot leave while storage is pending', async () => {
  finishPractice();
  let release!: () => void;
  const save = jest.spyOn(persistence, 'save').mockImplementationOnce(
    (key, value) =>
      new Promise<void>(resolve => {
        release = () => {
          disk.set(key, value);
          resolve();
        };
      }),
  );
  let first!: Promise<void>, second!: Promise<void>;
  await Renderer.act(async () => {
    first = confirmPractice();
    jest.advanceTimersByTime(20);
    second = confirmPractice();
    await Promise.resolve();
  });
  expect(save).toHaveBeenCalledTimes(1);
  expect(mockReplace).not.toHaveBeenCalled();
  expect(getHistory()).toHaveLength(0);
  Renderer.act(() =>
    tree.root.findByProps({ testID: 'camera-practice-done' }).props.onPress(),
  );
  expect(mockBack).not.toHaveBeenCalled();
  await Renderer.act(async () => {
    release();
    await Promise.all([first, second]);
  });
  expect(getHistory()).toHaveLength(1);
  expect(mockReplace).toHaveBeenCalledTimes(1);
});
test('a failed save keeps the same frozen result and can retry without changing ID or duration', async () => {
  finishPractice();
  const save = jest
    .spyOn(persistence, 'save')
    .mockRejectedValueOnce(new Error('disk full'));
  await Renderer.act(async () => {
    await confirmPractice();
  });
  expect(getHistory()).toHaveLength(0);
  expect(mockReplace).not.toHaveBeenCalled();
  expect(tree.root.findByType(ConfirmDialog).props.visible).toBe(true);
  expect(tree.root.findByType(ConfirmDialog).props.note).toContain('try again');
  const initial = JSON.parse(save.mock.calls[0][1]).data[0];
  jest.advanceTimersByTime(600000);
  await Renderer.act(async () => {
    await confirmPractice();
  });
  expect(getHistory()).toHaveLength(1);
  expect(getHistory()[0]).toMatchObject({
    id: initial.id,
    durationSec: 60,
    completedAt: initial.completedAt,
  });
});
test('retry after a post-save navigation failure does not create another history entry', async () => {
  finishPractice();
  mockReplace.mockImplementationOnce(() => {
    throw new Error('navigation interrupted');
  });
  await Renderer.act(async () => {
    await confirmPractice();
  });
  const initial = getHistory()[0];
  expect(tree.root.findByType(ConfirmDialog).props.visible).toBe(true);
  jest.advanceTimersByTime(600000);
  await Renderer.act(async () => {
    await confirmPractice();
  });
  expect(getHistory()).toEqual([initial]);
});
test('zero-rep practice keeps its frozen duration', async () => {
  finishPractice(0);
  jest.advanceTimersByTime(600000);
  await Renderer.act(async () => {
    await confirmPractice();
  });
  expect(getHistory()[0].sets).toEqual([
    { exerciseId: 'goblet-squat', durationSec: 60 },
  ]);
});

test('out-of-range practice reps are rejected rather than silently saved as 999', async () => {
  finishPractice(1000);
  await Renderer.act(async () => {
    await confirmPractice();
  });
  expect(getHistory()).toHaveLength(0);
  expect(mockReplace).not.toHaveBeenCalled();
  expect(tree.root.findByType(ConfirmDialog).props.note).toContain('try again');
});
