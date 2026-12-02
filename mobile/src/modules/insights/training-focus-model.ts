/**
 * Training Focus domain model — aggregates logged workout sets into the
 * 17 anatomical muscle regions, 3 functional balance zones (Upper / Core / Lower),
 * Coral 5-stop intensity levels, and Gentler Streak-toned narrative summaries.
 */
import type { DateKey } from '../../shared/dates';
import type { MascotMood } from '../../ui/mascot-svgs';
import type { HistoryEntry } from '../history/history-model';
import { getCatalogExercise } from '../workouts/store';

export type FocusPeriod = 'week' | 'month' | 'year';
export type BodyZone = 'upper' | 'core' | 'lower';

export const MUSCLE_IDS = [
  'chest',
  'lats',
  'traps',
  'upperBack',
  'lowerBack',
  'shoulders',
  'biceps',
  'triceps',
  'forearms',
  'abs',
  'obliques',
  'quads',
  'hamstrings',
  'glutes',
  'calves',
  'adductors',
  'tibialis',
] as const;

export type MuscleGroupId = (typeof MUSCLE_IDS)[number];

export const MUSCLE_LABELS: Record<MuscleGroupId, string> = {
  chest: 'Chest',
  lats: 'Lats',
  traps: 'Traps',
  upperBack: 'Upper back',
  lowerBack: 'Lower back',
  shoulders: 'Shoulders',
  biceps: 'Biceps',
  triceps: 'Triceps',
  forearms: 'Forearms',
  abs: 'Abs',
  obliques: 'Obliques',
  quads: 'Quads',
  hamstrings: 'Hamstrings',
  glutes: 'Glutes',
  calves: 'Calves',
  adductors: 'Inner thighs',
  tibialis: 'Shins',
};

export const MUSCLE_ZONE: Record<MuscleGroupId, BodyZone> = {
  chest: 'upper',
  lats: 'upper',
  traps: 'upper',
  upperBack: 'upper',
  shoulders: 'upper',
  biceps: 'upper',
  triceps: 'upper',
  forearms: 'upper',
  abs: 'core',
  obliques: 'core',
  lowerBack: 'core',
  quads: 'lower',
  hamstrings: 'lower',
  glutes: 'lower',
  calves: 'lower',
  adductors: 'lower',
  tibialis: 'lower',
};

export const ZONE_META: Record<BodyZone, { label: string; color: string }> = {
  upper: { label: 'Upper', color: '#F15D47' },
  core: { label: 'Core', color: '#2CD58E' },
  lower: { label: 'Lower', color: '#6FA5FE' },
};

/** 5-stop Coral heat scale matching FitLens Strength accent (#F15D47). */
export const FOCUS_CORAL_PALETTE = [
  '#E7ECE2', // Level 0: soft resting muscle
  '#FFD7CF', // Level 1: light focus
  '#FF9C89', // Level 2: moderate focus
  '#F15D47', // Level 3: strong focus
  '#C7331E', // Level 4: peak focus
] as const;

export type HeatLevel = 0 | 1 | 2 | 3 | 4;

export interface MuscleExerciseStat {
  exerciseId: string;
  name: string;
  role: 'direct' | 'supporting';
  sets: number;
}

export interface MuscleSummary {
  id: MuscleGroupId;
  label: string;
  zone: BodyZone;
  direct: number;
  supporting: number;
  score: number;
  level: HeatLevel;
  exercises: MuscleExerciseStat[];
}

export interface ZoneShare {
  zone: BodyZone;
  label: string;
  color: string;
  score: number;
  pct: number;
}

export interface FocusStory {
  mood: MascotMood;
  eyebrow: string;
  headline: string;
  subline: string;
}

export interface TrainingFocusSummary {
  period: FocusPeriod;
  anchorDate: DateKey;
  range: { start: DateKey; end: DateKey };
  rangeLabel: string;
  totalSets: number;
  mappedSets: number;
  sessions: number;
  activeMusclesCount: number;
  maxScore: number;
  muscles: Record<MuscleGroupId, MuscleSummary>;
  rankedMuscles: MuscleSummary[];
  zoneShares: ZoneShare[];
  story: FocusStory;
}

export interface MuscleMapping {
  name: string;
  main: MuscleGroupId[];
  support: MuscleGroupId[];
}

