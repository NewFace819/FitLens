import React from 'react';
import { StyleSheet, Text, TextInput } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import TrainingSetRow, { SetTableHeader } from './training-set-row';

let mockWidth = 411;
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: mockWidth, height: 800, scale: 2, fontScale: 1 }),
}));
afterEach(() => { mockWidth = 411; });

function headerCell(label: string, timed = false) {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  ReactTestRenderer.act(() => {
    renderer = ReactTestRenderer.create(<SetTableHeader timed={timed} />);
  });
  return renderer.root.findAllByType(Text).find(t => t.props.children === label)!;
}

// QA 2026-12-02: "SET" wrapped to "SE / T" because the header took the set number's 15 px font in a 26 px column.
test('the SET column title uses the small header font and stays on one line', () => {
  const set = headerCell('SET');
  const style = StyleSheet.flatten(set.props.style);
  const kg = StyleSheet.flatten(headerCell('KG').props.style);
  expect(style.fontSize).toBe(kg.fontSize);
  expect(style.width).toBe(26);
  expect(set.props.numberOfLines).toBe(1);
});

// QA 2026-12-15, 360 dp phone: "Camera" broke into "Came / ra" and last time's "12.5 kg × 10" was cut off.
test('a narrow phone gives the last-time column room for its numbers and the Camera chip', () => {
  const widths = () => {
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <TrainingSetRow
          set={{ kg: null, reps: null, done: false }}
          index={0}
          locked={false}
          timed={false}
          last={{ exerciseId: 'chair-squat', kg: 12.5, reps: 10 }}
          onEdit={jest.fn()}
          onComplete={jest.fn()}
          onUndo={jest.fn()}
          onCamera={jest.fn()}
        />,
      );
    });
    const cells = renderer.root.findAllByType(TextInput).map(i => Number(StyleSheet.flatten(i.props.style).width));
    const camera = renderer.root.findAllByType(Text).find(t => t.props.children === 'Camera')!;
    expect(camera.props.numberOfLines).toBe(1);
    return cells;
  };
  expect(widths()).toEqual([62, 62]);

  mockWidth = 360;
  const cells = widths();
  // 270 dp row: set number 26, tick 40, four 8 dp gaps. "12.5 kg × 10" needs about 70 dp.
  expect(270 - 26 - 40 - 32 - cells[0] - cells[1]).toBeGreaterThanOrEqual(74);
  // The titles stay lined up with the boxes.
  expect(StyleSheet.flatten(headerCell('KG').props.style).width).toBe(cells[0]);
  expect(StyleSheet.flatten(headerCell('TIME', true).props.style).width).toBe(cells[0] * 2 + 8);
});
