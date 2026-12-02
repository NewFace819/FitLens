import {
  ACTIVITY_KIND_COLORS,
  ACTIVITY_KIND_LABELS,
  estimateActivityKcal,
  estimateWorkoutKcal,
  type ActivityKind,
  type MonthlyRecapData,
} from './monthly-recap-model';
import type { RecapMoment } from './yearly-moments';
import { HIGHLIGHTS } from './yearly-highlight-motion';
import { openingStoryFrame } from './yearly-story-motion';
import { MEMORY_STORIES } from './yearly-moments-motion';
import { ramp } from './yearly-intro-motion';

export const YEARLY_TIME_CUE = { start: 627, hold: 808, end: 822 } as const;
export const TIME_OFFSET = MEMORY_STORIES.exit - YEARLY_TIME_CUE.start;
export const TIME_INSERT_FRAME = HIGHLIGHTS.start - 1;
export const TIME_INSERT_LENGTH = YEARLY_TIME_CUE.end + TIME_OFFSET - TIME_INSERT_FRAME;

export const YEARLY_ACTIVITY_CUES = {
  energy: { start: 793, hold: 842, end: 856 },
  places: { start: 856, hold: 946, end: 960 },
} as const;

type ActivityCue = typeof YEARLY_ACTIVITY_CUES[keyof typeof YEARLY_ACTIVITY_CUES];

export function yearlyActivityTiming(hasTime: boolean, cues: readonly ActivityCue[]) {
  const first = cues[0];
  const last = cues[cues.length - 1];
  const timeEnd = TIME_INSERT_FRAME + (hasTime ? TIME_INSERT_LENGTH : 0);
  if (!first || !last) return { offset: 0, insertedFrames: timeEnd - TIME_INSERT_FRAME };
  // Let the new graphic cross the edge while the last piece of Time active is still leaving.
  const offset = timeEnd - (hasTime ? 2 : 0) - first.start;
  return { offset, insertedFrames: Math.max(timeEnd, offset + last.end) - TIME_INSERT_FRAME };
}

export function yearlyOriginalFrame(frame: number, insertedFrames: number) {
  'worklet';
  return openingStoryFrame(frame - Math.min(Math.max(0, frame - TIME_INSERT_FRAME), insertedFrames));
}

export function yearlyExitProgress(frame: number, start: number, end: number) {
  'worklet';
  return ramp(frame, start, end) ** 3;
}

export function collectYearlyEnergy(recaps: MonthlyRecapData[]) {
  const byKind = new Map<ActivityKind, number>();
  let total = 0;
  for (const recap of recaps) {
    total += recap.energyBreakdown?.totalKcal ?? 0;
    for (const item of recap.energyBreakdown?.items ?? []) {
      byKind.set(item.kind, (byKind.get(item.kind) ?? 0) + item.kcal);
    }
  }
  return { total, byKind };
}

function sampleEnergy(moments: RecapMoment[]) {
  const byKind = new Map<ActivityKind, number>();
  let total = 0;
  for (const { kind, duration: durationSec } of moments) {
    const kcal = kind === 'gym'
      ? estimateWorkoutKcal({ durationSec, sets: [] })
      : estimateActivityKcal({ durationSec, type: kind, effort: null, elevationM: null });
    byKind.set(kind, (byKind.get(kind) ?? 0) + kcal);
    total += kcal;
  }
  return { total, byKind };
}

export function summarizeYearlyActivity(
  moments: RecapMoment[],
  sample: boolean,
  loggedEnergy?: ReturnType<typeof collectYearlyEnergy>,
) {
  const months = Array<number>(12).fill(0);
  const timeByKind = new Map<ActivityKind, number>();
  for (const moment of moments) {
    const month = Number(moment.date.slice(5, 7)) - 1;
    if (month >= 0 && month < 12 && Number.isFinite(moment.duration) && moment.duration > 0) {
      months[month] += moment.duration;
      timeByKind.set(moment.kind, (timeByKind.get(moment.kind) ?? 0) + moment.duration);
    }
  }
  const quarters = [0, 3, 6, 9].map(start => months.slice(start, start + 3).reduce((a, b) => a + b, 0));
  const duration = quarters.reduce((a, b) => a + b, 0);
  const peak = months.indexOf(Math.max(...months));
  const peakPhoto = moments.reduce<RecapMoment | undefined>((best, moment) => {
    if (!moment.photo || Number(moment.date.slice(5, 7)) !== peak + 1) return best;
    return !best || moment.duration > best.duration ? moment : best;
  }, undefined);
  const trip = moments.reduce<RecapMoment | undefined>((best, moment) => {
    if (moment.kind !== 'walk' && moment.kind !== 'run' && moment.kind !== 'cycle') return best;
    if (!moment.photo && !(moment.distanceKm && moment.distanceKm > 0) && !(moment.elevationM && moment.elevationM > 0)) return best;
    const distance = moment.distanceKm ?? 0;
    const bestDistance = best?.distanceKm ?? 0;
    return !best || distance > bestDistance || (distance === bestDistance && moment.duration > best.duration) ? moment : best;
  }, undefined);
  const ranked = [...timeByKind.entries()]
    .filter(([kind]) => kind !== 'other')
    .sort(([kindA, a], [kindB, b]) => b - a || kindA.localeCompare(kindB));
  const timeItems = ranked.slice(0, 5).map(([kind, seconds]) => ({
    kind, seconds, label: ACTIVITY_KIND_LABELS[kind], color: ACTIVITY_KIND_COLORS[kind],
  }));
  const other = duration - timeItems.reduce((sum, item) => sum + item.seconds, 0);
  if (other > 0) timeItems.push({
    kind: 'other', seconds: other, label: 'Other activities', color: '#B3A9A0',
  });
  const energy = sample ? sampleEnergy(moments) : loggedEnergy;
  const energyItems = [...(energy?.byKind.entries() ?? [])]
    .filter(([, kcal]) => kcal > 0)
    .sort(([, a], [, b]) => b - a)
    .map(([kind, kcal]) => ({ kind, kcal, label: ACTIVITY_KIND_LABELS[kind], color: ACTIVITY_KIND_COLORS[kind] }));
  return {
    months, quarters, duration, peak, peakPhoto, timeItems, trip,
    kcal: energy?.total ?? 0,
    energyItems,
    showEnergy: sample || (energyItems.length > 1 && energyItems[0].kcal >= energyItems[1].kcal * 1.25),
    showPlaces: quarters.filter(seconds => seconds > 0).length >= 2,
  };
}