const EXERCISE_MUSCLE_MAP: Record<string, MuscleMapping> = {
  'bench-press': { name: 'Bench Press', main: ['chest'], support: ['shoulders', 'triceps'] },
  bench: { name: 'Bench Press', main: ['chest'], support: ['shoulders', 'triceps'] },
  'lat-pulldown': { name: 'Lat Pulldown', main: ['lats'], support: ['biceps', 'upperBack'] },
  pull: { name: 'Lat Pulldown', main: ['lats'], support: ['biceps', 'upperBack'] },
  'seated-row': {
    name: 'Seated Row',
    main: ['lats', 'upperBack'],
    support: ['traps', 'biceps', 'shoulders'],
  },
  row: {
    name: 'Seated Row',
    main: ['lats', 'upperBack'],
    support: ['traps', 'biceps', 'shoulders'],
  },
  'shoulder-press': { name: 'Shoulder Press', main: ['shoulders'], support: ['triceps'] },
  press: { name: 'Shoulder Press', main: ['shoulders'], support: ['triceps'] },
  'lateral-raise': { name: 'Lateral Raise', main: ['shoulders'], support: ['traps'] },
  raise: { name: 'Lateral Raise', main: ['shoulders'], support: ['traps'] },
  'triceps-pushdown': { name: 'Triceps Pushdown', main: ['triceps'], support: [] },
  cable: { name: 'Triceps Pushdown', main: ['triceps'], support: [] },
  'goblet-squat': { name: 'Goblet Squat', main: ['quads', 'glutes'], support: ['abs', 'adductors'] },
  squat: { name: 'Goblet Squat', main: ['quads', 'glutes'], support: ['abs', 'adductors'] },
  'romanian-deadlift': {
    name: 'Romanian Deadlift',
    main: ['hamstrings', 'glutes'],
    support: ['lowerBack', 'forearms'],
  },
  rdl: {
    name: 'Romanian Deadlift',
    main: ['hamstrings', 'glutes'],
    support: ['lowerBack', 'forearms'],
  },
  'leg-press': { name: 'Leg Press', main: ['quads', 'glutes'], support: ['adductors'] },
  legpress: { name: 'Leg Press', main: ['quads', 'glutes'], support: ['adductors'] },
  'leg-curl': { name: 'Leg Curl', main: ['hamstrings'], support: [] },
  curl: { name: 'Leg Curl', main: ['hamstrings'], support: [] },
  'calf-raise': { name: 'Calf Raise', main: ['calves'], support: ['tibialis'] },
  calf: { name: 'Calf Raise', main: ['calves'], support: ['tibialis'] },
  'biceps-curl': { name: 'Biceps Curl', main: ['biceps'], support: ['forearms'] },
  biceps: { name: 'Biceps Curl', main: ['biceps'], support: ['forearms'] },
  'chair-squat': { name: 'Chair Squat', main: ['quads', 'glutes'], support: ['abs'] },
  'push-up': { name: 'Push-up', main: ['chest'], support: ['shoulders', 'triceps', 'abs'] },
  'wall-push-up': { name: 'Wall Push-up', main: ['chest'], support: ['shoulders', 'triceps'] },
  'standing-hip-hinge': {
    name: 'Standing Hip Hinge',
    main: ['hamstrings', 'glutes'],
    support: ['lowerBack'],
  },
  'seated-dumbbell-curl': {
    name: 'Seated Dumbbell Curl',
    main: ['biceps'],
    support: ['forearms'],
  },
  'seated-lateral-raise': {
    name: 'Seated Lateral Raise',
    main: ['shoulders'],
    support: ['traps'],
  },
  'supported-dumbbell-row': {
    name: 'Supported Dumbbell Row',
    main: ['lats', 'upperBack'],
    support: ['biceps', 'shoulders'],
  },
  'glute-bridge': { name: 'Glute Bridge', main: ['glutes'], support: ['hamstrings', 'abs'] },
  'dead-bug': { name: 'Dead Bug', main: ['abs'], support: ['obliques'] },
  'heel-slide': { name: 'Heel Slide', main: ['abs'], support: ['quads'] },
  'supine-march': { name: 'Supine March', main: ['abs'], support: ['obliques'] },
  'band-biceps-curl': { name: 'Band Biceps Curl', main: ['biceps'], support: ['forearms'] },
  'band-pull-apart': {
    name: 'Band Pull-Apart',
    main: ['upperBack', 'shoulders'],
    support: ['traps'],
  },
  'seated-band-row': { name: 'Seated Band Row', main: ['lats', 'upperBack'], support: ['biceps'] },
  'dumbbell-floor-press': {
    name: 'Dumbbell Floor Press',
    main: ['chest'],
    support: ['triceps', 'shoulders'],
  },
  'dumbbell-hip-hinge': {
    name: 'Dumbbell Hip Hinge',
    main: ['hamstrings', 'glutes'],
    support: ['lowerBack'],
  },
  'easy-walking-warm-up': {
    name: 'Walking Warm-up',
    main: ['quads', 'calves'],
    support: ['glutes', 'tibialis'],
  },
  'walk-at-your-own-pace': {
    name: 'Walk at Your Pace',
    main: ['quads', 'calves'],
    support: ['glutes', 'hamstrings'],
  },
  'easy-walking-finish': {
    name: 'Walking Finish',
    main: ['calves', 'quads'],
    support: ['glutes'],
  },
  'march-in-place': { name: 'March in Place', main: ['quads', 'abs'], support: ['calves'] },
  'side-steps': { name: 'Side Steps', main: ['glutes', 'adductors'], support: ['quads', 'calves'] },
  'standing-reaches': {
    name: 'Standing Reaches',
    main: ['shoulders', 'obliques'],
    support: ['abs'],
  },
};

