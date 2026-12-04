import type { ImageSourcePropType } from 'react-native';
import {
  ACTIVITY_KIND_COLORS,
  ACTIVITY_KIND_LABELS,
  formatCompactDuration,
  formatElevation,
  type ActivityKind,
  type MonthlyRecapData,
} from './monthly-recap-model';
import { recapDemoPhoto } from './recap-intro-photos';

export type RecapMoment = {
  id: string;
  date: string;
  title: string;
  duration: number;
  kind: ActivityKind;
  photo?: ImageSourcePropType;
  photoFocusY?: number;
  startHour?: number;
  distanceKm?: number | null;
  elevationM?: number | null;
  note?: string;
  effort?: number | 'easy' | 'steady' | 'hard' | null;
};

export function buildYearlyMoments(recaps: MonthlyRecapData[]): RecapMoment[] {
  return [...recaps]
    .sort((a, b) => a.monthKey.localeCompare(b.monthKey))
    .flatMap(recap =>
      recap.calendarDays.flatMap(day =>
        day.items.map(item => ({
          id: item.id,
          date: day.dateKey,
          title: item.title,
          duration: item.durationSec,
          kind: item.type === 'workout' ? 'gym' : item.activityType,
          photo: item.photoUri ? { uri: item.photoUri } : undefined,
          ...(item.type !== 'workout' ? {
            distanceKm: item.distanceKm,
            elevationM: item.elevationM,
            note: item.note,
            effort: item.effort,
          } : {}),
        })),
      ),
    );
}

export function selectYearlyMoments(moments: RecapMoment[]) {
  const photographed = moments.filter(moment => moment.photo);
  const candidates = photographed.length ? photographed : moments;
  const outdoor = candidates.filter(
    ({ kind }) => kind === 'walk' || kind === 'run' || kind === 'cycle' || kind === 'hike',
  );
  const ranked = [...(outdoor.length ? outdoor : candidates)].sort(
    (a, b) => b.duration - a.duration,
  );
  const highlight = ranked[0];
  const otherTimedMoments = moments.filter(moment => moment !== highlight && moment.duration > 0);
  const isLongest = !!highlight && otherTimedMoments.length > 0 &&
    otherTimedMoments.every(moment => moment.duration < highlight.duration);
  const unused = candidates.filter(moment => moment !== highlight);
  const first = unused[0];
  const second = first
    ? unused.find(moment => moment.kind !== first.kind) ?? unused[1]
    : undefined;
  const diverse: RecapMoment[] = [];
  const kinds = new Set<ActivityKind>();
  for (const moment of candidates) {
    if (kinds.has(moment.kind)) continue;
    kinds.add(moment.kind);
    diverse.push(moment);
  }
  const collage = [
    ...diverse,
    ...candidates.filter(moment => !diverse.includes(moment)),
  ].slice(0, 5);
  return {
    first,
    second,
    highlight,
    metric:
      highlight && highlight.duration > 0
        ? formatCompactDuration(highlight.duration)
        : '',
    isLongest,
    collage,
  };
}

export const yearlyMomentColor = (kind: ActivityKind) =>
  ACTIVITY_KIND_COLORS[kind];

function noteExcerpt(note?: string) {
  const clean = note?.replace(/\s+/g, ' ').trim() ?? '';
  if (clean.length <= 126) return clean;
  const completeSentence = clean.slice(0, 126).match(/^.+?[.!?](?= |$)/);
  if (completeSentence) return completeSentence[0];
  return clean.slice(0, 126).replace(/\s+\S*$/, '').trimEnd() + '…';
}

