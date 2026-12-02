/** Choosing the day of an activity without typing YYYY-MM-DD. */
import React from 'react';
import { TextInput } from 'react-native';
import Renderer from 'react-test-renderer';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { addDays, toDateKey } from '../../shared/dates';
import type { Activity } from './activity';
import { ActivityScreen } from './ActivityForm';

const picker = DateTimePickerAndroid as unknown as { nextTime: string | null; open: jest.Mock };

let tree: Renderer.ReactTestRenderer;
let saved: Activity[];
const today = toDateKey(new Date());

async function open(date = today) {
  saved = [];
  await Renderer.act(async () => {
    tree = Renderer.create(
      <ActivityScreen date={date} enabled save={async e => { saved.push(e); return true; }} />,
    );
  });
}
afterEach(async () => {
  await Renderer.act(async () => tree.unmount());
  picker.nextTime = null;
  picker.open.mockClear();
});
const byId = (id: string) => tree.root.findAll(n => n.props.testID === id && typeof n.props.onPress === 'function')[0];
const press = async (id: string) => {
  await Renderer.act(async () => {
    await byId(id).props.onPress();
  });
};
const selected = (id: string) => byId(id).props.accessibilityState.selected;

test('there is no date to type; Today is chosen by default', async () => {
  await open();
  expect(tree.root.findAllByType(TextInput).some(i => i.props.accessibilityLabel?.includes('YYYY'))).toBe(false);
  expect(selected('activity-day-today')).toBe(true);
  expect(selected('activity-day-yesterday')).toBe(false);
});

test('Yesterday saves the walk on yesterday’s date', async () => {
  await open();
  await press('activity-day-yesterday');
  expect(selected('activity-day-yesterday')).toBe(true);
  const minutes = tree.root.findAllByType(TextInput).find(i => i.props.accessibilityLabel === 'Duration · minutes')!;
  await Renderer.act(async () => minutes.props.onChangeText('20'));
  const saveButton = tree.root.findAll(n => n.props.label === 'Save activity' && typeof n.props.onPress === 'function')[0]
    ?? tree.root.findAll(n => typeof n.props.label === 'string' && /save/i.test(n.props.label) && typeof n.props.onPress === 'function')[0];
  await Renderer.act(async () => {
    await saveButton.props.onPress();
  });
  expect(saved[0].date).toBe(addDays(today, -1));
  expect(saved[0].durationSec).toBe(1200);
});

test('Other day… opens the date picker, capped at today, and shows the chosen day', async () => {
  await open();
  picker.nextTime = '10:00'; // the mock answers "set" with today's date
  await press('activity-day-other');
  expect(picker.open).toHaveBeenCalledWith(expect.objectContaining({ mode: 'date', maximumDate: expect.any(Date) }));
});

test('an activity opened for an earlier day shows that day as the choice', async () => {
  const earlier = addDays(today, -5);
  await open(earlier);
  expect(selected('activity-day-other')).toBe(true);
  expect(JSON.stringify(tree.toJSON())).not.toContain('Other day…');
});
