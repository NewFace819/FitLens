/**
 * Pure helpers to convert Health Connect step counts into estimated running/walking distance and duration.
 */
export const STRIDE_METERS = {
  run: 0.85,
  walk: 0.75,
} as const;

const CADENCE_STEPS_PER_MIN = {
  run: 155,
  walk: 100,
} as const;

export function stepsToDistanceKm(steps: number, type: 'run' | 'walk'): number {
  if (!Number.isFinite(steps) || steps <= 0) return 0;
  const km = (steps * STRIDE_METERS[type]) / 1000;
  return Math.round(km * 100) / 100;
}

export function estimateMinutesFromSteps(steps: number, type: 'run' | 'walk'): number {
  if (!Number.isFinite(steps) || steps <= 0) return 0;
  return Math.max(1, Math.round(steps / CADENCE_STEPS_PER_MIN[type]));
}
