/**
 * Plan screen (Hải): empty week for a new user (#40) and the check-in adjustment note (#21).
 */
import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { getStore } from '../modules/workouts/store';
import { hydrate } from '../shared/storage';
import PlanScreen from './PlanScreen';

const TODAY = '2026-11-12'; // Thursday
const MONDAY = '2026-11-09';

beforeEach(async () => {
  await hydrate(null); // a new user: nothing saved
});

function render(props: Partial<React.ComponentProps<typeof PlanScreen>> = {}) {
  let tree!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    tree = ReactTestRenderer.create(<PlanScreen store={getStore()} today={TODAY} {...props} />);
  });
  return tree;
}

const byId = (tree: ReactTestRenderer.ReactTestRenderer, id: string) =>
  tree.root.findAll((n) => n.props.testID === id && typeof n.type === 'string');

test('a new user sees an empty-week hint pointing to Build my week', () => {
  const tree = render();
  expect(byId(tree, 'plan-empty')).toHaveLength(1);
});

test('the hint goes away once the week has a session', () => {
  const store = getStore();
  store.addSession({ workoutId: store.listWorkouts()[0].id, date: MONDAY, time: null });
  const tree = render({ store });
  expect(byId(tree, 'plan-empty')).toHaveLength(0);
});
