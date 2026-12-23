import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import { BodyProfileFields, BodyProfileSettings } from './BodyProfileFields';
import { Text } from 'react-native';
import { ActivityWheel } from '../activity/ActivityWheel';
import { StepsScreen } from '../home/StepsView';
import { clearAll, hydrate } from '../../shared/storage';
import { saveBodyProfile } from './body-profile';

beforeEach(async () => {
  await hydrate(null);
  clearAll();
});

test('compact sex picker keeps selection, save, and not-specified actions accessible', async () => {
  const onChange = jest.fn(async () => true);
  let tree!: Renderer.ReactTestRenderer;
  await act(async () => {
    tree = Renderer.create(<BodyProfileFields profile={{}} onChange={onChange} />);
  });
  const press = (label: string) => tree.root.findAll(n => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function')[0];
  await act(async () => press('Sex, Choose').props.onPress());
  expect(press('Save').props.disabled).toBe(true);
  await act(async () => press('Female').props.onPress());
  expect(press('Female').props.accessibilityState.checked).toBe(true);
  expect(press('Male').props.accessibilityState.checked).toBe(false);
  await act(async () => press('Save').props.onPress());
  expect(onChange).toHaveBeenLastCalledWith({ sex: 'female' });
  await act(async () => press('Sex, Choose').props.onPress());
  await act(async () => tree.root.findAll(n => typeof n.props.onPress === 'function' && n.findAllByType(Text).some(t => t.props.children === 'Not specified'))[0].props.onPress());
  expect(onChange).toHaveBeenLastCalledWith({ sex: null });
  await act(async () => tree.unmount());
});

test('automatic step length opens and saves at the displayed estimate', async () => {
  const onChange = jest.fn(async () => true);
  let tree!: Renderer.ReactTestRenderer;
  await act(async () => {
    tree = Renderer.create(<BodyProfileFields settings profile={{ heightCm: 180, sex: 'male' }} onChange={onChange} />);
  });
  await act(async () => {
    tree.root.findAll(n => n.props.accessibilityLabel === 'Step length, Auto: 74.7 cm' && typeof n.props.onPress === 'function')[0].props.onPress();
  });
  const wheel = tree.root.findByType(ActivityWheel);
  expect(wheel.props.display(wheel.props.value)).toBe('74.7 cm');
  await act(async () => {
    await tree.root.findAll(n => n.props.accessibilityLabel === 'Save' && typeof n.props.onPress === 'function')[0].props.onPress();
  });
  expect(onChange).toHaveBeenCalledWith({ stepLengthCm: 74.7 });
  await act(async () => tree.unmount());
});

test('height picker uses whole centimetres and whole inches without fractional display', async () => {
  const onChange = jest.fn(async () => true);
  let tree!: Renderer.ReactTestRenderer;
  await act(async () => {
    tree = Renderer.create(<BodyProfileFields profile={{ heightCm: 170.18 }} onChange={onChange} />);
  });
  const press = (label: string) => tree.root.findAll(n => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function')[0];
  await act(async () => press('Height, 170 cm').props.onPress());
  let wheel = tree.root.findByType(ActivityWheel);
  expect(wheel.props.count).toBe(201);
  expect(wheel.props.display(wheel.props.value - 1)).toBe('169 cm');
  expect(wheel.props.display(wheel.props.value)).toBe('170 cm');
  expect(wheel.props.display(wheel.props.value + 1)).toBe('171 cm');
  await act(async () => tree.root.findAll(n => typeof n.props.onPress === 'function' && n.props.accessibilityRole === 'button' && n.findAllByType(Text).some(t => t.props.children === 'ft / in'))[0].props.onPress());
  wheel = tree.root.findByType(ActivityWheel);
  expect(wheel.props.display(wheel.props.value - 1)).toBe('5 ft 6 in');
  expect(wheel.props.display(wheel.props.value)).toBe('5 ft 7 in');
  expect(wheel.props.display(wheel.props.value + 1)).toBe('5 ft 8 in');
  await act(async () => press('Save').props.onPress());
  expect(onChange).toHaveBeenCalledWith({ heightCm: 170.18 });
  await act(async () => tree.unmount());
});

test('real step history uses the body profile for the selected day', async () => {
  await saveBodyProfile({ stepLengthCm: 80 });
  let tree!: Renderer.ReactTestRenderer;
  await act(async () => {
    tree = Renderer.create(<StepsScreen todayDate="2026-12-23" history={{ '2026-12-22': 1000, '2026-12-23': 2000 }} />);
  });
  expect(JSON.stringify(tree.toJSON())).toContain('1.60 km');
  await act(async () => {
    tree.root.findAll(n => n.props.testID === 'steps-day-2026-12-22' && typeof n.props.onPress === 'function')[0].props.onPress();
  });
  expect(JSON.stringify(tree.toJSON())).toContain('0.80 km');
  await act(async () => tree.unmount());
});

test('manual edits clear the stale import result', async () => {
  let tree!: Renderer.ReactTestRenderer;
  await act(async () => {
    tree = Renderer.create(<BodyProfileSettings onBack={() => {}} adapter={{
      getSdkStatus: async () => 'available',
      checkPermission: async () => false,
      requestPermission: async () => false,
      requestProfilePermissions: async () => false,
      getBodyMeasurements: async () => ({}),
      getTodaySteps: async () => ({ hasData: false, steps: null }),
      openHealthConnectSettings: async () => true,
      openHealthConnectProvider: async () => true,
    }} />);
  });
  await act(async () => {
    await tree.root.findAll(n => typeof n.props.onPress === 'function' && n.findAllByType(Text).some(t => t.props.children === 'Import from Health Connect'))[0].props.onPress();
  });
  expect(JSON.stringify(tree.toJSON())).toContain('No new measurements available.');
  await act(async () => {
    await tree.root.findByType(BodyProfileFields).props.onChange({ heightCm: 170 });
  });
  expect(JSON.stringify(tree.toJSON())).not.toContain('No new measurements available.');
  await act(async () => tree.unmount());
});
