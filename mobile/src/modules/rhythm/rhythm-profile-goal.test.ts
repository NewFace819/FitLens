/** Rhythm with the real history and profile: profile goal changes and what counts as a session (QA bugs 8, 9, 14). */
import { hydrate, type Persistence } from '../../shared/storage';
import { resetSampleData } from '../../shared/seed';
import { getHistory, saveHistory } from '../history/history';
import { saveProfilePreferences } from '../profile/profile';
import { getRhythm, noteProfileGoalChange } from './rhythm';

// Thursday 2026-11-12, 10:00 local. Sample data: 6 weeks in a row at the profile goal of 3.
const NOW = new Date(2026, 10, 12, 10, 0);
const TODAY = '2026-11-12';

beforeEach(async () => {
  // A device-like store, so History's durable writes work.
  const disk = new Map<string, string>();
  const persistence: Persistence = { loadAll: async () => [...disk], save: async (k, v) => { disk.set(k, v); }, remove: async () => {} };
  await hydrate(persistence);
  resetSampleData(NOW);
});

test('raising sessions per week on Thursday keeps this week and the streak on the old goal', async () => {
  expect(getRhythm(TODAY)).toMatchObject({ goal: 3, streakWeeks: 6 });
  noteProfileGoalChange(5, TODAY);
  expect(await saveProfilePreferences({ daysPerWeek: 5 })).toBe(true);
  const r = getRhythm(TODAY);
  expect(r.goal).toBe(3);
  expect(r.streakWeeks).toBe(6);
  expect(r.upcomingGoal).toEqual({ weeklyGoal: 5, fromWeek: '2026-11-16' });
  expect(getRhythm('2026-11-17').goal).toBe(5);
});

test('if saving the profile fails, nothing changes', async () => {
  noteProfileGoalChange(5, TODAY); // the save below never happens
  const r = getRhythm(TODAY);
  expect(r.goal).toBe(3);
  expect(r.upcomingGoal).toBe(null);
  expect(getRhythm('2026-11-17').goal).toBe(3);
});

test('a workout stopped before any set is not a session; a second workout the same day adds nothing', async () => {
  const before = getRhythm(TODAY).thisWeek.length;
  const base = { workoutId: 'tpl-full', durationSec: 60, sessionId: null, date: TODAY, completedAt: NOW.toISOString() };
  await saveHistory({ ...base, id: 'h-pain', stoppedByPain: true, sets: [] });
  expect(getHistory().some(h => h.id === 'h-pain')).toBe(true);
  expect(getRhythm(TODAY).thisWeek).toHaveLength(before);
  const set = { exerciseId: 'ex-squat', kg: 20, reps: 10 };
  await saveHistory({ ...base, id: 'h-a', stoppedByPain: false, sets: [set] });
  await saveHistory({ ...base, id: 'h-b', stoppedByPain: false, sets: [set] });
  expect(getRhythm(TODAY).thisWeek).toHaveLength(before + 1);
});
