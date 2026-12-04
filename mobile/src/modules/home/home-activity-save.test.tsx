import React from 'react';
import Renderer from 'react-test-renderer';
import { Alert, Modal, TextInput } from 'react-native';
import Home from '../../screens/home';
import { ActivityScreen } from '../activity/ActivityForm';
import { getActivities } from '../activity/activity';
import { getMascotMood } from '../mascot/mascot';
import { hydrate, KEYS, type Persistence } from '../../shared/storage';
jest.mock('../../navigation', () => ({
  useAppNavigation: () => ({ navigate: jest.fn() }),
}));
let tree: Renderer.ReactTestRenderer;
let disk: Map<string, string>;
let storage: Persistence;
beforeEach(async () => {
  disk = new Map();
  storage = {
    loadAll: async () => [...disk],
    save: async (key, value) => {
      disk.set(key, value);
    },
    remove: async keys => {
      keys.forEach(key => disk.delete(key));
    },
  };
  await hydrate(storage);
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await Renderer.act(async () => {
    tree = Renderer.create(<Home />);
  });
  Renderer.act(() =>
    tree.root.findAllByProps({ label: 'Log activity' })[0].props.onPress(),
  );
  Renderer.act(() =>
    tree.root.findAllByProps({ testID: 'workout-compose' })[0].props.onPress(),
  );
  Renderer.act(() => press('activity-details'));
  Renderer.act(() => {
    tree.root
      .findAllByType(TextInput)
      .find(node => node.props.accessibilityLabel === 'Name (optional)')!
      .props.onChangeText('QA walk');
  });
  Renderer.act(() => press('activity-duration'));
  Renderer.act(() => {
    const wheel = tree.root
      .findAllByProps({ testID: 'activity-minutes-scroll' })
      .find(node => typeof node.props.onMomentumScrollEnd === 'function')!;
    wheel.props.onMomentumScrollEnd({
      nativeEvent: { contentOffset: { y: 15 * wheel.props.snapToInterval } },
    });
  });
});
afterEach(() => {
  Renderer.act(() => tree.unmount());
  jest.restoreAllMocks();
});
const control = (testID: string) =>
  tree.root
    .findAllByProps({ testID })
    .find(node => typeof node.props.onPress === 'function')!;
const press = (testID: string) => control(testID).props.onPress();
const submit = () => press('activity-save');
test('the real form remains open and cannot be dismissed while its activity write is pending', async () => {
  let release!: () => void;
  jest.spyOn(storage, 'save').mockImplementation((key, value) =>
    key === KEYS.activities
      ? new Promise<void>(resolve => {
          release = () => {
            disk.set(key, value);
            resolve();
          };
        })
      : Promise.resolve(disk.set(key, value)).then(() => {}),
  );
  let pending!: Promise<void>;
  await Renderer.act(async () => {
    pending = submit();
    await Promise.resolve();
  });
  try {
    expect(getActivities()).toHaveLength(0);
    expect(control('activity-close').props.disabled).toBe(true);
    Renderer.act(() => {
      press('activity-close');
      tree.root
        .findAllByType(Modal)
        .find(node => node.props.visible)!
        .props.onRequestClose();
    });
    expect(tree.root.findByType(ActivityScreen)).toBeDefined();
  } finally {
    await Renderer.act(async () => {
      release();
      await pending;
    });
  }
  expect(tree.root.findAllByType(ActivityScreen)).toHaveLength(0);
  expect(getActivities()[0]).toMatchObject({
    name: 'QA walk',
    durationSec: 900,
  });
});
test('a failed save keeps the fields and mood, and a retry reuses the entry ID', async () => {
  const attempts: string[] = [];
  let fail = true;
  jest.spyOn(storage, 'save').mockImplementation(async (key, value) => {
    if (key === KEYS.activities) {
      attempts.push(JSON.parse(value).data[0].id);
      if (fail) throw new Error('disk full');
    }
    disk.set(key, value);
  });
  await Renderer.act(async () => {
    await submit();
  });
  expect(Alert.alert).toHaveBeenCalledWith(
    'Could not save',
    expect.any(String),
  );
  expect(getActivities()).toHaveLength(0);
  expect(getMascotMood()).toBe('happy');
  expect(tree.root.findByType(ActivityScreen)).toBeDefined();
  expect(control('activity-duration').props.value).toBe('15 min');
  fail = false;
  await Renderer.act(async () => {
    await submit();
  });
  expect(attempts).toHaveLength(2);
  expect(attempts[1]).toBe(attempts[0]);
  expect(getActivities()).toHaveLength(1);
  expect(getMascotMood()).toBe('energized');
  expect(tree.root.findAllByType(ActivityScreen)).toHaveLength(0);
  await hydrate(storage);
  expect(getActivities()[0].name).toBe('QA walk');
});
