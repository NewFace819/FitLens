import type { HistoryEntry } from '../history/history-model';
import { setVolumeKg, totals } from '../history/history-summary';
import { rankLoggedExercises } from './monthly-recap-model';
import { buildTrainingFocusSummary } from './training-focus-model';
import { JOURNAL } from './yearly-journal-motion';

export type WorkoutStoryCard = 'volume' | 'sets' | 'focus' | 'halves';

export const SMALL_CAR_WEIGHT_KG = 1500;

export function trainingVolumeComparison(volumeKg: number) {
  const cars = volumeKg / SMALL_CAR_WEIGHT_KG;
  if (cars >= 1) {
    const count = Math.round(cars * 10) / 10;
    return 'About ' + count.toLocaleString('en-US') + (count === 1 ? ' small car' : ' small cars');
  }
  if (cars < 0.01) return 'Less than 1% of a small car';
  return 'About ' + Math.min(99, Math.round(cars * 100)) + '% of a small car';
}

export function summarizeYearlyWorkouts(entries: readonly HistoryEntry[], year: number) {
  const anchor = `${year}-01-01`;
  const split = `${year}-07-01`;
  const workouts = entries.filter(entry => entry.date.startsWith(`${year}-`) && entry.sets.length > 0);
  const summary = totals(workouts);
  const months = Array<number>(12).fill(0);
  let reps = 0;
  for (const workout of workouts) {
    const month = Number(workout.date.slice(5, 7)) - 1;
    for (const set of workout.sets) {
      if (month >= 0 && month < months.length) months[month] += setVolumeKg(set);
      reps += set.reps ?? 0;
    }
  }
  const topExercises = rankLoggedExercises(workouts).slice(0, 3).map(exercise => ({
    ...exercise,
    name: exercise.name === exercise.id
      ? exercise.name.replace(/[-_]+/g, ' ').replace(/\b[a-z]/g, letter => letter.toUpperCase())
      : exercise.name,
  }));
  const focus = buildTrainingFocusSummary(workouts, anchor, 'year');
  const halves = [workouts.filter(entry => entry.date < split), workouts.filter(entry => entry.date >= split)]
    .map(half => buildTrainingFocusSummary(half, anchor, 'year'));
  const cards: WorkoutStoryCard[] = [];
  if (summary.sets) {
    if (summary.volumeKg > 0) cards.push('volume');
    cards.push('sets');
    if (focus.mappedSets > 0) cards.push('focus');
    if (halves.every(half => half.mappedSets >= 8 && half.sessions >= 2)) cards.push('halves');
  }
  return { summary, months, reps, topExercises, focus, halves, cards };
}

export type WorkoutStory = ReturnType<typeof summarizeYearlyWorkouts>;

export const WORKOUT_STORY = { firstFocus: JOURNAL.title, focusFrames: 19, stepFrames: 9, exitFrames: 9 } as const;

export function workoutStoryHold(index: number) {
  'worklet';
  return WORKOUT_STORY.firstFocus + WORKOUT_STORY.focusFrames + index * WORKOUT_STORY.stepFrames;
}

export function workoutStoryTiming(start: number, insertLength: number, cardCount: number) {
  const offset = start - JOURNAL.panelIn + 1;
  const checkpoints = Array.from({ length: cardCount }, (_, index) => ({
    start: offset + (index ? workoutStoryHold(index - 1) : WORKOUT_STORY.firstFocus),
    hold: offset + workoutStoryHold(index),
  }));
  const end = offset + workoutStoryHold(Math.max(0, cardCount - 1)) + WORKOUT_STORY.exitFrames;
  return { offset, checkpoints, end, delta: end - (JOURNAL.title - 1 + insertLength) };
}
