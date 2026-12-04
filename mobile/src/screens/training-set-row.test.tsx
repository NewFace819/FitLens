import React from 'react';
import { StyleSheet, Text } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { SetTableHeader } from './training-set-row';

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
