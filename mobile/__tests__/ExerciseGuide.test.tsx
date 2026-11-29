import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import ExerciseGuideButton from '../src/ui/exercise-guide';
import { GUIDE_CREDIT } from '../src/modules/guides/guides';

const texts = (r: ReactTestRenderer.ReactTestRenderer) =>
  r.root.findAll(n => typeof n.props.children === 'string').map(n => n.props.children as string);

test('How to opens the start and finish illustrations with the CC BY-SA credit', async () => {
  let r!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    r = ReactTestRenderer.create(<ExerciseGuideButton exerciseId="goblet-squat" />);
  });
  await act(async () => {
    r.root.findByProps({ testID: 'guide-goblet-squat' }).props.onPress();
  });
  const shown = texts(r).join('\n');
  expect(shown).toContain('1 · Start');
  expect(shown).toContain('2 · Finish');
  const credit = r.root.findByProps({ testID: 'guide-credit' }).props.children;
  expect(credit).toContain(GUIDE_CREDIT);
  expect(GUIDE_CREDIT).toContain('CC BY-SA 4.0');
});

test('renders nothing for an exercise without a checked illustration', async () => {
  let r!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    r = ReactTestRenderer.create(<ExerciseGuideButton exerciseId="heel-slide" />);
  });
  expect(r.toJSON()).toBeNull();
});
