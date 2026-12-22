/**
 * FitLens Monthly Recap — Domain model & calculations.
 * Pure business logic: date math, aggregations, exercise counts, and calendar resolution.
 * Supports multi-source session integration (Gym Workouts & Logged Activities).
 */
import { isDateKey, toDateKey, type DateKey } from '../../shared/dates';
import { getHistory, type HistoryEntry } from '../history/history';
import { getActivities, type Activity } from '../activity/activity';
import { type ActivityType } from '../../shared/constants';
import { getExercise } from '../workouts/exercises';
import { getWorkout } from '../workouts/schedule';

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export type MonthKey = string; // 'YYYY-MM'

export type ActivityKind = 'gym' | ActivityType;

export const ACTIVITY_KIND_LABELS: Record<ActivityKind, string> = {
  gym: 'Workouts',
  walk: 'Walking',
  run: 'Running',
  cycle: 'Cycling',
  swim: 'Swimming',
  hike: 'Hiking',
  other: 'Other movement',
};

export const ACTIVITY_KIND_COLORS: Record<ActivityKind, string> = {
  gym: '#6FA5FE',
  walk: '#2CD58E',
  run: '#FE6BAA',
  cycle: '#FF8036',
  swim: '#00C0FF',
  hike: '#88A94B',
  other: '#FFC417',
};

/** Contrast-friendly tie-break order (cool/warm alternation matching Gentler G03). */
const DURATION_CONTRAST_ORDER: Record<ActivityKind, number> = {
  gym: 0,
  cycle: 1,
  walk: 2,
  other: 3,
  swim: 4,
  run: 5,
  hike: 6,
};

export type MonthSummary = {
  monthKey: MonthKey;
  year: number;
  month: number;
  monthName: string;
  workoutCount: number;
  activityCount?: number;
  durationSec: number;
  activeDays: number;
};

/** Stopped for pain before the first set: kept in History, but not a workout there or in Rhythm, so not here either. */
const isWorkout = (e: HistoryEntry) => e.sets.length > 0 || !e.stoppedByPain;

export type RecapCarouselMonth = Pick<MonthSummary, 'monthKey' | 'monthName' | 'year'> & {
  hasData: boolean;
  sample?: boolean;
  /** The current month: its recap counts up to today. */
  soFar?: boolean;
};

/** Seven months, newest first, from the current one ("so far") back. */
export function getRecapCarouselMonths(
  currentMonthKey: MonthKey,
  completedMonths: readonly MonthSummary[],
  fixtureMonth?: MonthSummary | null,
  currentHasData = false,
): RecapCarouselMonth[] {
  const anchor = fixtureMonth?.monthKey ?? currentMonthKey;
  const year = Number(anchor.slice(0, 4));
  const monthIndex = Number(anchor.slice(5, 7)) - 1;
  const available = new Set(completedMonths.map((month) => month.monthKey));
  if (fixtureMonth) available.add(fixtureMonth.monthKey);
  else if (currentHasData) available.add(currentMonthKey);

  return Array.from({ length: 7 }, (_, offset) => {
    const date = new Date(Date.UTC(year, monthIndex - offset, 1));
    const monthKey = date.toISOString().slice(0, 7);
    return {
      monthKey,
      monthName: MONTH_NAMES[date.getUTCMonth()],
      year: date.getUTCFullYear(),
      hasData: available.has(monthKey),
      ...(!fixtureMonth && monthKey === currentMonthKey ? { soFar: true } : {}),
    };
  });
}

export type DayWorkout = {
  id: string; // historyId
  workoutId: string;
  title: string;
  durationSec: number;
  durationLabel: string;
  stoppedByPain: boolean;
};

export type DaySessionItem =
  | {
    type: 'workout';
    id: string; // historyId
    workoutId: string;
    title: string;
    durationSec: number;
    durationLabel: string;
    stoppedByPain: boolean;
    setsCount: number;
    at?: string;
    photoUri?: string;
  }
  | {
    type: 'activity';
    id: string;
    activityType: ActivityType;
    title: string;
    durationSec: number;
    durationLabel: string;
    distanceKm: number | null;
    distanceLabel: string | null;
    elevationM: number | null;
    elevationLabel: string | null;
    effort: number | 'easy' | 'steady' | 'hard' | null;
    note: string;
    at?: string;
    photoUri?: string;
  };

export type CalendarDay = {
  day: number; // 1..N
  dateKey: DateKey;
  active: boolean;
  hasWorkout: boolean;
  hasActivity: boolean;
  primaryKind: ActivityKind | null;
  primaryColor: string | null;
  photoUri: string | null; // At most 1 representative photo per day
  workouts: DayWorkout[]; // for backward-compatibility with existing tests
  items: DaySessionItem[];
};

export type ExerciseStat = {
  id: string;
  name: string;
  count: number;
};

export type ExerciseHighlights =
  | { mode: 'bars'; items: ExerciseStat[]; maxCount: number }
  | { mode: 'single'; item: ExerciseStat }
  | { mode: 'none' };

export type ActivityMixItem = {
  kind: ActivityKind;
  label: string;
  color: string;
  count: number;
  durationSec: number;
  durationLabel: string;
  distanceKm: number;
  elevationM: number;
  percentage: number;
};

export type SessionDot = {
  id: string;
  kind: ActivityKind;
  color: string;
  dateKey: string;
  label: string;
};

export type DistanceMixItem = {
  kind: ActivityKind;
  label: string;
  color: string;
  distanceKm: number;
  percentage: number;
};

export type ElevationMixItem = {
  kind: ActivityKind;
  label: string;
  color: string;
  elevationM: number;
  percentage: number;
};

export type DurationComparison = {
  label: string;
  durationSec: number;
  deltaSec: number;
  direction: 'up' | 'down' | 'same';
};

export type ProgressionNode = {
  historyId: string;
  dateKey: DateKey;
  day: number;
  dateLabel: string;
  maxKg: number | null;
  reps: number;
  setsCount: number;
  score: number;
  valueLabel: string;
  xRatio: number;
  yRatio: number;
};

export type ExerciseProgression = {
  exerciseId: string;
  exerciseName: string;
  deltaKg: number | null;
  deltaLabel: string;
  isPositive: boolean;
  points: ProgressionNode[];
};

export type MonthlyVolumeBar = {
  monthKey: MonthKey;
  shortLabel: string;
  letter: string;
  volumeKg: number;
  isCurrent: boolean;
};

export type VolumeComparison = {
  label: string;
  volumeKg: number;
  deltaKg: number;
  direction: 'up' | 'down' | 'same';
};

export type StrengthBreakdown = {
  totalVolumeKg: number;
  totalSets: number;
  totalReps: number;
  volumeLabel: string;
  setsRepsLabel: string;
  previousComparison: VolumeComparison | null;
  progression: ExerciseProgression | null;
  monthlyBars: MonthlyVolumeBar[];
};

export type FoodKey =
  | 'pizza'
  | 'burger'
  | 'donut'
  | 'croissant'
  | 'avocado'
  | 'banana'
  | 'apple'
  | 'egg'
  | 'noodles'
  | 'sushi'
  | 'fries'
  | 'taco'
  | 'ice_cream'
  | 'chocolate'
  | 'boba'
  | 'pancakes';

export type FoodEquivalentOption = {
  key: FoodKey;
  singular: string;
  plural: string;
  kcalPerUnit: number;
  count: number;
  exactCount: number;
  label: string;
};

export type EnergyMixItem = {
  kind: ActivityKind;
  label: string;
  color: string;
  kcal: number;
  percentage: number;
};

export type EnergyComparison = {
  label: string;
  kcal: number;
  deltaKcal: number;
  direction: 'up' | 'down' | 'same';
};

export type EnergyBreakdown = {
  totalKcal: number;
  label: string;
  previousComparison: EnergyComparison | null;
  items: EnergyMixItem[];
  foodItems: FoodKey[];
  primaryFood: FoodEquivalentOption;
  foodOptions: FoodEquivalentOption[];
};

