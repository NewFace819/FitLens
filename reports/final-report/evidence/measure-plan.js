'use strict';
/* Numbers used in Section "Weekly Plan Generation". Run from the repository root:
     node reports/final-report/evidence/measure-plan.js [path to a checkout of main]
   Reads prototype/*.js (the same files the app bundles). Calls no network. */
const path = require('node:path');
const root = path.resolve(process.argv[2] || '.');
const at = f => require(path.join(root, 'prototype', f));
const Draft = at('draft-model.js'), Workouts = at('workout-model.js');
const Exercises = at('shared/exercises.js'), C = at('shared/constants.js');
const { MemoryStorage } = at('tests/helpers.js');

const WEEK = '2026-11-09';
const all = Workouts.createWorkoutModel(new MemoryStorage()).listWorkouts();
const byId = new Map(all.map(w => [w.id, w]));
const subsets = a => a.reduce((acc, x) => acc.concat(acc.map(s => [...s, x])), [[]]);
const run = draft => draft.sessions.map(s => Draft.sessionWorkout(byId.get(s.workoutId), s));
const load = draft => run(draft).reduce((t, w) => {
  const l = Draft.loadOf(w);
  return { seconds: t.seconds + l.seconds, effort: t.effort + l.effort, sets: t.sets + w.items.reduce((n, i) => n + i.sets, 0), n: t.n + 1 };
}, { seconds: 0, effort: 0, sets: 0, n: 0 });
// Reads the tags of every exercise directly instead of reusing the filter's own helper functions.
const breaksProfile = (w, p) => w.items.some(i => {
  const e = Exercises.getExercise(i.exerciseId);
  return e.regions.some(r => p.avoidRegions.includes(r)) || e.equipment.some(x => !p.equipment.includes(x));
});
const WEEKS = [['easy', 0.1], ['normal', 0], ['hard', -0.2], ['pain', -0.3]];

console.log('== Example weeks');
const examples = [
  ['A: beginner, habit, 3 x 30 min, no equipment', { goal: 'habit', experience: 'beginner', daysPerWeek: 3, minutes: 30, equipment: [], avoidRegions: [] }],
  ['B: intermediate, muscle, 4 x 45 min, dumbbells and bands', { goal: 'muscle', experience: 'intermediate', daysPerWeek: 4, minutes: 45, equipment: ['dumbbells', 'bands'], avoidRegions: [] }],
];
for (const [name, p] of examples) {
  console.log(name);
  for (const [label, adjust] of WEEKS) {
    const l = load(Draft.generateDraft(p, WEEK, all, adjust));
    console.log(`  ${label.padEnd(6)} sessions ${l.n}  sets ${l.sets}  minutes ${Math.round(l.seconds / 60)}  sets x level ${l.effort}`);
  }
}

console.log('== Grid: 4 goals x 3 levels x 2-5 days x 16 equipment sets x 64 avoid sets x 15/30/45/60 min');
let profiles = 0, weeks = 0, sessions = 0, violations = 0, sameHard = 0;
const ratio = { easy: [], hard: [], pain: [] }, notLighter = { hard: 0, pain: 0 }, planned = new Map();
for (const goal of C.Goal) for (const experience of ['beginner', 'intermediate', 'advanced']) for (const daysPerWeek of [2, 3, 4, 5])
for (const equipment of subsets(['dumbbells', 'bands', 'mat', 'bench'])) for (const avoidRegions of subsets([...C.Region])) for (const minutes of [15, 30, 45, 60]) {
  profiles++;
  const p = { goal, experience, daysPerWeek, equipment, avoidRegions, minutes }, key = avoidRegions.join('+');
  const row = planned.get(key) || { size: avoidRegions.length, yes: 0, no: 0 };
  planned.set(key, row);
  const drafts = Object.fromEntries(WEEKS.map(([l, a]) => [l, Draft.generateDraft(p, WEEK, all, a)]));
  if (!drafts.normal) { row.no++; continue; }
  row.yes++;
  const normal = load(drafts.normal);
  for (const [label] of WEEKS) {
    weeks++;
    for (const w of run(drafts[label])) { sessions++; if (breaksProfile(w, p)) violations++; }
    if (label === 'normal') continue;
    const l = load(drafts[label]);
    ratio[label].push(l.seconds / normal.seconds);
    if (label !== 'easy' && !(l.seconds < normal.seconds && l.effort <= normal.effort)) notLighter[label]++;
  }
  const mild = Draft.generateDraft(p, WEEK, all, -0.1);
  if (JSON.stringify(mild.sessions) === JSON.stringify(drafts.hard.sessions)) sameHard++;
}
const withPlan = ratio.hard.length;
console.log(`profiles ${profiles}, with a plan ${withPlan}, weeks ${weeks}, sessions ${sessions}, unsafe sessions ${violations}`);
const q = (a, p) => [...a].sort((x, y) => x - y)[Math.floor(p * (a.length - 1))].toFixed(2);
for (const l of ['easy', 'hard', 'pain']) console.log(`${l}: planned time / normal week  median ${q(ratio[l], 0.5)}  5th ${q(ratio[l], 0.05)}  95th ${q(ratio[l], 0.95)}`);
console.log('not lighter than normal:', notLighter, `| -0.1 and -0.2 give the same week in ${sameHard} of ${withPlan}`);
console.log('== Can a week be built, by number of avoided areas (combinations of areas: all profiles / some / none)');
for (let n = 0; n <= 6; n++) {
  const rows = [...planned.entries()].filter(([, r]) => r.size === n), none = rows.filter(([, r]) => !r.yes);
  console.log(`${n}: ${rows.filter(([, r]) => !r.no).length} / ${rows.filter(([, r]) => r.yes && r.no).length} / ${none.length}` + (n <= 2 && none.length ? '  no plan: ' + none.map(([k]) => k).join(', ') : ''));
}
