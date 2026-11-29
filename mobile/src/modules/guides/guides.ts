/**
 * Exercise guides: start and finish illustrations for catalogue exercises (OWNER: Tu).
 * Pure lookup over frames.generated.ts; credits and license in SOURCES.md.
 */
import { FRAMES, GUIDE_SOURCES } from './frames.generated';

export type ExerciseGuide = {
  /** SVG markup for the start and finish positions. Fill is `currentColor`: pass `color` to tint. */
  start: string;
  finish: string;
  /** Name of the upstream illustration, shown in the credit line. */
  illustrationName: string;
};

/** Shown under every illustration (CC BY-SA 4.0 attribution). */
export const GUIDE_CREDIT =
  'Illustrations: Workout Guide by Bryl Lim, partly based on Everkinetic. CC BY-SA 4.0. Recoloured by FitLens.';
export const GUIDE_LICENSE_URL = 'https://creativecommons.org/licenses/by-sa/4.0/';
export const GUIDE_SOURCE_URL = 'https://github.com/bryllim/workout-guide';

export function getExerciseGuide(exerciseId: string): ExerciseGuide | null {
  const source = GUIDE_SOURCES[exerciseId];
  if (!source) {
    return null;
  }
  const start = FRAMES[`${source.slug}/${source.frames[0]}`];
  const finish = FRAMES[`${source.slug}/${source.frames[1]}`];
  return start && finish ? { start, finish, illustrationName: source.name } : null;
}

export function guidedExerciseIds(): string[] {
  return Object.keys(GUIDE_SOURCES);
}
