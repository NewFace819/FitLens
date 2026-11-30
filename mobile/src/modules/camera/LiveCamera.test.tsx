import React from 'react';
import Renderer from 'react-test-renderer';
import { AppState, PermissionsAndroid, Text } from 'react-native';
import { LiveCamera } from './LiveCamera';
import { NativePoseCamera } from './NativePoseCamera';
import { Button } from '../home/primitives';
jest.mock('@react-navigation/native', () => ({ useIsFocused: () => true }));
jest.mock('./NativePoseCamera', () => {
  const React = require('react');
  return {
    hasNativePoseCamera: true,
    NativePoseCamera: (props: unknown) =>
      React.createElement('NativePoseTest', props),
  };
});
let tree: Renderer.ReactTestRenderer | undefined;
beforeEach(() => {
  jest.useFakeTimers();
});
afterEach(() => {
  if (tree) Renderer.act(() => tree!.unmount());
  tree = undefined;
  jest.clearAllTimers();
  jest.useRealTimers();
  jest.restoreAllMocks();
});
async function mount(exerciseId = 'goblet-squat') {
  await Renderer.act(async () => {
    tree = Renderer.create(
      <LiveCamera
        exerciseId={exerciseId}
        onBack={jest.fn()}
        onFinish={jest.fn()}
      />,
    );
  });
}
test('permission denial never mounts the camera and retains an explicit enable action', async () => {
  jest.spyOn(PermissionsAndroid, 'check').mockResolvedValue(false);
  jest
    .spyOn(PermissionsAndroid, 'request')
    .mockResolvedValue(PermissionsAndroid.RESULTS.DENIED);
  await mount();
  expect(tree!.root.findAllByType(NativePoseCamera)).toHaveLength(0);
  await Renderer.act(async () => {
    tree!.root.findByProps({ label: 'Enable camera' }).props.onPress();
  });
  expect(tree!.root.findAllByType(NativePoseCamera)).toHaveLength(0);
  expect(tree!.root.findByProps({ label: 'Enable camera' })).toBeDefined();
});
test('starts counting automatically without a Start button; no-pose stays at 0 and background stops capture', async () => {
  jest.spyOn(PermissionsAndroid, 'check').mockResolvedValue(true);
  let change: (state: 'background') => void = () => {};
  jest
    .spyOn(AppState, 'addEventListener')
    .mockImplementation((_event, listener) => {
      change = listener;
      return { remove: jest.fn() };
    });
  await mount();
  expect(tree!.root.findByType(NativePoseCamera).props.active).toBe(true);
  Renderer.act(() => {
    tree!.root.findByType(NativePoseCamera).props.onPose({
      nativeEvent: { tMs: 100, width: 640, height: 480, landmarks: [] },
    });
  });
  const buttons = tree!.root.findAllByType(Button);
  expect(buttons.find(b => b.props.label === 'Start counting')).toBeUndefined();
  expect(buttons.find(b => b.props.label === 'Done · 0 reps')).toBeDefined();
  Renderer.act(() => change('background'));
  expect(tree!.root.findByType(NativePoseCamera).props.active).toBe(false);
});

test.each([
  ['biceps-curl', 'Biceps Curl'],
  ['lateral-raise', 'Lateral Raise'],
  ['push-up', 'Push-up'],
  ['glute-bridge', 'Glute Bridge'],
])('shows the %s profile instead of squat copy', async (id, name) => {
  jest.spyOn(PermissionsAndroid, 'check').mockResolvedValue(true);
  await mount(id);
  const texts = tree!.root
    .findAllByType(Text)
    .map(node =>
      Array.isArray(node.props.children)
        ? node.props.children.join('')
        : String(node.props.children),
    );
  expect(texts).toContain(`${name} counter`);
  expect(texts).not.toContain('Squat counter');
  expect(tree!.root.findByType(NativePoseCamera).props.active).toBe(true);
});
test('a permission prompt foreground round-trip does not pause the initial auto-count session', async () => {
  jest
    .spyOn(PermissionsAndroid, 'check')
    .mockResolvedValueOnce(false)
    .mockResolvedValue(true);
  let complete!: (result: 'granted') => void;
  jest.spyOn(PermissionsAndroid, 'request').mockReturnValue(
    new Promise(resolve => {
      complete = resolve;
    }),
  );
  let change: (state: 'active' | 'background') => void = () => {};
  jest
    .spyOn(AppState, 'addEventListener')
    .mockImplementation((_event, listener) => {
      change = listener;
      return { remove: jest.fn() };
    });
  await mount('biceps-curl');
  Renderer.act(() =>
    tree!.root.findByProps({ label: 'Enable camera' }).props.onPress(),
  );
  Renderer.act(() => change('background'));
  await Renderer.act(async () => {
    complete('granted');
    change('active');
  });
  expect(tree!.root.findByType(NativePoseCamera).props.active).toBe(true);
});

test('Done releases capture immediately, freezes controls and only finishes once', async () => {
  jest.spyOn(PermissionsAndroid, 'check').mockResolvedValue(true);
  await mount();
  const done = tree!.root.findByProps({ label: 'Done · 0 reps' }).props.onPress;
  const finish = tree!.root.findByType(LiveCamera).props.onFinish;
  Renderer.act(() => {
    done();
    done();
  });
  expect(tree!.root.findByType(NativePoseCamera).props.active).toBe(false);
  expect(
    tree!.root.findByProps({ label: 'Done · 0 reps' }).props.disabled,
  ).toBe(true);
  expect(tree!.root.findByProps({ label: 'Resume' }).props.disabled).toBe(true);
  expect(tree!.root.findByProps({ label: 'Reset' }).props.disabled).toBe(true);
  expect(finish).toHaveBeenCalledTimes(1);
});