export type DistanceComparison = {
  label: string;
  km: number;
  deltaKm: number;
  direction: 'up' | 'down' | 'same';
};

export type ElevationComparison = {
  label: string;
  elevationM: number;
  deltaM: number;
  direction: 'up' | 'down' | 'same';
};

export type DistanceBreakdown = {
  totalKm: number;
  label: string;
  items: DistanceMixItem[];
  previousComparison?: DistanceComparison | null;
};

export type ElevationBreakdown = {
  totalM: number;
  label: string;
  items: ElevationMixItem[];
  previousComparison?: ElevationComparison | null;
};

export type MonthlyRecapData = {
  monthKey: MonthKey;
  year: number;
  month: number;
  monthName: string;
  workoutCount: number;
  activityCount: number;
  totalSessions: number;
  durationSec: number;
  activeDays: number;
  timeTrained: { hours: number; minutes: number; label: string };
  daysInMonth: number;
  firstWeekdayIndex: number; // 0 = Monday, ..., 6 = Sunday
  calendarWeeks: (CalendarDay | null)[][];
  calendarDays: CalendarDay[];
  mostLoggedExercises: ExerciseHighlights;
  // Enhanced for reference-07:
  activityMix: {
    items: ActivityMixItem[];
    dots: SessionDot[];
    leadingLabel: string;
    subCountLabel: string;
  };
  durationBreakdown: {
    totalHours: number;
    totalMinutes: number;
    label: string;
    items: ActivityMixItem[];
    previousComparison: DurationComparison | null;
  };
  distanceBreakdown: DistanceBreakdown | null;
  elevationBreakdown: ElevationBreakdown | null;
  energyBreakdown?: EnergyBreakdown | null;
  strengthBreakdown?: StrengthBreakdown | null;
};

/** Calculate number of days in a given year and month (handles leap February). */
export function getDaysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** 0 = Monday ... 6 = Sunday (FitLens convention). */
export function getFirstWeekdayIndex(year: number, month: number): number {
  const d = new Date(Date.UTC(year, month - 1, 1));
  return (d.getUTCDay() + 6) % 7;
}

/** Format seconds into hours and minutes text (e.g. "8 h 24 min", "45 min", "0 min"). */
export function formatTimeTrained(totalSeconds: number): {
  hours: number;
  minutes: number;
  label: string;
} {
  const safeSeconds = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  const totalMinutes = Math.floor(safeSeconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours > 0 && minutes > 0) {
    return { hours, minutes, label: `${hours} h ${minutes} min` };
  }
  if (hours > 0) {
    return { hours, minutes, label: `${hours} h` };
  }
  return { hours, minutes, label: `${minutes} min` };
}

/** Format duration in compact Gentler style (e.g. "22h 29m" or "45m"). */
export function formatCompactDuration(totalSeconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  const totalMinutes = Math.floor(safeSeconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours > 0 && minutes > 0) {
    return `${hours}h ${minutes}m`;
  }
  if (hours > 0) {
    return `${hours}h`;
  }
  return `${minutes}m`;
}

/** Format duration for a workout item row (e.g. "45 min" or "1 h 10 min" or "< 1 min"). */
export function formatWorkoutDuration(seconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const mins = Math.floor(safeSeconds / 60);
  if (mins === 0) {
    return safeSeconds > 0 ? '< 1 min' : '0 min';
  }
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  if (hours > 0) {
    return remMins > 0 ? `${hours} h ${remMins} min` : `${hours} h`;
  }
  return `${mins} min`;
}

/** Format distance in km (e.g. "24.5 km" or "12 km"). */
export function formatDistance(km: number | null): string | null {
  if (km === null || !Number.isFinite(km) || km <= 0) return null;
  return km >= 10 ? `${Math.round(km)} km` : `${km.toFixed(1)} km`;
}

/** Format elevation in meters (e.g. "1,210 m" or "45 m"). */
export function formatElevation(m: number | null): string | null {
  if (m === null || !Number.isFinite(m) || m <= 0) return null;
  return `${Math.round(m).toLocaleString('en-US')} m`;
}

/**
 * Filter valid history entries up to today.
 * Discards future dates beyond `currentDayKey`.
 */
export function getValidHistory(
  entries: readonly HistoryEntry[] = getHistory(),
  now: Date = new Date(),
): HistoryEntry[] {
  const todayKey = toDateKey(now);
  return entries.filter(
    (e) => isDateKey(e.date) && e.date <= todayKey && isWorkout(e),
  );
}

/**
 * Summary for current local month-to-date.
 */
export function getThisMonthSummary(
  entries: readonly HistoryEntry[] = getHistory(),
  activitiesOrNow?: readonly Activity[] | Date,
  maybeNow?: Date,
): {
  monthKey: MonthKey;
  monthName: string;
  year: number;
  workoutCount: number;
  activityCount: number;
  durationSec: number;
  durationLabel: string;
} {
  let activities: readonly Activity[];
  let now: Date;
  if (activitiesOrNow instanceof Date) {
    now = activitiesOrNow;
    activities = getActivities();
  } else {
    activities = Array.isArray(activitiesOrNow) ? activitiesOrNow : getActivities();
    now = maybeNow instanceof Date ? maybeNow : new Date();
  }
  const todayKey = toDateKey(now);
  const currentMonthKey = todayKey.slice(0, 7);
  const year = Number(currentMonthKey.slice(0, 4));
  const month = Number(currentMonthKey.slice(5, 7));
  const monthName = MONTH_NAMES[month - 1] ?? '';

  const monthEntries = entries.filter(
    (e) => isDateKey(e.date) && e.date.startsWith(currentMonthKey) && e.date <= todayKey && isWorkout(e),
  );

  const monthActivities = activities.filter(
    (a) => isDateKey(a.date) && a.date.startsWith(currentMonthKey) && a.date <= todayKey,
  );

  const durationSec =
    monthEntries.reduce(
      (sum, e) => sum + (Number.isSafeInteger(e.durationSec) && e.durationSec > 0 ? e.durationSec : 0),
      0,
    ) +
    monthActivities.reduce(
      (sum, a) => sum + (Number.isSafeInteger(a.durationSec) && a.durationSec > 0 ? a.durationSec : 0),
      0,
    );

  return {
    monthKey: currentMonthKey,
    monthName,
    year,
    workoutCount: monthEntries.length,
    activityCount: monthActivities.length,
    durationSec,
    durationLabel: formatTimeTrained(durationSec).label,
  };
}

/**
 * Find all completed months strictly prior to current local month that have >= 1 workout or activity.
 * Sorted newest first.
 */
export function getCompletedMonths(
  entries: readonly HistoryEntry[] = getHistory(),
  activitiesOrNow?: readonly Activity[] | Date,
  maybeNow?: Date,
): MonthSummary[] {
  let activities: readonly Activity[];
  let now: Date;
  if (activitiesOrNow instanceof Date) {
    now = activitiesOrNow;
    activities = getActivities();
  } else {
    activities = Array.isArray(activitiesOrNow) ? activitiesOrNow : getActivities();
    now = maybeNow instanceof Date ? maybeNow : new Date();
  }

  const todayKey = toDateKey(now);
  const currentMonthKey = todayKey.slice(0, 7);

  const validEntries = getValidHistory(entries, now);
  const validActivities = activities.filter(
    (a) => isDateKey(a.date) && a.date <= todayKey,
  );

  const monthWorkouts = new Map<MonthKey, HistoryEntry[]>();
  for (const entry of validEntries) {
    const mKey = entry.date.slice(0, 7);
    if (mKey < currentMonthKey) {
      const list = monthWorkouts.get(mKey) ?? [];
      list.push(entry);
      monthWorkouts.set(mKey, list);
    }
  }

  const monthActivitiesMap = new Map<MonthKey, Activity[]>();
  for (const act of validActivities) {
    const mKey = act.date.slice(0, 7);
    if (mKey < currentMonthKey) {
      const list = monthActivitiesMap.get(mKey) ?? [];
      list.push(act);
      monthActivitiesMap.set(mKey, list);
    }
  }

  const allMonthKeys = new Set([...monthWorkouts.keys(), ...monthActivitiesMap.keys()]);
  const summaries: MonthSummary[] = [];

  for (const mKey of allMonthKeys) {
    const year = Number(mKey.slice(0, 4));
    const month = Number(mKey.slice(5, 7));
    const monthName = MONTH_NAMES[month - 1] ?? '';
    const wList = monthWorkouts.get(mKey) ?? [];
    const aList = monthActivitiesMap.get(mKey) ?? [];

    const workoutCount = wList.length;
    const activityCount = aList.length;
    const durationSec =
      wList.reduce((sum, e) => sum + (e.durationSec > 0 ? e.durationSec : 0), 0) +
      aList.reduce((sum, a) => sum + (a.durationSec > 0 ? a.durationSec : 0), 0);

    const activeDates = new Set([
      ...wList.map((e) => e.date),
      ...aList.map((a) => a.date),
    ]);

    summaries.push({
      monthKey: mKey,
      year,
      month,
      monthName,
      workoutCount,
      activityCount,
      durationSec,
      activeDays: activeDates.size,
    });
  }

  // Sort newest first
  return summaries.sort((a, b) => b.monthKey.localeCompare(a.monthKey));
}

