/**
 * Difficulty levels and filtering for exercises and routines. Pure: no React, no storage.
 * An exercise's level comes from the catalogue (prototype/shared/exercises.js); a workout is as hard
 * as its hardest exercise.
 */
import type { ExerciseInfo, Level, MuscleGroup, Region, Workout } from './types';

export const LEVELS: readonly Level[] = [1, 2, 3];
export const LEVEL_LABEL: Record<Level, string> = { 1: 'Easy', 2: 'Medium', 3: 'Hard' };

/** Something the filter can look at: an exercise, or a routine described by its exercises. */
export type Filterable = {
  name: string;
  level: Level | null;
  muscles: readonly string[];
  equipment: readonly string[];
  regions: readonly Region[];
};

export type ExerciseFilter = {
  query: string;
  levels: Level[];
  muscles: string[];
  /**
   * What the user has. Empty = no restriction. Otherwise only items whose equipment is all in this
   * list pass, so bodyweight items always pass. 'none' on its own means bodyweight only.
   */
  equipment: string[];
  /** Hide anything that loads a region the user avoids or recently hurt. */
  safeOnly: boolean;
};

export const NO_EQUIPMENT = 'none';
export const EMPTY_FILTER: ExerciseFilter = { query: '', levels: [], muscles: [], equipment: [], safeOnly: false };

export function isFilterActive(f: ExerciseFilter): boolean {
  return !!f.query.trim() || f.levels.length > 0 || f.muscles.length > 0 || f.equipment.length > 0 || f.safeOnly;
}

export function toggleIn<T>(list: readonly T[], value: T): T[] {
  return list.includes(value) ? list.filter(x => x !== value) : [...list, value];
}

export function exerciseFilterable(ex: ExerciseInfo): Filterable {
  return { name: ex.name, level: ex.level, muscles: ex.muscles, equipment: ex.equipment, regions: ex.regions };
}

/** A routine as the filter sees it: hardest exercise, and the union of muscles, equipment and regions. */
export function workoutFilterable(w: Pick<Workout, 'title' | 'items'>, byId: ReadonlyMap<string, ExerciseInfo>): Filterable {
  const exercises = w.items.map(i => byId.get(i.exerciseId)).filter((e): e is ExerciseInfo => !!e);
  const union = <T,>(pick: (e: ExerciseInfo) => readonly T[]): T[] => [...new Set(exercises.flatMap(pick))];
  return {
    name: w.title,
    level: exercises.length ? (Math.max(...exercises.map(e => e.level)) as Level) : null,
    muscles: union(e => e.muscles),
    equipment: union(e => e.equipment),
    regions: union(e => e.regions),
  };
}

export function workoutLevel(w: Pick<Workout, 'items'>, byId: ReadonlyMap<string, ExerciseInfo>): Level | null {
  return workoutFilterable({ title: '', items: w.items }, byId).level;
}

export function matchesFilter(item: Filterable, filter: ExerciseFilter, avoid: readonly Region[] = []): boolean {
  const q = filter.query.trim().toLowerCase();
  if (q && !item.name.toLowerCase().includes(q) && !item.equipment.some(e => e.toLowerCase().includes(q))) return false;
  if (filter.levels.length && (item.level === null || !filter.levels.includes(item.level))) return false;
  if (filter.muscles.length && !item.muscles.some(m => filter.muscles.includes(m))) return false;
  if (filter.equipment.length) {
    const have = new Set(filter.equipment.filter(e => e !== NO_EQUIPMENT));
    if (!item.equipment.every(e => have.has(e))) return false;
  }
  if (filter.safeOnly && item.regions.some(r => avoid.includes(r))) return false;
  return true;
}

export function filterExercises(list: readonly ExerciseInfo[], filter: ExerciseFilter, avoid: readonly Region[] = []): ExerciseInfo[] {
  return list.filter(ex => matchesFilter(exerciseFilterable(ex), filter, avoid));
}

/** Filter options come from what is actually in the list, so a new muscle or machine shows up by itself. */
export function filterOptions(items: readonly Filterable[]): { muscles: string[]; equipment: string[] } {
  const muscleOrder: MuscleGroup[] = ['chest', 'back', 'shoulders', 'arms', 'legs', 'glutes', 'core'];
  const present = new Set(items.flatMap(i => i.muscles));
  const gear = new Set(items.flatMap(i => i.equipment));
  return {
    muscles: [...muscleOrder.filter(m => present.has(m)), ...[...present].filter(m => !muscleOrder.includes(m as MuscleGroup))],
    equipment: [NO_EQUIPMENT, ...[...gear].sort()],
  };
}

export function equipmentLabel(key: string): string {
  return key === NO_EQUIPMENT ? 'No equipment' : key.charAt(0).toUpperCase() + key.slice(1);
}
export const muscleLabel = (m: string) => m.charAt(0).toUpperCase() + m.slice(1);
