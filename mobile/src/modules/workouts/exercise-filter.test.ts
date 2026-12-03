import { getStore } from './store';
import {
  EMPTY_FILTER,
  filterExercises,
  filterOptions,
  exerciseFilterable,
  isFilterActive,
  matchesFilter,
  toggleIn,
  workoutFilterable,
  workoutLevel,
  type ExerciseFilter,
} from './exercise-filter';

const store = getStore();
const all = store.listExercises();
const byId = new Map(all.map(e => [e.id, e] as const));
const ids = (list: { id: string }[]) => list.map(e => e.id);
const f = (patch: Partial<ExerciseFilter>): ExerciseFilter => ({ ...EMPTY_FILTER, ...patch });

test('every catalogue exercise carries a level of 1, 2 or 3', () => {
  for (const e of all) expect([1, 2, 3]).toContain(e.level);
});

test('an empty filter keeps everything and is not "active"', () => {
  expect(filterExercises(all, EMPTY_FILTER)).toHaveLength(all.length);
  expect(isFilterActive(EMPTY_FILTER)).toBe(false);
  expect(isFilterActive(f({ query: '  ' }))).toBe(false);
  expect(isFilterActive(f({ levels: [1] }))).toBe(true);
});

test('level filter picks only those levels, several at once', () => {
  expect(filterExercises(all, f({ levels: [3] })).every(e => e.level === 3)).toBe(true);
  expect(ids(filterExercises(all, f({ levels: [3] })))).toEqual(expect.arrayContaining(['bench-press', 'romanian-deadlift']));
  const easyOrMedium = filterExercises(all, f({ levels: [1, 2] }));
  expect(easyOrMedium.some(e => e.level === 3)).toBe(false);
  expect(easyOrMedium.length).toBeGreaterThan(filterExercises(all, f({ levels: [1] })).length);
});

test('muscle filter matches any selected muscle', () => {
  const core = filterExercises(all, f({ muscles: ['core'] }));
  expect(ids(core)).toEqual(expect.arrayContaining(['dead-bug', 'glute-bridge']));
  expect(core.every(e => e.muscles.includes('core'))).toBe(true);
  const coreOrChest = filterExercises(all, f({ muscles: ['core', 'chest'] }));
  expect(ids(coreOrChest)).toEqual(expect.arrayContaining(['dead-bug', 'push-up']));
});

test('equipment means "what I have": bodyweight always passes, "none" alone is bodyweight only', () => {
  const bodyOnly = filterExercises(all, f({ equipment: ['none'] }));
  expect(bodyOnly.every(e => e.equipment.length === 0)).toBe(true);
  expect(ids(bodyOnly)).toContain('push-up');

  const withDumbbells = filterExercises(all, f({ equipment: ['dumbbells'] }));
  expect(ids(withDumbbells)).toEqual(expect.arrayContaining(['goblet-squat', 'push-up']));
  expect(ids(withDumbbells)).not.toContain('bench-press'); // needs a barbell and bench
  expect(ids(withDumbbells)).not.toContain('band-pull-apart');

  const both = filterExercises(all, f({ equipment: ['dumbbells', 'bands'] }));
  expect(ids(both)).toContain('band-pull-apart');
});

test('"safe only" hides exercises that load an avoided region', () => {
  const kneesOut = filterExercises(all, f({ safeOnly: true }), ['knees']);
  expect(ids(kneesOut)).not.toContain('goblet-squat');
  expect(kneesOut.every(e => !e.regions.includes('knees'))).toBe(true);
  // off by default, even when there are regions to avoid
  expect(filterExercises(all, f({}), ['knees'])).toHaveLength(all.length);
  // nothing to avoid, nothing hidden
  expect(filterExercises(all, f({ safeOnly: true }), [])).toHaveLength(all.length);
});

test('search matches the name or the equipment, ignoring case', () => {
  expect(ids(filterExercises(all, f({ query: ' GOBLET ' })))).toEqual(['goblet-squat']);
  expect(ids(filterExercises(all, f({ query: 'bands' })))).toEqual(expect.arrayContaining(['band-biceps-curl']));
});

test('filters combine (AND across kinds)', () => {
  const result = filterExercises(all, f({ levels: [1], muscles: ['legs'], equipment: ['none'] }));
  expect(result.length).toBeGreaterThan(0);
  expect(result.every(e => e.level === 1 && e.muscles.includes('legs') && e.equipment.length === 0)).toBe(true);
});

test('a routine is as hard as its hardest exercise', () => {
  const upper = store.getWorkout('tpl-upper')!; // has bench press (3)
  const bodyweight = store.getWorkout('tpl-bodyweight')!; // all easy
  const fullPlan = store.getWorkout('tpl-full-plan')!; // goblet squat, floor press, hip hinge (2)
  expect(workoutLevel(upper, byId)).toBe(3);
  expect(workoutLevel(bodyweight, byId)).toBe(1);
  expect(workoutLevel(fullPlan, byId)).toBe(2);
  expect(workoutLevel({ items: [] }, byId)).toBeNull();
});

test('a routine is described by the union of its exercises, and filters like an exercise', () => {
  const upper = workoutFilterable(store.getWorkout('tpl-upper')!, byId);
  expect(upper.muscles).toEqual(expect.arrayContaining(['chest', 'back', 'shoulders', 'arms']));
  expect(upper.equipment).toEqual(expect.arrayContaining(['barbell', 'machine']));
  expect(matchesFilter(upper, f({ levels: [3] }))).toBe(true);
  expect(matchesFilter(upper, f({ levels: [1] }))).toBe(false);
  expect(matchesFilter(upper, f({ equipment: ['none'] }))).toBe(false);
  const walk = workoutFilterable(store.getWorkout('tpl-walk')!, byId);
  expect(matchesFilter(walk, f({ equipment: ['none'], levels: [1] }))).toBe(true);
  // an empty custom workout has no level, so a level filter hides it
  expect(matchesFilter(workoutFilterable({ title: 'x', items: [] }, byId), f({ levels: [1, 2, 3] }))).toBe(false);
});

test('options come from the list: muscles in body order, equipment with "none" first', () => {
  const { muscles, equipment } = filterOptions(all.map(exerciseFilterable));
  expect(muscles).toEqual(['chest', 'back', 'shoulders', 'arms', 'legs', 'glutes', 'core']);
  expect(equipment[0]).toBe('none');
  expect(equipment).toEqual(expect.arrayContaining(['dumbbells', 'bands', 'barbell', 'machine']));
});

test('toggleIn adds then removes', () => {
  expect(toggleIn([1], 2)).toEqual([1, 2]);
  expect(toggleIn([1, 2], 1)).toEqual([2]);
});