/**
 * Resolve most logged exercises:
 * - Counts an exercise at most once per workout.
 * - Resolves name via catalog `getExercise()`.
 * - Tie-breaker: deterministic (count desc, then name asc, then id asc).
 * - >= 3 exercises with >= 2 workouts -> top 3 horizontal bars.
 * - Otherwise if >= 1 exercise -> single text row.
 * - Otherwise -> none.
 */
export function resolveMostLoggedExercises(
  entries: readonly HistoryEntry[],
): ExerciseHighlights {
  const stats = rankLoggedExercises(entries);
  if (stats.length === 0) return { mode: 'none' };
  const multipleCountItems = stats.filter(s => s.count >= 2);
  if (multipleCountItems.length >= 3) {
    const items = multipleCountItems.slice(0, 3);
    return { mode: 'bars', items, maxCount: items[0].count };
  }
  return { mode: 'single', item: stats[0] };
}

export function rankLoggedExercises(entries: readonly HistoryEntry[]): ExerciseStat[] {
  const countMap = new Map<string, number>();

  for (const entry of entries) {
    const seenInWorkout = new Set<string>();
    for (const set of entry.sets) {
      if (set.exerciseId && !seenInWorkout.has(set.exerciseId)) {
        seenInWorkout.add(set.exerciseId);
        countMap.set(set.exerciseId, (countMap.get(set.exerciseId) ?? 0) + 1);
      }
    }
  }

  const stats: ExerciseStat[] = [];
  for (const [id, count] of countMap.entries()) {
    if (count > 0) {
      const resolved = getExercise(id);
      const name = resolved?.name ?? id;
      stats.push({ id, name, count });
    }
  }

  // Deterministic sort: count desc -> name asc -> id asc
  stats.sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    const nameCmp = a.name.localeCompare(b.name);
    if (nameCmp !== 0) return nameCmp;
    return a.id.localeCompare(b.id);
  });

  return stats;
}

function formatKgClean(kg: number): string {
  const rounded = Math.round(kg * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export type RawProgressionSample = {
  historyId: string;
  dateKey: DateKey;
  day: number;
  maxKg: number | null;
  reps: number;
  setsCount: number;
  score: number;
};

/**
 * Downsamples to 3-5 representative chronological points and computes visually balanced
 * normalized coordinates `(xRatio, yRatio)` in `[0..1]`:
 * - X reflects calendar day order while clamping consecutive gaps inside `[minGap, maxGap]`
 * - Y normalizes relative progression cleanly into `[0.22..0.86]` for clear readability
 */
export function layoutProgressionNodes(
  samples: readonly RawProgressionSample[],
  monthShortName: string,
  daysInMonth: number,
): ProgressionNode[] {
  if (samples.length === 0) return [];

  let picked: RawProgressionSample[];
  if (samples.length <= 5) {
    picked = [...samples];
  } else {
    const idxs = new Set<number>([0, samples.length - 1]);
    for (let k = 1; k <= 3; k++) {
      idxs.add(Math.round((k * (samples.length - 1)) / 4));
    }
    picked = Array.from(idxs)
      .sort((a, b) => a - b)
      .map((i) => samples[i]);
  }

  const n = picked.length;
  const xRatios = new Array<number>(n).fill(0.5);

  if (n >= 2) {
    const leftPad = 0.07;
    const usableW = 0.86;
    const avgGap = usableW / (n - 1);
    const minGap = avgGap * 0.65;
    const maxGap = avgGap * 1.45;

    const spanDays = Math.max(1, daysInMonth - 1);
    const rawGaps: number[] = [];
    for (let i = 1; i < n; i++) {
      rawGaps.push(Math.max(0.5 / spanDays, (picked[i].day - picked[i - 1].day) / spanDays));
    }

    const rawSum = rawGaps.reduce((a, b) => a + b, 0) || 1;
    const gaps = rawGaps.map((g) => (g / rawSum) * usableW);

    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < gaps.length; i++) {
        gaps[i] = Math.max(minGap, Math.min(maxGap, gaps[i]));
      }
      const gSum = gaps.reduce((a, b) => a + b, 0) || 1;
      for (let i = 0; i < gaps.length; i++) {
        gaps[i] = (gaps[i] / gSum) * usableW;
      }
    }

    xRatios[0] = leftPad;
    for (let i = 1; i < n; i++) {
      xRatios[i] = xRatios[i - 1] + gaps[i - 1];
    }
  }

  const scores = picked.map((s) => s.score);
  const minScore = Math.min(...scores);
  const maxScore = Math.max(...scores);
  const scoreRange = maxScore - minScore;

  return picked.map((s, idx) => {
    const yRatio =
      scoreRange < 0.001
        ? 0.55
        : 0.22 + ((s.score - minScore) / scoreRange) * 0.64;

    return {
      historyId: s.historyId,
      dateKey: s.dateKey,
      day: s.day,
      dateLabel: `${monthShortName} ${s.day}`,
      maxKg: s.maxKg,
      reps: s.reps,
      setsCount: s.setsCount,
      score: s.score,
      valueLabel: s.maxKg !== null && s.maxKg > 0 ? `${formatKgClean(s.maxKg)} kg` : `${s.reps} reps`,
      xRatio: xRatios[idx],
      yRatio,
    };
  });
}

