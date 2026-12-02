import { hydrate } from '../../shared/storage';
import { getStore } from './store';
import { weekMuscles, workoutMuscles } from './plan-muscles';

beforeEach(async () => {
  await hydrate(null);
});

test('a workout lists its main muscles first and support muscles separately', () => {
  const m = workoutMuscles(getStore(), 'tpl-upper');
  expect(m.main).toEqual(expect.arrayContaining(['chest', 'shoulders']));
  expect(m.main).not.toContain('quads');
  for (const id of m.support) expect(m.main).not.toContain(id);
  expect(m.levels.chest).toBeGreaterThan(0);
  expect(m.levels.quads).toBe(0);
  expect(m.exercisesFor.chest).toContain('Bench Press');
});

test('an unknown workout works nothing and never throws', () => {
  const m = workoutMuscles(getStore(), 'wk-missing');
  expect(m.main).toEqual([]);
  expect(Object.values(m.levels).every(l => l === 0)).toBe(true);
});

test('the week adds sessions up, ignores skipped ones, and names untouched muscles', () => {
  const upperOnly = weekMuscles(getStore(), [{ workoutId: 'tpl-upper', status: 'planned' }]);
  expect(upperOnly.untouched).toContain('quads');
  expect(upperOnly.untouched).not.toContain('chest');

  const both = weekMuscles(getStore(), [
    { workoutId: 'tpl-upper', status: 'done' },
    { workoutId: 'tpl-lower', status: 'planned' },
  ]);
  expect(both.untouched).not.toContain('quads');
  expect(both.levels.quads).toBeGreaterThan(0);

  const skipped = weekMuscles(getStore(), [{ workoutId: 'tpl-lower', status: 'skipped' }]);
  expect(skipped.untouched).toEqual([]); // no counted sessions → nothing to warn about
  expect(skipped.levels.quads).toBe(0);
});

test('an empty week has no warning', () => {
  expect(weekMuscles(getStore(), []).untouched).toEqual([]);
});

test('plain labels use everyday words and merge muscles that share one', () => {
  const { plainLabels } = require('./plan-muscles');
  expect(plainLabels(['quads', 'adductors', 'tibialis'])).toEqual(['Front thighs', 'Inner thighs', 'Shins']);
  expect(plainLabels(['lats', 'upperBack', 'traps'])).toEqual(['Upper back']);
});
