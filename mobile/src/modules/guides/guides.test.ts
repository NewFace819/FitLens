import { getExercise } from '../workouts/exercises';
import { getExerciseGuide, guidedExerciseIds } from './guides';

test('every guide belongs to a catalogue exercise and has start and finish frames', () => {
  const ids = guidedExerciseIds();
  expect(ids).toHaveLength(20);
  for (const id of ids) {
    expect(getExercise(id)).not.toBeNull();
    const guide = getExerciseGuide(id);
    expect(guide).not.toBeNull();
    expect(guide!.start).not.toBe(guide!.finish);
    for (const svg of [guide!.start, guide!.finish]) {
      expect(svg.startsWith('<svg')).toBe(true);
      expect(svg).toContain('fill="currentColor"');
    }
  }
});

test('exercises without a checked illustration have no guide', () => {
  expect(getExerciseGuide('bench-press')).toBeNull(); // upstream art is an incline bench
  expect(getExerciseGuide('heel-slide')).toBeNull();
  expect(getExerciseGuide('not-an-exercise')).toBeNull();
});