function computeStrengthBreakdown(
  monthKey: MonthKey,
  monthEntries: readonly HistoryEntry[],
  allValidEntries: readonly HistoryEntry[],
  monthShortName: string,
  daysInMonth: number,
  compareKey: MonthKey | null,
): StrengthBreakdown | null {
  if (monthEntries.length === 0) return null;

  const calcTotals = (list: readonly HistoryEntry[]) => {
    let volumeKg = 0;
    let sets = 0;
    let reps = 0;
    for (const entry of list) {
      if (!Array.isArray(entry.sets)) continue;
      for (const s of entry.sets) {
        sets += 1;
        const r = typeof s.reps === 'number' && Number.isFinite(s.reps) && s.reps > 0 ? s.reps : 0;
        reps += r;
        if (typeof s.kg === 'number' && Number.isFinite(s.kg) && s.kg > 0 && r > 0) {
          volumeKg += s.kg * r;
        }
      }
    }
    return { volumeKg: Math.round(volumeKg), sets, reps };
  };

  const totals = calcTotals(monthEntries);
  if (totals.sets === 0) return null;

  let previousComparison: VolumeComparison | null = null;
  if (compareKey) {
    const prevEntries = allValidEntries.filter((e) => e.date.startsWith(compareKey));
    const prevTotals = calcTotals(prevEntries);
    if (prevTotals.volumeKg > 0) {
      const cYear = Number(compareKey.slice(0, 4));
      const cMonth = Number(compareKey.slice(5, 7));
      const cMonthName = MONTH_NAMES[cMonth - 1] ?? '';
      const deltaKg = totals.volumeKg - prevTotals.volumeKg;
      previousComparison = {
        label: `${cMonthName} ${cYear}: ${prevTotals.volumeKg.toLocaleString('en-US')} kg`,
        volumeKg: prevTotals.volumeKg,
        deltaKg,
        direction: deltaKg < 0 ? 'down' : deltaKg > 0 ? 'up' : 'same',
      };
    }
  }

  // Monthly volume mini-bars (Hevy secondary strip: up to 5 recent months near monthKey)
  const monthVolMap = new Map<MonthKey, number>();
  const targetYear = Number(monthKey.slice(0, 4));
  const targetMonth = Number(monthKey.slice(5, 7));
  const targetAbsMonths = targetYear * 12 + targetMonth;

  for (const e of allValidEntries) {
    const k = e.date.slice(0, 7);
    if (k > monthKey) continue;
    const kAbs = Number(k.slice(0, 4)) * 12 + Number(k.slice(5, 7));
    if (targetAbsMonths - kAbs > 5) continue;
    let entryVol = 0;
    for (const s of e.sets || []) {
      const r = typeof s.reps === 'number' && Number.isFinite(s.reps) && s.reps > 0 ? s.reps : 0;
      if (typeof s.kg === 'number' && Number.isFinite(s.kg) && s.kg > 0 && r > 0) {
        entryVol += s.kg * r;
      }
    }
    if (entryVol > 0) {
      monthVolMap.set(k, (monthVolMap.get(k) ?? 0) + entryVol);
    }
  }
  const barKeys = Array.from(monthVolMap.keys()).sort((a, b) => a.localeCompare(b)).slice(-5);
  const monthlyBars: MonthlyVolumeBar[] = barKeys.map((k) => {
    const mIdx = Number(k.slice(5, 7)) - 1;
    const shortLabel = MONTH_SHORT[mIdx] ?? '';
    return {
      monthKey: k,
      shortLabel,
      letter: shortLabel.slice(0, 1),
      volumeKg: Math.round(monthVolMap.get(k) ?? 0),
      isCurrent: k === monthKey,
    };
  });

  // Pick 1 exercise with the clearest multi-session progression inside this month
  type PerDayMap = Map<DateKey, RawProgressionSample>;
  const byExercise = new Map<string, PerDayMap>();

  const sortedEntries = [...monthEntries].sort((a, b) => a.date.localeCompare(b.date));
  for (const entry of sortedEntries) {
    if (!Array.isArray(entry.sets) || entry.sets.length === 0) continue;
    const dayNum = Number(entry.date.slice(8, 10));
    const perExInEntry = new Map<string, { maxKg: number | null; bestReps: number; setsCount: number; bestScore: number }>();

    for (const s of entry.sets) {
      if (!s.exerciseId) continue;
      const cur = perExInEntry.get(s.exerciseId) ?? {
        maxKg: null,
        bestReps: 0,
        setsCount: 0,
        bestScore: 0,
      };
      cur.setsCount += 1;
      const repsVal = typeof s.reps === 'number' && Number.isFinite(s.reps) && s.reps > 0 ? s.reps : 0;
      const kgVal = typeof s.kg === 'number' && Number.isFinite(s.kg) && s.kg > 0 ? s.kg : null;
      const est = (kgVal !== null ? kgVal * (1 + repsVal / 30) : repsVal) + cur.setsCount * 0.35;

      if (kgVal !== null && (cur.maxKg === null || kgVal > cur.maxKg)) {
        cur.maxKg = kgVal;
      }
      if (repsVal > cur.bestReps) cur.bestReps = repsVal;
      if (est > cur.bestScore) cur.bestScore = est;
      perExInEntry.set(s.exerciseId, cur);
    }

    for (const [exId, info] of perExInEntry.entries()) {
      let dayMap = byExercise.get(exId);
      if (!dayMap) {
        dayMap = new Map();
        byExercise.set(exId, dayMap);
      }
      const existing = dayMap.get(entry.date);
      if (!existing || info.bestScore > existing.score) {
        dayMap.set(entry.date, {
          historyId: entry.id,
          dateKey: entry.date,
          day: dayNum,
          maxKg: info.maxKg,
          reps: info.bestReps,
          setsCount: info.setsCount,
          score: info.bestScore,
        });
      }
    }
  }

  let bestExId: string | null = null;
  let bestSamples: RawProgressionSample[] = [];
  let bestRank = -Infinity;

  for (const [exId, dayMap] of byExercise.entries()) {
    const samples = Array.from(dayMap.values()).sort((a, b) => a.dateKey.localeCompare(b.dateKey));
    if (samples.length < 2) continue;

    const first = samples[0];
    const last = samples[samples.length - 1];
    const relGain = (last.score - first.score) / Math.max(1, first.score);
    // Prefer exercises that clearly gained and have >= 3 data points
    const sessionBonus = Math.min(samples.length, 5) * 0.04;
    const positiveBoost = last.score > first.score ? 10 : 0;
    const rank = positiveBoost + relGain * 10 + sessionBonus;

    if (rank > bestRank) {
      bestRank = rank;
      bestExId = exId;
      bestSamples = samples;
    }
  }

  let progression: ExerciseProgression | null = null;
  if (bestExId && bestSamples.length >= 2) {
    const exObj = getExercise(bestExId);
    const exerciseName = exObj?.name ?? bestExId;
    const points = layoutProgressionNodes(bestSamples, monthShortName, daysInMonth);
    const firstPt = points[0];
    const lastPt = points[points.length - 1];
    const deltaKgRaw =
      firstPt.maxKg !== null && lastPt.maxKg !== null ? lastPt.maxKg - firstPt.maxKg : null;
    const isPositive =
      deltaKgRaw !== null ? deltaKgRaw > 0 : lastPt.score > firstPt.score;

    let deltaLabel = `${points.length} sessions`;
    if (deltaKgRaw !== null && Math.abs(deltaKgRaw) >= 0.1) {
      const sign = deltaKgRaw > 0 ? '+' : '';
      deltaLabel = `${sign}${formatKgClean(deltaKgRaw)} kg`;
    } else if (lastPt.reps > firstPt.reps) {
      deltaLabel = `+${lastPt.reps - firstPt.reps} reps`;
    } else {
      deltaLabel = 'Steady';
    }

    progression = {
      exerciseId: bestExId,
      exerciseName,
      deltaKg: deltaKgRaw,
      deltaLabel,
      isPositive,
      points,
    };
  }

  return {
    totalVolumeKg: totals.volumeKg,
    totalSets: totals.sets,
    totalReps: totals.reps,
    volumeLabel: `${totals.volumeKg.toLocaleString('en-US')} kg`,
    setsRepsLabel: `${totals.sets} set${totals.sets !== 1 ? 's' : ''} · ${totals.reps.toLocaleString('en-US')} reps`,
    previousComparison,
    progression,
    monthlyBars,
  };
}

const FOOD_EQUIVALENT_CATALOG: ReadonlyArray<{
  key: FoodKey;
  singular: string;
  plural: string;
  kcalPerUnit: number;
}> = [
    { key: 'pizza', singular: 'pizza slice', plural: 'pizza slices', kcalPerUnit: 285 },
    { key: 'burger', singular: 'burger', plural: 'burgers', kcalPerUnit: 520 },
    { key: 'noodles', singular: 'ramen bowl', plural: 'ramen bowls', kcalPerUnit: 480 },
    { key: 'boba', singular: 'boba tea', plural: 'boba teas', kcalPerUnit: 340 },
    { key: 'donut', singular: 'donut', plural: 'donuts', kcalPerUnit: 260 },
    { key: 'croissant', singular: 'croissant', plural: 'croissants', kcalPerUnit: 230 },
    { key: 'pancakes', singular: 'pancake stack', plural: 'pancake stacks', kcalPerUnit: 420 },
    { key: 'fries', singular: 'fries pack', plural: 'fries packs', kcalPerUnit: 310 },
    { key: 'chocolate', singular: 'chocolate bar', plural: 'chocolate bars', kcalPerUnit: 250 },
    { key: 'avocado', singular: 'avocado', plural: 'avocados', kcalPerUnit: 240 },
    { key: 'ice_cream', singular: 'ice cream cone', plural: 'ice cream cones', kcalPerUnit: 220 },
    { key: 'taco', singular: 'taco', plural: 'tacos', kcalPerUnit: 210 },
    { key: 'sushi', singular: 'salmon nigiri', plural: 'salmon nigiri', kcalPerUnit: 130 },
    { key: 'banana', singular: 'banana', plural: 'bananas', kcalPerUnit: 105 },
    { key: 'apple', singular: 'apple', plural: 'apples', kcalPerUnit: 95 },
    { key: 'egg', singular: 'boiled egg', plural: 'boiled eggs', kcalPerUnit: 78 },
  ];

