import React from 'react';
import { TextInput } from 'react-native';
import Renderer from 'react-test-renderer';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { addDays, toDateKey } from '../../shared/dates';
import type { Activity } from './activity';
import { ActivityScreen } from './ActivityForm';

const picker = DateTimePickerAndroid as unknown as {
  nextTime: string | null;
  open: jest.Mock;
};
let tree: Renderer.ReactTestRenderer;
let saved: Activity[];
const today = toDateKey(new Date());

async function open(date = today) {
  saved = [];
  await Renderer.act(async () => {
    tree = Renderer.create(
      <ActivityScreen
        date={date}
        enabled
        save={async entry => {
          saved.push(entry);
          return true;
        }}
      />,
    );
  });
}
afterEach(async () => {
  await Renderer.act(async () => tree.unmount());
  picker.nextTime = null;
  picker.open.mockClear();
});
const byId = (id: string) =>
  tree.root
    .findAllByProps({ testID: id })
    .find(node => typeof node.props.onPress === 'function')!;
const press = async (id: string) => {
  await Renderer.act(async () => {
    await byId(id).props.onPress();
  });
};

test('opens on Today with duration unset and its picker unmounted', async () => {
  await open();
  expect(byId('activity-date').props.value).toBe('Today');
  expect(byId('activity-save').props.disabled).toBe(true);
  expect(byId('activity-minutes-20')).toBeUndefined();
});

test('saves the selected day, start time, workout duration and active calories', async () => {
  const yesterday = addDays(today, -1);
  await open(yesterday);
  picker.nextTime = '10:00';
  await press('activity-time');
  await press('activity-duration');
  await Renderer.act(async () => {
    const wheel = tree.root
      .findAllByProps({ testID: 'activity-minutes-scroll' })
      .find(node => typeof node.props.onMomentumScrollEnd === 'function')!;
    wheel.props.onMomentumScrollEnd({
      nativeEvent: { contentOffset: { y: 20 * wheel.props.snapToInterval } },
    });
  });
  await Renderer.act(async () => {
    tree.root
      .findAllByType(TextInput)
      .find(
        input =>
          input.props.accessibilityLabel ===
          'Active calories · kcal (optional)',
      )!
      .props.onChangeText('140');
  });
  await press('activity-save');
  expect(saved[0]).toMatchObject({
    date: yesterday,
    durationSec: 1200,
    activeKcal: 140,
  });
  expect(toDateKey(new Date(saved[0].at))).toBe(yesterday);
  expect(new Date(saved[0].at).getHours()).toBe(10);
});

test('opens a native date picker capped at today and displays the chosen day', async () => {
  await open(addDays(today, -5));
  expect(byId('activity-date').props.value).not.toBe('Today');
  picker.nextTime = '10:00';
  await press('activity-date');
  expect(picker.open).toHaveBeenCalledWith(
    expect.objectContaining({ mode: 'date', maximumDate: expect.any(Date) }),
  );
  expect(byId('activity-date').props.value).toBe('Today');
});

test('changes workout type from the wheel and hides unsupported distance', async () => {
  await open();
  await press('activity-type');
  await press('activity-type-wheel-5');
  expect(byId('activity-type').props.value).toBe('Other movement');
  expect(
    tree.root
      .findAllByType(TextInput)
      .some(
        input => input.props.accessibilityLabel === 'Distance · km (optional)',
      ),
  ).toBe(false);
});