function parseUtcNoon(dateKey: string): Date {
  return new Date(`${dateKey}T12:00:00Z`);
}

function toUtcDateKey(d: Date): DateKey {
  return d.toISOString().slice(0, 10) as DateKey;
}

const MONTH_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
] as const;

const MONTH_LONG = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
] as const;

export function getFocusPeriodRange(
  anchorDate: DateKey,
  period: FocusPeriod,
): { start: DateKey; end: DateKey } {
  const d = parseUtcNoon(anchorDate);
  if (!Number.isFinite(d.getTime())) {
    return { start: anchorDate, end: anchorDate };
  }

  if (period === 'year') {
    const y = d.getUTCFullYear();
    return { start: `${y}-01-01`, end: `${y + 1}-01-01` };
  }

  if (period === 'month') {
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth();
    const start = `${y}-${String(m + 1).padStart(2, '0')}-01`;
    const nextMonth = new Date(Date.UTC(y, m + 1, 1, 12, 0, 0));
    return { start, end: toUtcDateKey(nextMonth) };
  }

  // Monday-start week matching training-focus prototype
  const dayOffset = (d.getUTCDay() + 6) % 7;
  const mon = new Date(d.getTime());
  mon.setUTCDate(mon.getUTCDate() - dayOffset);
  const nextMon = new Date(mon.getTime());
  nextMon.setUTCDate(nextMon.getUTCDate() + 7);
  return { start: toUtcDateKey(mon), end: toUtcDateKey(nextMon) };
}

export function shiftFocusAnchor(
  anchorDate: DateKey,
  period: FocusPeriod,
  delta: -1 | 1,
): DateKey {
  const d = parseUtcNoon(anchorDate);
  if (!Number.isFinite(d.getTime())) return anchorDate;

  if (period === 'year') {
    return `${d.getUTCFullYear() + delta}-01-01`;
  }
  if (period === 'month') {
    const moved = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + delta, 1, 12, 0, 0));
    return toUtcDateKey(moved);
  }
  const moved = new Date(d.getTime());
  moved.setUTCDate(moved.getUTCDate() + delta * 7);
  return toUtcDateKey(moved);
}

export function formatFocusRangeLabel(anchorDate: DateKey, period: FocusPeriod): string {
  const { start, end } = getFocusPeriodRange(anchorDate, period);
  const startDate = parseUtcNoon(start);
  if (!Number.isFinite(startDate.getTime())) return anchorDate;

  if (period === 'year') {
    return String(startDate.getUTCFullYear());
  }
  if (period === 'month') {
    return `${MONTH_LONG[startDate.getUTCMonth()]} ${startDate.getUTCFullYear()}`;
  }

  const endDate = parseUtcNoon(end);
  endDate.setUTCDate(endDate.getUTCDate() - 1);
  const sDay = startDate.getUTCDate();
  const sMon = MONTH_SHORT[startDate.getUTCMonth()];
  const eDay = endDate.getUTCDate();
  const eMon = MONTH_SHORT[endDate.getUTCMonth()];
  const eYear = endDate.getUTCFullYear();

  if (startDate.getUTCMonth() === endDate.getUTCMonth()) {
    return `${sDay} – ${eDay} ${eMon} ${eYear}`;
  }
  if (startDate.getUTCFullYear() === eYear) {
    return `${sDay} ${sMon} – ${eDay} ${eMon} ${eYear}`;
  }
  return `${sDay} ${sMon} ${startDate.getUTCFullYear()} – ${eDay} ${eMon} ${eYear}`;
}