export function estimateWorkoutKcal(entry: Pick<HistoryEntry, 'durationSec' | 'sets'>): number {
  const explicit = (entry as { caloriesKcal?: unknown }).caloriesKcal;
  if (typeof explicit === 'number' && Number.isFinite(explicit) && explicit > 0) {
    return Math.round(explicit);
  }
  const mins = Number.isSafeInteger(entry.durationSec) && entry.durationSec > 0 ? entry.durationSec / 60 : 0;
  const setsCount = Array.isArray(entry.sets) ? entry.sets.length : 0;
  if (mins <= 0 && setsCount <= 0) return 0;
  return Math.max(20, Math.round(mins * 6.4 + Math.min(setsCount, 36) * 2.2));
}

export function estimateActivityKcal(activity: Pick<Activity, 'durationSec' | 'type' | 'effort' | 'elevationM'>): number {
  const active = (activity as { activeKcal?: unknown }).activeKcal;
  if (typeof active === 'number' && Number.isFinite(active) && active >= 0) return Math.round(active);
  const explicit = (activity as { caloriesKcal?: unknown }).caloriesKcal;
  if (typeof explicit === 'number' && Number.isFinite(explicit) && explicit > 0) {
    return Math.round(explicit);
  }
  const mins = Number.isSafeInteger(activity.durationSec) && activity.durationSec > 0 ? activity.durationSec / 60 : 0;
  if (mins <= 0) return 0;

  let basePerMin = 5.6;
  if (activity.type === 'run') basePerMin = 11.0;
  else if (activity.type === 'cycle') basePerMin = 8.4;
  else if (activity.type === 'swim') basePerMin = 9.4;
  else if (activity.type === 'walk') basePerMin = 4.4;

  const effortFactor =
    activity.effort === 'hard' ? 1.15 : activity.effort === 'easy' ? 0.88 : 1.0;
  const elevBonus =
    typeof activity.elevationM === 'number' && Number.isFinite(activity.elevationM) && activity.elevationM > 0
      ? activity.elevationM * 0.14
      : 0;

  return Math.max(15, Math.round(mins * basePerMin * effortFactor + elevBonus));
}

function buildFoodEquivalentOption(
  item: (typeof FOOD_EQUIVALENT_CATALOG)[number],
  totalKcal: number,
): FoodEquivalentOption {
  const exactCount = totalKcal / item.kcalPerUnit;
  const count = Math.max(1, Math.round(exactCount));
  const unitLabel = count === 1 ? item.singular : item.plural;
  return {
    key: item.key,
    singular: item.singular,
    plural: item.plural,
    kcalPerUnit: item.kcalPerUnit,
    count,
    exactCount,
    label: `${count.toLocaleString('en-US')} ${unitLabel}`,
  };
}

const FOOD_MIX_PLAN: ReadonlyArray<{
  key: FoodKey;
  kcal: number;
  weight: number;
  maxCount: number;
}> = [
    // Ordered hearty -> snacks -> light fruits for neat grouped Gentler rows (~20-36 icons)
    { key: 'burger', kcal: 520, weight: 0.28, maxCount: 10 },
    { key: 'fries', kcal: 310, weight: 0.16, maxCount: 8 },
    { key: 'pizza', kcal: 285, weight: 0.15, maxCount: 6 },
    { key: 'noodles', kcal: 480, weight: 0.10, maxCount: 4 },
    { key: 'croissant', kcal: 230, weight: 0.08, maxCount: 4 },
    { key: 'boba', kcal: 340, weight: 0.09, maxCount: 5 },
    { key: 'taco', kcal: 210, weight: 0.05, maxCount: 3 },
    { key: 'avocado', kcal: 240, weight: 0.04, maxCount: 2 },
    { key: 'sushi', kcal: 130, weight: 0.02, maxCount: 3 },
    { key: 'banana', kcal: 105, weight: 0.015, maxCount: 2 },
    { key: 'egg', kcal: 78, weight: 0.015, maxCount: 2 },
  ];

const MAX_DISPLAY_FOOD_ICONS = 36;

export function composeFoodMix(totalKcal: number): FoodKey[] {
  if (!Number.isFinite(totalKcal) || totalKcal <= 0) return [];
  if (totalKcal < 1000) {
    // Small totals: clean greedy fill from mid/light foods
    const lightOrder: ReadonlyArray<{ key: FoodKey; kcal: number }> = [
      { key: 'pizza', kcal: 285 },
      { key: 'croissant', kcal: 230 },
      { key: 'taco', kcal: 210 },
      { key: 'sushi', kcal: 130 },
      { key: 'banana', kcal: 105 },
      { key: 'egg', kcal: 78 },
    ];
    let rem = totalKcal;
    const res: FoodKey[] = [];
    for (const item of lightOrder) {
      while (rem >= item.kcal * 0.75 && res.length < MAX_DISPLAY_FOOD_ICONS) {
        res.push(item.key);
        rem -= item.kcal;
      }
    }
    if (res.length === 0) res.push('banana');
    return res;
  }

  // Scale down target icon budget cleanly when totalKcal is very large so total <= 36
  const scaleFactor = Math.max(1, totalKcal / 11500);
  const counts = new Map<FoodKey, number>();
  let usedKcal = 0;
  let totalIcons = 0;

  for (const slot of FOOD_MIX_PLAN) {
    if (totalIcons >= MAX_DISPLAY_FOOD_ICONS) break;
    const budget = totalKcal * slot.weight;
    const effUnit = slot.kcal * scaleFactor;
    let cnt = Math.floor(budget / effUnit);
    cnt = Math.min(cnt, slot.maxCount, MAX_DISPLAY_FOOD_ICONS - totalIcons);
    if (cnt > 0) {
      counts.set(slot.key, cnt);
      usedKcal += cnt * slot.kcal;
      totalIcons += cnt;
    }
  }

  // Top up remainder across diverse foods (capped per kind so one food never hogs the grid)
  let rem = totalKcal - usedKcal;
  const fillerOrder: ReadonlyArray<{ key: FoodKey; kcal: number; cap: number }> = [
    { key: 'pizza', kcal: 285, cap: 5 },
    { key: 'fries', kcal: 310, cap: 5 },
    { key: 'boba', kcal: 340, cap: 4 },
    { key: 'croissant', kcal: 230, cap: 3 },
    { key: 'pancakes', kcal: 420, cap: 3 },
    { key: 'taco', kcal: 210, cap: 3 },
    { key: 'sushi', kcal: 130, cap: 3 },
    { key: 'banana', kcal: 105, cap: 2 },
    { key: 'apple', kcal: 95, cap: 2 },
    { key: 'egg', kcal: 78, cap: 2 },
  ];
  const targetMinIcons = totalKcal >= 3000 ? 22 : totalKcal >= 1500 ? 14 : 8;
  const smallCapDivisor = totalKcal < 2500 ? 2 : 1;
  for (const filler of fillerOrder) {
    if (totalIcons >= MAX_DISPLAY_FOOD_ICONS) break;
    const itemCap = Math.max(1, Math.floor(filler.cap / smallCapDivisor));
    while (
      totalIcons < MAX_DISPLAY_FOOD_ICONS &&
      (counts.get(filler.key) ?? 0) < itemCap &&
      (rem >= filler.kcal * 0.85 * scaleFactor || totalIcons < targetMinIcons)
    ) {
      counts.set(filler.key, (counts.get(filler.key) ?? 0) + 1);
      rem -= filler.kcal * scaleFactor;
      totalIcons += 1;
    }
  }

  // Flatten grouped by plan order + fillers so identical items sit neatly side-by-side
  const orderedKeys: FoodKey[] = [
    'burger',
    'noodles',
    'pancakes',
    'fries',
    'pizza',
    'boba',
    'croissant',
    'taco',
    'avocado',
    'sushi',
    'banana',
    'apple',
    'egg',
  ];
  const result: FoodKey[] = [];
  for (const k of orderedKeys) {
    const cnt = counts.get(k) ?? 0;
    for (let i = 0; i < cnt; i++) {
      result.push(k);
    }
  }
  return result.slice(0, MAX_DISPLAY_FOOD_ICONS);
}

