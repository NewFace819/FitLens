import React from 'react';
import Renderer from 'react-test-renderer';
import { CommonActions } from '@react-navigation/native';
import CameraScreen from './camera';
import { LiveCamera } from '../modules/camera/LiveCamera';
import { getHistory } from '../modules/history/history';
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
beforeEach(async () => {
  jest.clearAllMocks();
  const disk = new Map<string, string>();
  const persistence: Persistence = {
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
afterEach(() => Renderer.act(() => tree.unmount()));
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