export function getHeatLevel(score: number, maxScore: number): HeatLevel {
  if (score <= 0 || maxScore <= 0) return 0;
  const ratio = score / maxScore;
  if (ratio <= 0.25) return 1;
  if (ratio <= 0.55) return 2;
  if (ratio <= 0.82) return 3;
  return 4;
}

export function getIntensityDescriptor(level: HeatLevel): string {
  if (level === 4) return 'Peak focus';
  if (level === 3) return 'Strong focus';
  if (level === 2) return 'Steady focus';
  if (level === 1) return 'Light touch';
  return 'Rested';
}

/** Which muscles an exercise works (main and support). Also used by Plan (workouts/plan-muscles.ts). */
export function resolveMapping(exerciseId: string): MuscleMapping | null {
  const direct = EXERCISE_MUSCLE_MAP[exerciseId];
  if (direct) return direct;
  const normalized = exerciseId.trim().toLowerCase();
  if (EXERCISE_MUSCLE_MAP[normalized]) return EXERCISE_MUSCLE_MAP[normalized];

  const catalog = getCatalogExercise(exerciseId);
  if (catalog) {
    const byId = EXERCISE_MUSCLE_MAP[catalog.id];
    if (byId) return byId;
    // Fallback from catalog broad muscle tags
    const main: MuscleGroupId[] = [];
    for (const m of catalog.muscles) {
      if (m === 'chest') main.push('chest');
      else if (m === 'back') main.push('lats', 'upperBack');
      else if (m === 'shoulders') main.push('shoulders');
      else if (m === 'arms') main.push('biceps', 'triceps');
      else if (m === 'legs') main.push('quads', 'hamstrings');
      else if (m === 'glutes') main.push('glutes');
      else if (m === 'core') main.push('abs');
    }
    if (main.length > 0) {
      return { name: catalog.name, main: Array.from(new Set(main)), support: [] };
    }
  }
  return null;
}

function computeZoneShares(muscles: Record<MuscleGroupId, MuscleSummary>): ZoneShare[] {
  const totals: Record<BodyZone, number> = { upper: 0, core: 0, lower: 0 };
  for (const id of MUSCLE_IDS) {
    const m = muscles[id];
    totals[m.zone] += m.score;
  }
  const sum = totals.upper + totals.core + totals.lower;
  const zones: BodyZone[] = ['upper', 'core', 'lower'];
  if (sum <= 0) {
    return zones.map((z) => ({
      zone: z,
      label: ZONE_META[z].label,
      color: ZONE_META[z].color,
      score: 0,
      pct: 0,
    }));
  }

  // Largest-remainder rounding so percentages sum to exactly 100
  const raw = zones.map((z) => {
    const exact = (totals[z] / sum) * 100;
    return { zone: z, floor: Math.floor(exact), rem: exact - Math.floor(exact) };
  });
  let remaining = 100 - raw.reduce((acc, item) => acc + item.floor, 0);
  const byRem = [...raw].sort((a, b) => b.rem - a.rem);
  for (let i = 0; i < byRem.length && remaining > 0; i++) {
    if (totals[byRem[i].zone] > 0) {
      byRem[i].floor += 1;
      remaining -= 1;
    }
  }
  const pctMap = Object.fromEntries(raw.map((r) => [r.zone, r.floor])) as Record<BodyZone, number>;
  return zones.map((z) => ({
    zone: z,
    label: ZONE_META[z].label,
    color: ZONE_META[z].color,
    score: totals[z],
    pct: pctMap[z],
  }));
}