function computeEnergyBreakdown(
  monthEntries: readonly HistoryEntry[],
  monthActivities: readonly Activity[],
  allEntries: readonly HistoryEntry[],
  allActivities: readonly Activity[],
  kcalByKind: ReadonlyMap<ActivityKind, number>,
  todayKey: DateKey,
  compareKey: MonthKey | null,
): EnergyBreakdown | null {
  const sumKcal = (wList: readonly HistoryEntry[], aList: readonly Activity[]) =>
    wList.reduce((acc, e) => acc + estimateWorkoutKcal(e), 0) +
    aList.reduce((acc, a) => acc + estimateActivityKcal(a), 0);

  const totalKcal = sumKcal(monthEntries, monthActivities);
  if (totalKcal <= 0) return null;

  let previousComparison: EnergyComparison | null = null;
  if (compareKey) {
    const prevEntries = allEntries.filter(
      (e) => isDateKey(e.date) && e.date.startsWith(compareKey) && e.date <= todayKey && isWorkout(e),
    );
    const prevActivities = allActivities.filter(
      (a) => isDateKey(a.date) && a.date.startsWith(compareKey) && a.date <= todayKey,
    );
    const prevKcal = sumKcal(prevEntries, prevActivities);
    if (prevKcal > 0) {
      const cYear = Number(compareKey.slice(0, 4));
      const cMonth = Number(compareKey.slice(5, 7));
      const cMonthName = MONTH_NAMES[cMonth - 1] ?? '';
      const deltaKcal = totalKcal - prevKcal;
      previousComparison = {
        label: `${cMonthName} ${cYear}: ${prevKcal.toLocaleString('en-US')} kcal`,
        kcal: prevKcal,
        deltaKcal,
        direction: deltaKcal < 0 ? 'down' : deltaKcal > 0 ? 'up' : 'same',
      };
    }
  }

  const items: EnergyMixItem[] = Array.from(kcalByKind.entries())
    .filter(([, kcal]) => kcal > 0)
    .map(([kind, kcal]) => ({
      kind,
      label: ACTIVITY_KIND_LABELS[kind] ?? 'Activity',
      color: ACTIVITY_KIND_COLORS[kind] ?? ACTIVITY_KIND_COLORS.other,
      kcal: Math.round(kcal),
      percentage: Math.max(1, Math.round((kcal / totalKcal) * 100)),
    }))
    .sort(
      (a, b) =>
        b.kcal - a.kcal ||
        DURATION_CONTRAST_ORDER[a.kind] - DURATION_CONTRAST_ORDER[b.kind] ||
        a.label.localeCompare(b.label),
    );

  const allOptions = FOOD_EQUIVALENT_CATALOG.map((item) =>
    buildFoodEquivalentOption(item, totalKcal),
  );
  // Pick a playful default whose icon count fits cleanly in 10..28 visual items
  let bestIdx = 0;
  let bestDist = Infinity;
  allOptions.forEach((opt, idx) => {
    const inSweetSpot = opt.count >= 10 && opt.count <= 28;
    const dist = Math.abs(opt.count - 18) + (inSweetSpot ? 0 : 100);
    if (dist < bestDist) {
      bestDist = dist;
      bestIdx = idx;
    }
  });
  const primaryFood = allOptions[bestIdx];
  const foodOptions = [
    primaryFood,
    ...allOptions.filter((_, idx) => idx !== bestIdx),
  ];

  return {
    totalKcal,
    label: `${totalKcal.toLocaleString('en-US')} kcal`,
    previousComparison,
    items,
    foodItems: composeFoodMix(totalKcal),
    primaryFood,
    foodOptions,
  };
}

/**
 * Full Monthly Recap data for a given month (`YYYY-MM`).
 * Supports both workouts and activities, aggregating active days, mix, duration, distance, and elevation.
 */
