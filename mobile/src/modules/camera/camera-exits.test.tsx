/** The camera's blocked states always offer a clear way back, worded for where the user came from. */
import React from 'react';
import Renderer from 'react-test-renderer';
import { LiveCamera } from './LiveCamera';
import { Button } from '../home/primitives';

jest.mock('@react-navigation/native', () => ({ useIsFocused: () => true }));
// An APK built without the native pose camera.
jest.mock('./NativePoseCamera', () => ({ hasNativePoseCamera: false, NativePoseCamera: () => null }));

let tree: Renderer.ReactTestRenderer | undefined;
afterEach(() => {
  if (tree) Renderer.act(() => tree!.unmount());
  tree = undefined;
});

async function mount(exerciseId: string, fromWorkout?: boolean) {
  const onBack = jest.fn();
  await Renderer.act(async () => {
    tree = Renderer.create(
      <LiveCamera exerciseId={exerciseId} onBack={onBack} onFinish={jest.fn()} fromWorkout={fromWorkout} />,
    );
  });
  return onBack;
}
const buttons = () => tree!.root.findAllByType(Button).map(b => b.props.label);

test('"Camera build required" now has a button back, not only the small top arrow', async () => {
  const onBack = await mount('goblet-squat', false);
  expect(JSON.stringify(tree!.toJSON())).toContain('Camera build required');
  expect(buttons()).toContain('Go back');
  Renderer.act(() => tree!.root.findAllByType(Button).find(b => b.props.label === 'Go back')!.props.onPress());
  expect(onBack).toHaveBeenCalled();
});

test('from a workout the way back says "Back to workout"', async () => {
  await mount('goblet-squat', true);
  expect(buttons()).toContain('Back to workout');
});

test('an unsupported exercise opened from Home practice does not mention a workout', async () => {
  await mount('made-up-exercise', false);
  const text = JSON.stringify(tree!.toJSON());
  expect(text).toContain('Exercise not supported yet');
  expect(text).not.toContain('Return to your workout');
  expect(buttons()).toContain('Go back');
  expect(buttons()).not.toContain('Back to workout');
});
