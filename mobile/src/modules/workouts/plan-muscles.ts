/**
 * Which muscles a planned workout (or a whole planned week) works — OWNER: Hải.
 *
 * Pure: reads workouts through the store and the exercise → muscle table from Insights
 * (training-focus-model.ts `resolveMapping`), so Plan and Training Focus always agree.
 * Score per muscle = planned sets × weight (main 1, support 0.5). Levels use the same 0–4 scale and
 * colours as the Insights heatmap.
 */
import {
  getHeatLevel,
  MUSCLE_IDS,
  MUSCLE_LABELS,
  resolveMapping,
  type HeatLevel,
  type MuscleGroupId,
} from '../insights/training-focus-model';
import type { AppStore, Session } from './types';

export type MuscleScores = Record<MuscleGroupId, number>;
export type MuscleLevels = Record<MuscleGroupId, HeatLevel>;

export type WorkoutMuscles = {
  /** Main muscles, most-worked first. */
  main: MuscleGroupId[];
  /** Muscles only worked as support, most-worked first. */
  support: MuscleGroupId[];
  scores: MuscleScores;
  levels: MuscleLevels;
  /** Exercise names that work each main muscle (for "Main · Quads — Goblet Squat, …"). */
  exercisesFor: Partial<Record<MuscleGroupId, string[]>>;
};

const MAIN = 1;
const SUPPORT = 0.5;

const zeros = (): MuscleScores =>
  Object.fromEntries(MUSCLE_IDS.map(id => [id, 0])) as MuscleScores;

export function levelsFrom(scores: MuscleScores): MuscleLevels {
  const max = Math.max(0, ...MUSCLE_IDS.map(id => scores[id]));
  return Object.fromEntries(MUSCLE_IDS.map(id => [id, getHeatLevel(scores[id], max)])) as MuscleLevels;
}

/** Short everyday names for chips (no "Quads", "Lats" or "Obliques"). Several muscles share a name. */
const PLAIN: Record<MuscleGroupId, string> = {
  chest: 'Chest',
  lats: 'Upper back',
  traps: 'Upper back',
  upperBack: 'Upper back',
  lowerBack: 'Lower back',
  shoulders: 'Shoulders',
  biceps: 'Front of arms',
  triceps: 'Back of arms',
  forearms: 'Forearms',
  abs: 'Belly',
  obliques: 'Side of belly',
  quads: 'Front thighs',
  hamstrings: 'Back thighs',
  glutes: 'Glutes',
  calves: 'Calves',
  adductors: 'Inner thighs',
  tibialis: 'Shins',
};

/** Anatomical name, for places that need the precise muscle (Insights detail). */
export const muscleLabel = (id: MuscleGroupId) => MUSCLE_LABELS[id];

/** Everyday names for a list of muscles, in the same order, without repeats. */
export function plainLabels(ids: readonly MuscleGroupId[]): string[] {
  return [...new Set(ids.map(id => PLAIN[id]))];
}

/** Everyday names for where a muscle is, for people who don't know "tibialis" or "adductors". */
const AREA: Record<MuscleGroupId, string> = {
  chest: 'chest',
  lats: 'upper back',
  traps: 'upper back',
  upperBack: 'upper back',
  lowerBack: 'lower back',
  shoulders: 'shoulders',
  biceps: 'front of the arms',
  triceps: 'back of the arms',
  forearms: 'forearms',
  abs: 'belly',
  obliques: 'sides of the belly',
  quads: 'front of the thighs',
  hamstrings: 'back of the thighs',
  glutes: 'glutes (bum)',
  calves: 'calves',
  adductors: 'inner thighs',
  tibialis: 'shins',
};

/** Body areas for a list of muscles, without repeats, in body order. */
export function bodyAreas(ids: MuscleGroupId[]): string[] {
  return [...new Set(MUSCLE_IDS.filter(id => ids.includes(id)).map(id => AREA[id]))];
}

type Store = Pick<AppStore, 'getWorkout' | 'exerciseName'>;

export function workoutMuscles(store: Store, workoutId: string): WorkoutMuscles {
  const scores = zeros();
  const mainScore = zeros();
  const exercisesFor: Partial<Record<MuscleGroupId, string[]>> = {};
  const workout = store.getWorkout(workoutId);
  for (const item of workout?.items ?? []) {
    const mapping = resolveMapping(item.exerciseId);
    if (!mapping) continue;
    const sets = Number.isFinite(item.sets) && item.sets > 0 ? item.sets : 1;
    const name = store.exerciseName(item.exerciseId);
    for (const m of mapping.main) {
      scores[m] += sets * MAIN;
      mainScore[m] += sets;
      const list = (exercisesFor[m] ??= []);
      if (!list.includes(name)) list.push(name);
    }
    for (const m of mapping.support) scores[m] += sets * SUPPORT;
  }
  const byScore = (a: MuscleGroupId, b: MuscleGroupId) => scores[b] - scores[a] || MUSCLE_IDS.indexOf(a) - MUSCLE_IDS.indexOf(b);
  const main = MUSCLE_IDS.filter(id => mainScore[id] > 0).sort(byScore);
  const support = MUSCLE_IDS.filter(id => scores[id] > 0 && mainScore[id] === 0).sort(byScore);
  return { main, support, scores, levels: levelsFrom(scores), exercisesFor };
}

export type WeekMuscles = {
  levels: MuscleLevels;
  /** Muscles no planned or done session touches this week (empty when the week has no sessions). */
  untouched: MuscleGroupId[];
};

/** All sessions of the week count (planned and done): the week's training, not just what is left. */
export function weekMuscles(store: Store, sessions: Pick<Session, 'workoutId' | 'status'>[]): WeekMuscles {
  const scores = zeros();
  const counted = sessions.filter(s => s.status !== 'skipped');
  for (const s of counted) {
    const w = workoutMuscles(store, s.workoutId);
    for (const id of MUSCLE_IDS) scores[id] += w.scores[id];
  }
  const untouched = counted.length ? MUSCLE_IDS.filter(id => scores[id] === 0) : [];
  return { levels: levelsFrom(scores), untouched };
}