export function activityStoryContext(
  moment: RecapMoment,
  visibleMetrics: 'distance' | 'elevation' | 'both' | 'none' = 'none',
) {
  const note = noteExcerpt(moment.note);
  const km = moment.distanceKm;
  const distance = visibleMetrics !== 'distance' && visibleMetrics !== 'both' && km && km > 0 && Number.isFinite(km)
    ? km.toLocaleString('en-US', { maximumFractionDigits: 2 }) + ' km'
    : '';
  const climb = visibleMetrics === 'elevation' || visibleMetrics === 'both' ? '' : formatElevation(moment.elevationM ?? null);
  const { effort } = moment;
  const effortCopy = typeof effort === 'number' && Number.isFinite(effort) && effort >= 1 && effort <= 10
    ? 'You rated the effort ' + effort + '/10.'
    : effort === 'easy' || effort === 'steady' || effort === 'hard'
      ? 'You logged it as ' + (effort === 'easy' ? 'an easy' : 'a ' + effort) + ' session.'
      : '';
  const terrain = distance && climb ? 'You covered ' + distance + ' with ' + climb + ' of climbing.'
    : distance ? 'You covered ' + distance + ' that day.'
      : climb ? 'You logged ' + climb + ' of climbing that day.' : '';
  if (note) {
    const detail = effortCopy || (note.length <= 85 ? terrain : '');
    return 'From your log: “' + note + '”' + (detail ? ' ' + detail : '');
  }
  return [terrain, effortCopy].filter(Boolean).join(' ');
}

type AnnualDistanceLane = { key: ActivityKind; label: string; color: string; km: number };

export type AnnualMovementStory =
  | { kind: 'distance'; total: number; lanes: AnnualDistanceLane[] }
  | { kind: 'elevation'; total: number; months: number[] };

export function summarizeAnnualMovement(moments: readonly RecapMoment[]): AnnualMovementStory[] {
  const distanceByKind = new Map<ActivityKind, number>();
  const elevationByMonth = Array<number>(12).fill(0);
  for (const { kind, date, distanceKm, elevationM } of moments) {
    if (typeof distanceKm === 'number' && distanceKm > 0 && Number.isFinite(distanceKm)) {
      distanceByKind.set(kind, (distanceByKind.get(kind) ?? 0) + distanceKm);
    }
    const month = Number(date.slice(5, 7)) - 1;
    if (month >= 0 && month < 12 && typeof elevationM === 'number' && elevationM > 0 && Number.isFinite(elevationM)) {
      elevationByMonth[month] += elevationM;
    }
  }
  const lanes = [...distanceByKind]
    .sort(([a, kmA], [b, kmB]) => kmB - kmA || a.localeCompare(b))
    .map(([key, km]) => ({ key, km, label: ACTIVITY_KIND_LABELS[key], color: ACTIVITY_KIND_COLORS[key] }));
  const totalKm = lanes.reduce((total, lane) => total + lane.km, 0);
  const totalM = elevationByMonth.reduce((total, meters) => total + meters, 0);
  const stories: AnnualMovementStory[] = [];
  if (totalKm > 0) {
    const top = lanes.filter(lane => lane.key !== 'other').slice(0, 3);
    const remaining = lanes.filter(lane => !top.includes(lane));
    if (remaining.length === 1) top.push(remaining[0]);
    if (remaining.length > 1) {
      top.push({
        key: 'other', label: 'Other activities', color: ACTIVITY_KIND_COLORS.other,
        km: remaining.reduce((sum, lane) => sum + lane.km, 0),
      });
    }
    stories.push({ kind: 'distance', total: totalKm, lanes: top });
  }
  if (totalM > 0) stories.push({ kind: 'elevation', total: totalM, months: elevationByMonth });
  return stories;
}

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONDAY_FIRST = [1, 2, 3, 4, 5, 6, 0];
const KINDS: Record<ActivityKind, string> = {
  gym: 'Strength training',
  walk: 'Walking',
  run: 'Running',
  cycle: 'Cycling',
  swim: 'Swimming',
  hike: 'Hiking',
  other: 'Other movement',
};

type OpeningHabit =
  | { type: 'weekday'; title: string; days: { label: string; count: number; peak: boolean }[] }
  | { type: 'activity'; title: string; count: number; color: string };

type OpeningActivity = { kind: ActivityKind; label: string; color: string; count: number };