export function getMonthlyRecap(
  monthKey: MonthKey,
  entries: readonly HistoryEntry[] = getHistory(),
  activitiesOrNow?: readonly Activity[] | Date,
  maybeNow?: Date,
): MonthlyRecapData | null {
  let activities: readonly Activity[];
  let now: Date;
  if (activitiesOrNow instanceof Date) {
    now = activitiesOrNow;
    activities = getActivities();
  } else {
    activities = Array.isArray(activitiesOrNow) ? activitiesOrNow : getActivities();
    now = maybeNow instanceof Date ? maybeNow : new Date();
  }

  const todayKey = toDateKey(now);
  const year = Number(monthKey.slice(0, 4));
  const month = Number(monthKey.slice(5, 7));
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    return null;
  }

  const monthName = MONTH_NAMES[month - 1];
  const daysInMonth = getDaysInMonth(year, month);
  const firstWeekdayIndex = getFirstWeekdayIndex(year, month);

  // Month entries up to today
  const monthEntries = entries.filter(
    (e) => isDateKey(e.date) && e.date.startsWith(monthKey) && e.date <= todayKey && isWorkout(e),
  );

  const monthActivities = activities.filter(
    (a) => isDateKey(a.date) && a.date.startsWith(monthKey) && a.date <= todayKey,
  );

  const workoutCount = monthEntries.length;
  const activityCount = monthActivities.length;
  const totalSessions = workoutCount + activityCount;

  const workoutDurationSec = monthEntries.reduce(
    (sum, e) => sum + (Number.isSafeInteger(e.durationSec) && e.durationSec > 0 ? e.durationSec : 0),
    0,
  );
  const activityDurationSec = monthActivities.reduce(
    (sum, a) => sum + (Number.isSafeInteger(a.durationSec) && a.durationSec > 0 ? a.durationSec : 0),
    0,
  );
  const totalDurationSec = workoutDurationSec + activityDurationSec;

  const activeDatesSet = new Set([
    ...monthEntries.map((e) => e.date),
    ...monthActivities.map((a) => a.date),
  ]);
  const activeDays = activeDatesSet.size;

  // Build calendar days and items
  const calendarDays: CalendarDay[] = [];
  const allSessionDots: SessionDot[] = [];

  // Data aggregations by kind
  type KindAcc = {
    count: number;
    durationSec: number;
    distanceKm: number;
    elevationM: number;
    kcal: number;
  };
  const kindMap = new Map<ActivityKind, KindAcc>();

  const initKind = (k: ActivityKind) => {
    if (!kindMap.has(k)) {
      kindMap.set(k, { count: 0, durationSec: 0, distanceKm: 0, elevationM: 0, kcal: 0 });
    }
    return kindMap.get(k)!;
  };

  for (let d = 1; d <= daysInMonth; d++) {
    const dateKey = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const dayEntries = monthEntries.filter((e) => e.date === dateKey);
    const dayActs = monthActivities.filter((a) => a.date === dateKey);

    const dayWorkouts: DayWorkout[] = dayEntries.map((entry) => {
      const workout = getWorkout(entry.workoutId);
      return {
        id: entry.id,
        workoutId: entry.workoutId,
        title: workout?.title ?? 'Workout',
        durationSec: entry.durationSec,
        durationLabel: formatWorkoutDuration(entry.durationSec),
        stoppedByPain: entry.stoppedByPain,
      };
    });

    const dayItems: DaySessionItem[] = [];

    // Add workouts as sessions
    for (const entry of dayEntries) {
      const workout = getWorkout(entry.workoutId);
      dayItems.push({
        type: 'workout',
        id: entry.id,
        workoutId: entry.workoutId,
        title: workout?.title ?? 'Workout',
        durationSec: entry.durationSec,
        durationLabel: formatWorkoutDuration(entry.durationSec),
        stoppedByPain: entry.stoppedByPain,
        setsCount: entry.sets?.length ?? 0,
        at: entry.completedAt,
        photoUri: entry.photoUri,
      });

      const acc = initKind('gym');
      acc.count += 1;
      acc.durationSec += Math.max(0, entry.durationSec);
      acc.kcal += estimateWorkoutKcal(entry);

      allSessionDots.push({
        id: entry.id,
        kind: 'gym',
        color: ACTIVITY_KIND_COLORS.gym,
        dateKey,
        label: `${workout?.title ?? 'Workout'} on day ${d}`,
      });
    }

    // Add activities as sessions
    for (const act of dayActs) {
      dayItems.push({
        type: 'activity',
        id: act.id,
        activityType: act.type,
        title: act.name,
        durationSec: act.durationSec,
        durationLabel: formatWorkoutDuration(act.durationSec),
        distanceKm: act.distanceKm,
        distanceLabel: formatDistance(act.distanceKm),
        elevationM: act.elevationM,
        elevationLabel: formatElevation(act.elevationM),
        effort: act.effort,
        note: act.note,
        at: act.at,
        photoUri: act.photoUri,
      });

      const kind: ActivityKind = act.type in ACTIVITY_KIND_LABELS ? (act.type as ActivityKind) : 'other';
      const acc = initKind(kind);
      acc.count += 1;
      acc.durationSec += Math.max(0, act.durationSec);
      acc.kcal += estimateActivityKcal(act);
      if (act.distanceKm && act.distanceKm > 0) acc.distanceKm += act.distanceKm;
      if (act.elevationM && act.elevationM > 0) acc.elevationM += act.elevationM;

      allSessionDots.push({
        id: act.id,
        kind,
        color: ACTIVITY_KIND_COLORS[kind] ?? ACTIVITY_KIND_COLORS.other,
        dateKey,
        label: `${act.name} on day ${d}`,
      });
    }

    // Sort items on the same day by recorded time (latest first)
    dayItems.sort((a, b) => (b.at ?? '').localeCompare(a.at ?? '') || a.id.localeCompare(b.id));

    // Resolve single primary visual kind/color and single representative photo (max 1 per day)
    let primaryKind: ActivityKind | null = null;
    if (dayItems.length > 0) {
      const topItem = dayItems.find((it) => it.type === 'workout') ?? dayItems[0];
      if (topItem.type === 'workout') {
        primaryKind = 'gym';
      } else {
        primaryKind = topItem.activityType in ACTIVITY_KIND_LABELS
          ? (topItem.activityType as ActivityKind)
          : 'other';
      }
    }
    const primaryColor = primaryKind ? (ACTIVITY_KIND_COLORS[primaryKind] ?? ACTIVITY_KIND_COLORS.other) : null;
    const photoItem = dayItems.find((it) => typeof it.photoUri === 'string' && it.photoUri.trim().length > 0);
    const photoUri = photoItem?.photoUri?.trim() ?? null;

    calendarDays.push({
      day: d,
      dateKey,
      active: dayItems.length > 0,
      hasWorkout: dayWorkouts.length > 0,
      hasActivity: dayActs.length > 0,
      primaryKind,
      primaryColor,
      photoUri,
      workouts: dayWorkouts,
      items: dayItems,
    });
  }

  // Build calendar matrix (weeks M..S)
  const calendarWeeks: (CalendarDay | null)[][] = [];
  let currentWeek: (CalendarDay | null)[] = [];

  // Lead padding before day 1
  for (let i = 0; i < firstWeekdayIndex; i++) {
    currentWeek.push(null);
  }

  for (const day of calendarDays) {
    currentWeek.push(day);
    if (currentWeek.length === 7) {
      calendarWeeks.push(currentWeek);
      currentWeek = [];
    }
  }

  // Trailing padding if last week is incomplete
  if (currentWeek.length > 0) {
    while (currentWeek.length < 7) {
      currentWeek.push(null);
    }
    calendarWeeks.push(currentWeek);
  }

  const mostLoggedExercises = resolveMostLoggedExercises(monthEntries);

  // Build ActivityMix items
  const activityMixItems: ActivityMixItem[] = [];
  for (const [kind, acc] of kindMap.entries()) {
    if (acc.count > 0) {
      activityMixItems.push({
        kind,
        label: ACTIVITY_KIND_LABELS[kind] ?? 'Activity',
        color: ACTIVITY_KIND_COLORS[kind] ?? ACTIVITY_KIND_COLORS.other,
        count: acc.count,
        durationSec: acc.durationSec,
        durationLabel: formatCompactDuration(acc.durationSec),
        distanceKm: acc.distanceKm,
        elevationM: acc.elevationM,
        percentage: totalSessions > 0 ? Math.round((acc.count / totalSessions) * 100) : 0,
      });
    }
  }

  // Sort by count descending, gym first on tie
  activityMixItems.sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    if (a.kind === 'gym') return -1;
    if (b.kind === 'gym') return 1;
    return a.label.localeCompare(b.label);
  });

  // Leading figure e.g. "9 active days"
  const leadingLabel = `${activeDays} active day${activeDays !== 1 ? 's' : ''}`;
  let subCountLabel = '';
  if (workoutCount > 0 && activityCount > 0) {
    subCountLabel = `${workoutCount} workout${workoutCount !== 1 ? 's' : ''} · ${activityCount} activit${activityCount !== 1 ? 'ies' : 'y'}`;
  } else if (workoutCount > 0) {
    subCountLabel = `${workoutCount} workout${workoutCount !== 1 ? 's' : ''}`;
  } else if (activityCount > 0) {
    subCountLabel = `${activityCount} activit${activityCount !== 1 ? 'ies' : 'y'}`;
  } else {
    subCountLabel = '0 sessions';
  }

  // Duration breakdown items (sorted by duration descending, tie-broken by alternating color contrast)
  const durationItems: ActivityMixItem[] = activityMixItems
    .filter((it) => it.durationSec > 0)
    .map((it) => ({
      ...it,
      percentage: totalDurationSec > 0 ? Math.round((it.durationSec / totalDurationSec) * 100) : 0,
    }))
    .sort(
      (a, b) =>
        b.durationSec - a.durationSec ||
        DURATION_CONTRAST_ORDER[a.kind] - DURATION_CONTRAST_ORDER[b.kind] ||
        a.label.localeCompare(b.label),
    );

  const totalTimeObj = formatTimeTrained(totalDurationSec);

  // Comparison against same month last year, or latest prior month with recorded duration
  const sumDurationForMonth = (targetKey: string): number => {
    const wSec = entries
      .filter((e) => isDateKey(e.date) && e.date.startsWith(targetKey) && e.date <= todayKey && isWorkout(e))
      .reduce((sum, e) => sum + (Number.isSafeInteger(e.durationSec) && e.durationSec > 0 ? e.durationSec : 0), 0);
    const aSec = activities
      .filter((a) => isDateKey(a.date) && a.date.startsWith(targetKey) && a.date <= todayKey)
      .reduce((sum, a) => sum + (Number.isSafeInteger(a.durationSec) && a.durationSec > 0 ? a.durationSec : 0), 0);
    return wSec + aSec;
  };

  let previousComparison: DurationComparison | null = null;
  const sameMonthLastYearKey = `${year - 1}-${String(month).padStart(2, '0')}`;
  let compareKey: string | null = null;
  let compareSec = sumDurationForMonth(sameMonthLastYearKey);
  if (compareSec > 0) {
    compareKey = sameMonthLastYearKey;
  } else {
    const earlierKeys = new Set<string>();
    for (const e of entries) {
      if (isDateKey(e.date) && e.date <= todayKey && isWorkout(e)) {
        const k = e.date.slice(0, 7);
        if (k < monthKey) earlierKeys.add(k);
      }
    }
    for (const a of activities) {
      if (isDateKey(a.date) && a.date <= todayKey) {
        const k = a.date.slice(0, 7);
        if (k < monthKey) earlierKeys.add(k);
      }
    }
    const sortedEarlier = Array.from(earlierKeys).sort((a, b) => b.localeCompare(a));
    for (const k of sortedEarlier) {
      const s = sumDurationForMonth(k);
      if (s > 0) {
        compareKey = k;
        compareSec = s;
        break;
      }
    }
  }

  if (compareKey && compareSec > 0) {
    const cYear = Number(compareKey.slice(0, 4));
    const cMonth = Number(compareKey.slice(5, 7));
    const cMonthName = MONTH_NAMES[cMonth - 1] ?? '';
    const deltaSec = totalDurationSec - compareSec;
    previousComparison = {
      label: `${cMonthName} ${cYear}: ${formatCompactDuration(compareSec)}`,
      durationSec: compareSec,
      deltaSec,
      direction: deltaSec < 0 ? 'down' : deltaSec > 0 ? 'up' : 'same',
    };
  }

  const findCompareMonthForMetric = (
    sumForMonth: (k: MonthKey) => number,
  ): { key: MonthKey; value: number } | null => {
    const lastYearVal = sumForMonth(sameMonthLastYearKey);
    if (lastYearVal > 0) {
      return { key: sameMonthLastYearKey, value: lastYearVal };
    }
    const priorKeys = new Set<string>();
    for (const a of activities) {
      if (isDateKey(a.date) && a.date <= todayKey) {
        const k = a.date.slice(0, 7);
        if (k < monthKey) priorKeys.add(k);
      }
    }
    const sorted = Array.from(priorKeys).sort((a, b) => b.localeCompare(a));
    for (const k of sorted) {
      const v = sumForMonth(k);
      if (v > 0) return { key: k, value: v };
    }
    return null;
  };

  // Distance breakdown items
  const totalDistanceKm = Array.from(kindMap.values()).reduce((sum, k) => sum + k.distanceKm, 0);
  let distanceBreakdown: MonthlyRecapData['distanceBreakdown'] = null;
  if (totalDistanceKm > 0) {
    const distItems: DistanceMixItem[] = [];
    for (const [kind, acc] of kindMap.entries()) {
      if (acc.distanceKm > 0) {
        distItems.push({
          kind,
          label: ACTIVITY_KIND_LABELS[kind] ?? 'Activity',
          color: ACTIVITY_KIND_COLORS[kind] ?? ACTIVITY_KIND_COLORS.other,
          distanceKm: acc.distanceKm,
          percentage: Math.round((acc.distanceKm / totalDistanceKm) * 100),
        });
      }
    }
    distItems.sort((a, b) => b.distanceKm - a.distanceKm);
    let distPrevComparison: DistanceComparison | null = null;
    const distCompare = findCompareMonthForMetric((k) =>
      activities
        .filter((a) => isDateKey(a.date) && a.date.startsWith(k) && a.date <= todayKey)
        .reduce((sum, a) => sum + (a.distanceKm && a.distanceKm > 0 ? a.distanceKm : 0), 0),
    );
    if (distCompare) {
      const cYear = Number(distCompare.key.slice(0, 4));
      const cMonth = Number(distCompare.key.slice(5, 7));
      const cMonthName = MONTH_NAMES[cMonth - 1] ?? '';
      const deltaKm = totalDistanceKm - distCompare.value;
      const prevLabel = formatDistance(distCompare.value) ?? `${distCompare.value.toFixed(1)} km`;
      distPrevComparison = {
        label: `${cMonthName} ${cYear}: ${prevLabel}`,
        km: distCompare.value,
        deltaKm,
        direction: deltaKm < -0.05 ? 'down' : deltaKm > 0.05 ? 'up' : 'same',
      };
    }
    distanceBreakdown = {
      totalKm: totalDistanceKm,
      label: formatDistance(totalDistanceKm) ?? `${totalDistanceKm.toFixed(1)} km`,
      items: distItems,
      previousComparison: distPrevComparison,
    };
  }

  // Elevation breakdown items
  const totalElevationM = Array.from(kindMap.values()).reduce((sum, k) => sum + k.elevationM, 0);
  let elevationBreakdown: MonthlyRecapData['elevationBreakdown'] = null;
  if (totalElevationM > 0) {
    const elevItems: ElevationMixItem[] = [];
    for (const [kind, acc] of kindMap.entries()) {
      if (acc.elevationM > 0) {
        elevItems.push({
          kind,
          label: ACTIVITY_KIND_LABELS[kind] ?? 'Activity',
          color: ACTIVITY_KIND_COLORS[kind] ?? ACTIVITY_KIND_COLORS.other,
          elevationM: acc.elevationM,
          percentage: Math.round((acc.elevationM / totalElevationM) * 100),
        });
      }
    }
    elevItems.sort((a, b) => b.elevationM - a.elevationM);
    let elevPrevComparison: ElevationComparison | null = null;
    const elevCompare = findCompareMonthForMetric((k) =>
      activities
        .filter((a) => isDateKey(a.date) && a.date.startsWith(k) && a.date <= todayKey)
        .reduce((sum, a) => sum + (a.elevationM && a.elevationM > 0 ? a.elevationM : 0), 0),
    );
    if (elevCompare) {
      const cYear = Number(elevCompare.key.slice(0, 4));
      const cMonth = Number(elevCompare.key.slice(5, 7));
      const cMonthName = MONTH_NAMES[cMonth - 1] ?? '';
      const deltaM = totalElevationM - elevCompare.value;
      elevPrevComparison = {
        label: `${cMonthName} ${cYear}: ${Math.round(elevCompare.value).toLocaleString('en-US')} m`,
        elevationM: elevCompare.value,
        deltaM,
        direction: deltaM < 0 ? 'down' : deltaM > 0 ? 'up' : 'same',
      };
    }
    elevationBreakdown = {
      totalM: totalElevationM,
      label: formatElevation(totalElevationM) ?? `${totalElevationM} m`,
      items: elevItems,
      previousComparison: elevPrevComparison,
    };
  }

  const kcalByKind = new Map<ActivityKind, number>();
  for (const [k, acc] of kindMap.entries()) {
    if (acc.kcal > 0) kcalByKind.set(k, acc.kcal);
  }
  const allValidEntries = getValidHistory(entries, now);
  const energyBreakdown = computeEnergyBreakdown(
    monthEntries,
    monthActivities,
    entries,
    activities,
    kcalByKind,
    todayKey,
    compareKey,
  );
  const strengthBreakdown = computeStrengthBreakdown(
    monthKey,
    monthEntries,
    allValidEntries,
    MONTH_SHORT[month - 1] ?? monthName.slice(0, 3),
    daysInMonth,
    compareKey,
  );

  return {
    monthKey,
    year,
    month,
    monthName,
    workoutCount,
    activityCount,
    totalSessions,
    durationSec: totalDurationSec,
    activeDays,
    timeTrained: totalTimeObj,
    daysInMonth,
    firstWeekdayIndex,
    calendarWeeks,
    calendarDays,
    mostLoggedExercises,
    activityMix: {
      items: activityMixItems,
      dots: allSessionDots,
      leadingLabel,
      subCountLabel,
    },
    durationBreakdown: {
      totalHours: totalTimeObj.hours,
      totalMinutes: totalTimeObj.minutes,
      label: formatCompactDuration(totalDurationSec),
      items: durationItems,
      previousComparison,
    },
    distanceBreakdown,
    elevationBreakdown,
    energyBreakdown,
    strengthBreakdown,
  };
}
