/**
 * Sample workout photo moment resolver for Insights Monthly Grid & Yearly Flipbook.
 * Real `photoUri` logged on workouts/activities always takes priority over synthetic demo visuals.
 */
import type { ImageSourcePropType } from 'react-native';
import {
  MONTH_SHORT,
  type ActivityKind,
  type CalendarDay,
  type DaySessionItem,
  type MonthlyRecapData,
} from './monthly-recap-model';

const MOMENT_POOLS: Record<'gym' | 'run' | 'cycle' | 'walk' | 'other', readonly number[]> = {
  gym: [
    require('./assets/moment_morning_gym.jpg') as number,
    require('./assets/moment_gym_studio.jpg') as number,
    require('./assets/moment_core_mobility.jpg') as number,
  ],
  run: [
    require('./assets/moment_sunrise_run.jpg') as number,
    require('./assets/moment_trek_trail.jpg') as number,
  ],
  cycle: [
    require('./assets/moment_mountain_ride.jpg') as number,
    require('./assets/moment_city_ride.jpg') as number,
  ],
  walk: [
    require('./assets/moment_sunset_walk.jpg') as number,
    require('./assets/moment_trek_trail.jpg') as number,
  ],
  other: [
    require('./assets/moment_core_mobility.jpg') as number,
    require('./assets/moment_sunset_walk.jpg') as number,
  ],
};

export type ResolvedDayMoment = {
  photoSource: ImageSourcePropType | null;
  timeLabel: string;
  title: string;
  durationLabel: string;
  kind: ActivityKind;
  color: string;
};

export type FlipbookMomentFrame = {
  id: string;
  dateKey: string;
  dateBadge: string;
  timeLabel: string;
  title: string;
  durationLabel: string;
  kind: ActivityKind;
  color: string;
  photoSource: ImageSourcePropType;
};

function formatTimeBadge(iso?: string, fallbackKind?: ActivityKind | null): string {
  if (iso) {
    const dt = new Date(iso);
    if (Number.isFinite(dt.getTime())) {
      const h24 = dt.getUTCHours();
      const mins = String(dt.getUTCMinutes()).padStart(2, '0');
      const suffix = h24 >= 12 ? 'PM' : 'AM';
      const h12 = h24 % 12 || 12;
      const emoji = h24 < 11 ? '🌅' : h24 < 17 ? '☀️' : '🌙';
      return `${emoji} ${h12}:${mins} ${suffix}`;
    }
  }
  if (fallbackKind === 'walk') return '🌇 6:15 PM';
  if (fallbackKind === 'run') return '🌅 7:15 AM';
  if (fallbackKind === 'cycle') return '☀️ 9:00 AM';
  return '🌅 8:30 AM';
}

function pickSampleAssetForKind(kind: ActivityKind, dayOfMonth: number): number {
  const pool =
    kind === 'run'
      ? MOMENT_POOLS.run
      : kind === 'cycle'
        ? MOMENT_POOLS.cycle
        : kind === 'walk'
          ? MOMENT_POOLS.walk
          : kind === 'gym'
            ? MOMENT_POOLS.gym
            : MOMENT_POOLS.other;
  return pool[Math.abs(dayOfMonth) % pool.length];
}

function getPrimarySession(day: CalendarDay): DaySessionItem | null {
  if (day.items.length === 0) return null;
  return day.items.find((it) => it.type === 'workout') ?? day.items[0];
}

/**
 * Resolves at most 1 visual photo moment for an active calendar day.
 * When `allowSampleFallback` is enabled and no real photoUri exists, roughly half of active
 * days showcase photo squircles while the rest render flat activity-colored squircles.
 */
export function resolveDayMoment(
  day: CalendarDay,
  allowSampleFallback = true,
): ResolvedDayMoment | null {
  if (!day.active || !day.primaryKind || !day.primaryColor) return null;

  const primary = getPrimarySession(day);
  const title = primary?.title ?? 'Workout';
  const durationLabel = primary?.durationLabel ?? '';
  const timeLabel = formatTimeBadge(primary?.at, day.primaryKind);

  if (day.photoUri) {
    return {
      photoSource: { uri: day.photoUri },
      timeLabel,
      title,
      durationLabel,
      kind: day.primaryKind,
      color: day.primaryColor,
    };
  }

  // Deterministic alternating showcase so both photo squircles & flat-color squircles appear
  if (allowSampleFallback && (day.hasActivity || day.day % 3 !== 1)) {
    return {
      photoSource: pickSampleAssetForKind(day.primaryKind, day.day),
      timeLabel,
      title,
      durationLabel,
      kind: day.primaryKind,
      color: day.primaryColor,
    };
  }

  return {
    photoSource: null,
    timeLabel,
    title,
    durationLabel,
    kind: day.primaryKind,
    color: day.primaryColor,
  };
}

const WEEKDAY_SHORT = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'] as const;

function formatUpperDateBadge(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  const wd = WEEKDAY_SHORT[dt.getUTCDay()] ?? 'DAY';
  const mon = (MONTH_SHORT[(m || 1) - 1] ?? 'JAN').toUpperCase();
  return `${wd} ${mon} ${d}`;
}

/**
 * Collects chronological 1-photo-per-day frames across one or more monthly recaps for the
 * Yearly Flipbook player (inspired by Locket Rewind).
 */
export function buildFlipbookMoments(
  recaps: MonthlyRecapData[],
  allowSampleFallback = true,
): FlipbookMomentFrame[] {
  const frames: FlipbookMomentFrame[] = [];
  const sortedRecaps = [...recaps].sort((a, b) => a.monthKey.localeCompare(b.monthKey));

  for (const recap of sortedRecaps) {
    for (const day of recap.calendarDays) {
      const moment = resolveDayMoment(day, allowSampleFallback);
      if (!moment || !moment.photoSource) continue;
      frames.push({
        id: `${day.dateKey}-moment`,
        dateKey: day.dateKey,
        dateBadge: formatUpperDateBadge(day.dateKey),
        timeLabel: moment.timeLabel,
        title: moment.title,
        durationLabel: moment.durationLabel,
        kind: moment.kind,
        color: moment.color,
        photoSource: moment.photoSource,
      });
    }
  }

  return frames;
}