export function summarizeOpening(moments: RecapMoment[]): {
  activeDays: number;
  habit: OpeningHabit | null;
  activityMix: OpeningActivity[];
} {
  const dates = new Set<string>();
  const weekdays = Array<number>(7).fill(0);
  const kinds = new Map<ActivityKind, number>();

  for (const moment of moments) {
    const weekday = new Date(moment.date + 'T12:00:00Z').getUTCDay();
    if (!Number.isFinite(weekday)) continue;
    if (!dates.has(moment.date)) weekdays[weekday]++;
    dates.add(moment.date);
    kinds.set(moment.kind, (kinds.get(moment.kind) ?? 0) + 1);
  }

  const mostActive = Math.max(...weekdays);
  const weekday = weekdays.indexOf(mostActive);
  const regularDay = mostActive >= 3 && weekdays.filter(count => count === mostActive).length === 1;
  const rankedKinds = [...kinds.entries()].sort((a, b) => b[1] - a[1]);
  const activityMix = rankedKinds.map(([kind, count]) => ({
    kind,
    label: ACTIVITY_KIND_LABELS[kind],
    color: ACTIVITY_KIND_COLORS[kind],
    count,
  }));
  if (regularDay) {
    return {
      activeDays: dates.size,
      activityMix,
      habit: {
        type: 'weekday',
        title: `${DAYS[weekday]}s`,
        days: MONDAY_FIRST.map(day => ({
          label: DAYS[day].slice(0, 2),
          count: weekdays[day],
          peak: day === weekday,
        })),
      },
    };
  }

  const [favorite, runnerUp] = rankedKinds;
  return {
    activeDays: dates.size,
    activityMix,
    habit: favorite && favorite[1] >= 3 && favorite[1] > (runnerUp?.[1] ?? 0)
      ? { type: 'activity', title: KINDS[favorite[0]], count: favorite[1], color: ACTIVITY_KIND_COLORS[favorite[0]] }
      : null,
  };
}

export function demoYearlyMoments(year: number): RecapMoment[] {
  const highlights: RecapMoment[] = [
    { id: 'gym', date: year + '-02-11', title: 'Strength training', duration: 3420, kind: 'gym', photo: recapDemoPhoto(14) },
    {
      id: 'walk', date: year + '-04-19', title: 'Morning walk', duration: 4500, kind: 'walk', photo: recapDemoPhoto(3),
      note: 'We stopped for this photo before heading home.', effort: 3, distanceKm: 5.1, elevationM: 42,
    },
    {
      id: 'hike', date: year + '-11-23', title: 'Mountain hike', duration: 8040, kind: 'walk', photo: recapDemoPhoto(61),
      photoFocusY: 0.55, note: 'I stopped for this photo where the valley opened up.', effort: 7,
      distanceKm: 8.2, elevationM: 465,
    },
    { id: 'cycle', date: year + '-08-05', title: 'Bike ride', duration: 5520, kind: 'cycle', photo: recapDemoPhoto(45), distanceKm: 26.4, elevationM: 216 },
    { id: 'run', date: year + '-10-10', title: 'Trail run', duration: 4140, kind: 'run', photo: recapDemoPhoto(27), distanceKm: 10.1, elevationM: 186 },
  ];
  const patterns = [
    [2, 'gym', 17],
    [2, 'walk', 18],
    [4, 'gym', 17],
    [6, 'cycle', 10],
  ] as const;
  const january = new Date(Date.UTC(year, 0, 1, 12));
  const toMonday = (8 - january.getUTCDay()) % 7;
  const sessions: RecapMoment[] = [];
  let hasJunePhoto = false;
  for (let week = 0; week < 51 && sessions.length < 183; week++) {
    if ([8, 9, 26, 35, 43].includes(week)) continue;
    for (const [slot, [day, kind, hour]] of patterns.entries()) {
      if (sessions.length === 183) break;
      const offset = slot === 0 || week % 4 === 0 ? day - 1 : day;
      const date = new Date(Date.UTC(year, 0, 1 + toMonday + week * 7 + offset, 12));
      if (date.getUTCFullYear() !== year) continue;
      const junePhoto = !hasJunePhoto && date.getUTCMonth() === 5 && kind === 'cycle';
      if (junePhoto) hasJunePhoto = true;
      sessions.push({
        id: 'sample-' + week + '-' + slot,
        date: date.toISOString().slice(0, 10),
        title: KINDS[kind],
        duration: (25 + (week + slot * 9) % 56) * 60,
        kind,
        startHour: hour,
        ...(kind === 'cycle' ? { distanceKm: 8 + (week * 11 % 174) / 10, elevationM: 40 + week * 23 % 190 }
          : kind === 'walk' ? { distanceKm: 2 + (week * 7 % 37) / 10, elevationM: 12 + week * 13 % 62 } : {}),
        ...(junePhoto ? { photo: recapDemoPhoto(43) } : {}),
      });
    }
  }
  return [...highlights, ...sessions];
}
