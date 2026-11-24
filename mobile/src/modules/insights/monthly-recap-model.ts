/**
 * FitLens Monthly Recap — Domain model & calculations.
 * Pure business logic: date math, aggregations, exercise counts, and calendar resolution.
 */
import { isDateKey, toDateKey, type DateKey } from '../../shared/dates';
import { getHistory, type HistoryEntry } from '../history/history';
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

export type MonthSummary = {
  monthKey: MonthKey;
  year: number;
  month: number;
  monthName: string;
  workoutCount: number;
  durationSec: number;
  activeDays: number;
};

export type DayWorkout = {
  id: string; // historyId
  workoutId: string;
  title: string;
  durationSec: number;
  durationLabel: string;
  stoppedByPain: boolean;
};

export type CalendarDay = {
  day: number; // 1..N
  dateKey: DateKey;
  active: boolean;
  workouts: DayWorkout[];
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

export type MonthlyRecapData = {
  monthKey: MonthKey;
  year: number;
  month: number;
  monthName: string;
  workoutCount: number;
  durationSec: number;
  activeDays: number;
  timeTrained: { hours: number; minutes: number; label: string };
  daysInMonth: number;
  firstWeekdayIndex: number; // 0 = Monday, ..., 6 = Sunday
  calendarWeeks: (CalendarDay | null)[][];
  calendarDays: CalendarDay[];
  mostLoggedExercises: ExerciseHighlights;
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
    (e) => isDateKey(e.date) && e.date <= todayKey,
  );
}

/**
 * Summary for current local month-to-date.
 */
export function getThisMonthSummary(
  entries: readonly HistoryEntry[] = getHistory(),
  now: Date = new Date(),
): {
  monthKey: MonthKey;
  monthName: string;
  year: number;
  workoutCount: number;
  durationSec: number;
  durationLabel: string;
} {
  const todayKey = toDateKey(now);
  const currentMonthKey = todayKey.slice(0, 7);
  const year = Number(currentMonthKey.slice(0, 4));
  const month = Number(currentMonthKey.slice(5, 7));
  const monthName = MONTH_NAMES[month - 1] ?? '';

  const monthEntries = entries.filter(
    (e) => isDateKey(e.date) && e.date.startsWith(currentMonthKey) && e.date <= todayKey,
  );

  const durationSec = monthEntries.reduce(
    (sum, e) => sum + (Number.isSafeInteger(e.durationSec) && e.durationSec > 0 ? e.durationSec : 0),
    0,
  );

  return {
    monthKey: currentMonthKey,
    monthName,
    year,
    workoutCount: monthEntries.length,
    durationSec,
    durationLabel: formatTimeTrained(durationSec).label,
  };
}

/**
 * Find all completed months strictly prior to current local month that have >= 1 workout.
 * Sorted newest first.
 */
export function getCompletedMonths(
  entries: readonly HistoryEntry[] = getHistory(),
  now: Date = new Date(),
): MonthSummary[] {
  const todayKey = toDateKey(now);
  const currentMonthKey = todayKey.slice(0, 7);

  const validEntries = getValidHistory(entries, now);

  const monthGroups = new Map<MonthKey, HistoryEntry[]>();
  for (const entry of validEntries) {
    const mKey = entry.date.slice(0, 7);
    if (mKey < currentMonthKey) {
      const list = monthGroups.get(mKey);
      if (list) {
        list.push(entry);
      } else {
        monthGroups.set(mKey, [entry]);
      }
    }
  }

  const summaries: MonthSummary[] = [];
  for (const [mKey, list] of monthGroups.entries()) {
    const year = Number(mKey.slice(0, 4));
    const month = Number(mKey.slice(5, 7));
    const monthName = MONTH_NAMES[month - 1] ?? '';
    const workoutCount = list.length;
    const durationSec = list.reduce(
      (sum, e) => sum + (Number.isSafeInteger(e.durationSec) && e.durationSec > 0 ? e.durationSec : 0),
      0,
    );
    const activeDays = new Set(list.map((e) => e.date)).size;

    summaries.push({
      monthKey: mKey,
      year,
      month,
      monthName,
      workoutCount,
      durationSec,
      activeDays,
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

  if (stats.length === 0) {
    return { mode: 'none' };
  }

  // Deterministic sort: count desc -> name asc -> id asc
  stats.sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    const nameCmp = a.name.localeCompare(b.name);
    if (nameCmp !== 0) return nameCmp;
    return a.id.localeCompare(b.id);
  });

  const multipleCountItems = stats.filter((s) => s.count >= 2);
  if (multipleCountItems.length >= 3) {
    const topThree = multipleCountItems.slice(0, 3);
    const maxCount = topThree[0].count;
    return {
      mode: 'bars',
      items: topThree,
      maxCount,
    };
  }

  return {
    mode: 'single',
    item: stats[0],
  };
}

/**
 * Full Monthly Recap data for a given month (`YYYY-MM`).
 */
export function getMonthlyRecap(
  monthKey: MonthKey,
  entries: readonly HistoryEntry[] = getHistory(),
  now: Date = new Date(),
): MonthlyRecapData | null {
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
    (e) => isDateKey(e.date) && e.date.startsWith(monthKey) && e.date <= todayKey,
  );

  const workoutCount = monthEntries.length;
  const durationSec = monthEntries.reduce(
    (sum, e) => sum + (Number.isSafeInteger(e.durationSec) && e.durationSec > 0 ? e.durationSec : 0),
    0,
  );
  const activeDatesSet = new Set(monthEntries.map((e) => e.date));
  const activeDays = activeDatesSet.size;

  // Build calendar days
  const calendarDays: CalendarDay[] = [];
  for (let d = 1; d <= daysInMonth; d++) {
    const dateKey = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const dayEntries = monthEntries
      .filter((e) => e.date === dateKey)
      .sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? '') || a.id.localeCompare(b.id));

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

    calendarDays.push({
      day: d,
      dateKey,
      active: dayWorkouts.length > 0,
      workouts: dayWorkouts,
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

  return {
    monthKey,
    year,
    month,
    monthName,
    workoutCount,
    durationSec,
    activeDays,
    timeTrained: formatTimeTrained(durationSec),
    daysInMonth,
    firstWeekdayIndex,
    calendarWeeks,
    calendarDays,
    mostLoggedExercises,
  };
}