function buildFocusStory(
  period: FocusPeriod,
  totalSets: number,
  activeCount: number,
  rankedMuscles: MuscleSummary[],
  zoneShares: ZoneShare[],
): FocusStory {
  const noun = period === 'week' ? 'this week' : period === 'month' ? 'this month' : 'this year';

  if (totalSets === 0 || rankedMuscles.length === 0) {
    return {
      mood: 'waiting',
      eyebrow: 'FOCUS STORY',
      headline: `Quiet rhythm ${noun}`,
      subline: 'Step to another period or log a workout to wake up the map.',
    };
  }

  const upperPct = zoneShares.find((z) => z.zone === 'upper')?.pct ?? 0;
  const lowerPct = zoneShares.find((z) => z.zone === 'lower')?.pct ?? 0;
  const top = rankedMuscles[0];
  const second = rankedMuscles[1];

  if (upperPct >= 34 && lowerPct >= 34) {
    return {
      mood: 'energized',
      eyebrow: 'FOCUS STORY',
      headline: 'Smooth full-body balance',
      subline: `${top.label} and ${second?.label ?? 'supporting groups'} shared the load nicely.`,
    };
  }

  if (lowerPct >= 55) {
    return {
      mood: 'happy',
      eyebrow: 'FOCUS STORY',
      headline: `Lower body carried ${noun}`,
      subline: `${top.label} led the push across ${activeCount} active muscle groups.`,
    };
  }

  if (upperPct >= 55) {
    return {
      mood: 'happy',
      eyebrow: 'FOCUS STORY',
      headline: `Upper body led ${noun}`,
      subline: `${top.label}${second ? ` and ${second.label}` : ''} did most of the heavy lifting.`,
    };
  }

  return {
    mood: 'content',
    eyebrow: 'FOCUS STORY',
    headline: `${top.label} took the spotlight`,
    subline: `${activeCount} muscle groups woke up across your sessions ${noun}.`,
  };
}

export function buildTrainingFocusSummary(
  entries: HistoryEntry[],
  anchorDate: DateKey,
  period: FocusPeriod,
): TrainingFocusSummary {
  const range = getFocusPeriodRange(anchorDate, period);
  const inPeriod = entries.filter((e) => e.date >= range.start && e.date < range.end);

  const muscles = {} as Record<MuscleGroupId, MuscleSummary>;
  for (const id of MUSCLE_IDS) {
    muscles[id] = {
      id,
      label: MUSCLE_LABELS[id],
      zone: MUSCLE_ZONE[id],
      direct: 0,
      supporting: 0,
      score: 0,
      level: 0 as HeatLevel,
      exercises: [],
    };
  }

  let totalSets = 0;
  let mappedSets = 0;
  let sessions = 0;

  for (const entry of inPeriod) {
    if (!entry.sets || entry.sets.length === 0) continue;
    sessions += 1;
    for (const set of entry.sets) {
      totalSets += 1;
      const mapping = resolveMapping(set.exerciseId);
      if (!mapping) continue;
      mappedSets += 1;

      const addHit = (muscleId: MuscleGroupId, role: 'direct' | 'supporting') => {
        const target = muscles[muscleId];
        if (!target) return;
        if (role === 'direct') {
          target.direct += 1;
          target.score += 1;
        } else {
          target.supporting += 1;
          target.score += 0.5;
        }
        const existing = target.exercises.find(
          (item) => item.name === mapping.name && item.role === role,
        );
        if (existing) {
          existing.sets += 1;
        } else {
          target.exercises.push({
            exerciseId: set.exerciseId,
            name: mapping.name,
            role,
            sets: 1,
          });
        }
      };

      for (const m of mapping.main) addHit(m, 'direct');
      for (const s of mapping.support) addHit(s, 'supporting');
    }
  }

  let maxScore = 0;
  for (const id of MUSCLE_IDS) {
    if (muscles[id].score > maxScore) maxScore = muscles[id].score;
  }

  const rankedMuscles: MuscleSummary[] = [];
  for (const id of MUSCLE_IDS) {
    const m = muscles[id];
    m.level = getHeatLevel(m.score, maxScore);
    m.exercises.sort((a, b) => b.sets - a.sets);
    if (m.score > 0) rankedMuscles.push(m);
  }
  rankedMuscles.sort((a, b) => b.score - a.score);

  const zoneShares = computeZoneShares(muscles);
  const story = buildFocusStory(
    period,
    totalSets,
    rankedMuscles.length,
    rankedMuscles,
    zoneShares,
  );

  return {
    period,
    anchorDate,
    range,
    rangeLabel: formatFocusRangeLabel(anchorDate, period),
    totalSets,
    mappedSets,
    sessions,
    activeMusclesCount: rankedMuscles.length,
    maxScore,
    muscles,
    rankedMuscles,
    zoneShares,
    story,
  };
}

export function pickDefaultFocusAnchor(entries: HistoryEntry[], today: DateKey): DateKey {
  const thisWeek = buildTrainingFocusSummary(entries, today, 'week');
  if (thisWeek.totalSets > 0) return today;
  const sorted = [...entries]
    .filter((e) => e.sets.length > 0)
    .sort((a, b) => (a.date > b.date ? -1 : a.date < b.date ? 1 : 0));
  return sorted[0]?.date ?? today;
}
