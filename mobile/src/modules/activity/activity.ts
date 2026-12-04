/** OWNER: Đỗ Huy. Activity contract on the hydrated shared cache. */
import {
  ACTIVITY_TYPES,
  isOneOf,
  type ActivityType,
} from '../../shared/constants';
import {
  addDays,
  isDateKey,
  toDateKey,
  type DateKey,
} from '../../shared/dates';
import type { RoutePoint } from './workout-route';
import { KEYS, localStorageView, read, write, writeDurable, updateDurable } from '../../shared/storage';
export const activityTypes: Record<ActivityType, string> = {
  walk: 'Walking',
  run: 'Running',
  cycle: 'Cycling',
  swim: 'Swimming',
  hike: 'Hiking',
  other: 'Other movement',
};
export type Activity = {
  id: string;
  type: ActivityType;
  name: string;
  date: string;
  durationSec: number;
  distanceKm: number | null;
  elevationM: number | null;
  note: string;
  effort: 'easy' | 'steady' | 'hard' | number | null;
  at: string;
  source: 'manual' | 'live';
  photoUri?: string;
  activeKcal?: number;
  route?: RoutePoint[];
};
function validEffort(effort: unknown): Activity['effort'] {
  if (effort === 'easy' || effort === 'steady' || effort === 'hard') return effort;
  return typeof effort === 'number' && Number.isInteger(effort) && effort >= 1 && effort <= 10
    ? effort
    : null;
}

const activityRouteKey = (id: string) => 'fitlens.activity-route.' + id;

export function validateActivity(e: Activity): Activity {
  if (!isOneOf(ACTIVITY_TYPES, e.type)) throw new Error('Choose an activity.');
  if (!isDateKey(e.date) || e.date > toDateKey(new Date()))
    throw new Error('Choose today or an earlier date.');
  if (
    !Number.isFinite(e.durationSec) ||
    e.durationSec < 1 ||
    e.durationSec > 86400
  )
    throw new Error('Enter a duration between 1 second and 24 hours.');
  for (const [value, max, label] of [
    [e.distanceKm, 10000, 'distance'],
    [e.elevationM, 30000, 'ascent'],
  ] as const)
    if (value !== null && (!Number.isFinite(value) || value < 0 || value > max))
      throw new Error('Check your ' + label + '.');
  return {
    ...e,
    ...(e.activeKcal === undefined ? {} : {
      activeKcal: Number.isFinite(e.activeKcal) && e.activeKcal >= 0
        ? Math.round(e.activeKcal)
        : undefined,
    }),
    effort: validEffort(e.effort),
    durationSec: Math.round(e.durationSec),
    name: e.name.trim().slice(0, 80) || activityTypes[e.type],
    note: e.note.slice(0, 500),
    distanceKm: e.type === 'other' ? null : e.distanceKm,
    elevationM: ['swim', 'other'].includes(e.type) ? null : e.elevationM,
  };
}
function parse(data: unknown): Activity[] {
  if (!Array.isArray(data)) return [];
  return data.flatMap(raw => {
    try {
      if (
        !raw ||
        typeof raw.id !== 'string' ||
        !isDateKey(raw.date) ||
        !isOneOf(ACTIVITY_TYPES, raw.type)
      )
        return [];
      const value = {
        ...raw,
        name:
          typeof raw.name === 'string'
            ? raw.name
            : activityTypes[raw.type as ActivityType],
        note: typeof raw.note === 'string' ? raw.note : '',
        distanceKm: raw.distanceKm ?? null,
        elevationM: raw.elevationM ?? null,
        effort: validEffort(raw.effort),
        source: raw.source === 'live' ? 'live' as const : 'manual' as const,
        at: typeof raw.at === 'string' ? raw.at : '',
        ...(typeof raw.photoUri === 'string' && raw.photoUri.trim().length > 0
          ? { photoUri: raw.photoUri.trim() }
          : {}),
      };
      return [validateActivity(value)];
    } catch {
      return [];
    }
  });
}
export function getActivities(
  range: { from?: string; to?: string } = {},
): Activity[] {
  return read(KEYS.activities, [] as Activity[], { parse })
    .filter(
      e =>
        (!range.from || e.date >= range.from) &&
        (!range.to || e.date <= range.to),
    )
    .sort(
      (a, b) =>
        b.date.localeCompare(a.date) || (b.at || '').localeCompare(a.at || ''),
    );
}
export function saveActivity(value: Activity): Activity | null {
  try {
    const clean = validateActivity(value);
    if (
      !write(KEYS.activities, [
        clean,
        ...getActivities().filter(e => e.id !== clean.id),
      ])
    )
      return null;
    return clean;
  } catch (error) {
    console.warn(
      'saveActivity:',
      error instanceof Error ? error.message : 'Invalid activity',
    );
    return null;
  }
}
/** UI save acknowledgement: only publish/close after device storage succeeds. */
export async function saveActivityDurable(value: Activity): Promise<Activity> {
  const clean = validateActivity(value);
  const { route, ...activity } = clean;
  if (route?.length) await writeDurable(activityRouteKey(activity.id), route);
  try {
    await updateDurable(KEYS.activities, data => [
      activity,
      ...parse(data).filter(entry => entry.id !== activity.id),
    ]);
  } catch (error) {
    if (route?.length && !getActivities().some(entry => entry.id === activity.id)) {
      localStorageView.removeItem(activityRouteKey(activity.id));
    }
    throw error;
  }
  return clean;
}
export function removeActivity(id: string): boolean {
  const removed = write(
    KEYS.activities,
    getActivities().filter(e => e.id !== id),
  );
  if (removed && localStorageView.getItem(activityRouteKey(id)) !== null) {
    localStorageView.removeItem(activityRouteKey(id));
  }
  return removed;
}

/** Synthetic outdoor & endurance sessions across months for rich demo charts & Flipbook. */
export function buildSampleActivities(today: DateKey): Activity[] {
  const templates: Array<{
    daysAgo: number;
    type: ActivityType;
    name: string;
    durationSec: number;
    distanceKm: number | null;
    elevationM: number | null;
    effort: 'easy' | 'steady' | 'hard';
    hourUtc: string;
    note: string;
  }> = [
    // Current & recent weeks (Nov / Oct)
    { daysAgo: 0, type: 'run', name: 'Morning River Tempo Run', durationSec: 38 * 60, distanceKm: 6.8, elevationM: 42, effort: 'steady', hourUtc: '06:25:00Z', note: 'Smooth negative split along the river path.' },
    { daysAgo: 1, type: 'cycle', name: 'Saturday Hill Loop Ride', durationSec: 74 * 60, distanceKm: 34.6, elevationM: 390, effort: 'hard', hourUtc: '07:10:00Z', note: 'Crisp morning climb up the ridge overlook.' },
    { daysAgo: 3, type: 'walk', name: 'Old Quarter Evening Walk', durationSec: 42 * 60, distanceKm: 3.9, elevationM: 18, effort: 'easy', hourUtc: '17:50:00Z', note: 'Golden-hour recovery stroll through lively streets.' },
    { daysAgo: 5, type: 'run', name: 'Track Intervals 6x800m', durationSec: 46 * 60, distanceKm: 8.4, elevationM: 16, effort: 'hard', hourUtc: '06:15:00Z', note: 'Controlled fast laps with 90s jog recovery.' },
    { daysAgo: 7, type: 'walk', name: 'Forest Ridge Trek', durationSec: 95 * 60, distanceKm: 7.4, elevationM: 445, effort: 'steady', hourUtc: '08:20:00Z', note: 'Shaded canopy trail up to the mountain saddle.' },
    { daysAgo: 9, type: 'cycle', name: 'Coastal Road Endurance Ride', durationSec: 86 * 60, distanceKm: 41.2, elevationM: 310, effort: 'steady', hourUtc: '06:45:00Z', note: 'Steady cadence in coastal crosswinds.' },
    { daysAgo: 11, type: 'swim', name: 'Pool Endurance Laps', durationSec: 36 * 60, distanceKm: 1.6, elevationM: null, effort: 'steady', hourUtc: '07:30:00Z', note: 'Continuous 100m repeats, relaxed breathing.' },
    { daysAgo: 13, type: 'run', name: 'Park Sunrise 10K', durationSec: 52 * 60, distanceKm: 10.1, elevationM: 64, effort: 'steady', hourUtc: '06:05:00Z', note: 'Felt light all the way through km 9.' },
    { daysAgo: 15, type: 'walk', name: 'Street Sunset Stroll', durationSec: 35 * 60, distanceKm: 3.2, elevationM: 12, effort: 'easy', hourUtc: '18:05:00Z', note: 'Unplugged evening walk after strength day.' },
    { daysAgo: 17, type: 'cycle', name: 'Morning Peloton Spin', durationSec: 64 * 60, distanceKm: 28.5, elevationM: 215, effort: 'hard', hourUtc: '06:55:00Z', note: 'Fast paceline along the boulevard loop.' },
    { daysAgo: 19, type: 'run', name: 'Easy Aerobic Jog', durationSec: 34 * 60, distanceKm: 5.5, elevationM: 28, effort: 'easy', hourUtc: '17:20:00Z', note: 'Easy conversational pace.' },
    { daysAgo: 21, type: 'walk', name: 'Botanic Garden Trek', durationSec: 68 * 60, distanceKm: 5.8, elevationM: 175, effort: 'easy', hourUtc: '08:45:00Z', note: 'Weekend trail loop under tall trees.' },
    { daysAgo: 23, type: 'cycle', name: 'Bridge & Riverbike Ride', durationSec: 58 * 60, distanceKm: 24.4, elevationM: 165, effort: 'steady', hourUtc: '07:05:00Z', note: 'Smooth climb across both river bridges.' },
    { daysAgo: 25, type: 'run', name: 'Fartlek Park Run', durationSec: 43 * 60, distanceKm: 7.7, elevationM: 51, effort: 'hard', hourUtc: '06:20:00Z', note: 'Surges every 4 minutes on undulating path.' },
    { daysAgo: 27, type: 'other', name: 'Mobility & Core Flow', durationSec: 32 * 60, distanceKm: null, elevationM: null, effort: 'easy', hourUtc: '19:15:00Z', note: 'Hip openers and thoracic rotation circuit.' },

    // Completed month ~30–60 days ago (Oct)
    { daysAgo: 30, type: 'cycle', name: 'Highland Pass Fondo', durationSec: 112 * 60, distanceKm: 54.0, elevationM: 760, effort: 'hard', hourUtc: '06:30:00Z', note: 'Biggest climbing day of the autumn block.' },
    { daysAgo: 32, type: 'run', name: 'Lakeside Easy Run', durationSec: 39 * 60, distanceKm: 6.4, elevationM: 34, effort: 'easy', hourUtc: '06:40:00Z', note: 'Cool mist off the water.' },
    { daysAgo: 34, type: 'walk', name: 'Street Architecture Walk', durationSec: 48 * 60, distanceKm: 4.3, elevationM: 22, effort: 'easy', hourUtc: '17:40:00Z', note: 'Brisk afternoon loop around central square.' },
    { daysAgo: 36, type: 'run', name: 'Threshold 8K Run', durationSec: 41 * 60, distanceKm: 8.1, elevationM: 48, effort: 'hard', hourUtc: '06:15:00Z', note: 'Locked onto 5:02/km rhythm.' },
    { daysAgo: 38, type: 'walk', name: 'Canyon Forest Trek', durationSec: 108 * 60, distanceKm: 8.6, elevationM: 520, effort: 'steady', hourUtc: '08:00:00Z', note: 'Steep switchbacks and mossy roots.' },
    { daysAgo: 40, type: 'cycle', name: 'City Commute Fast Loop', durationSec: 54 * 60, distanceKm: 23.2, elevationM: 140, effort: 'steady', hourUtc: '07:20:00Z', note: 'Clean green-wave cadence before work.' },
    { daysAgo: 42, type: 'swim', name: 'Technique & Pull Buoy Swim', durationSec: 40 * 60, distanceKm: 1.8, elevationM: null, effort: 'steady', hourUtc: '07:10:00Z', note: 'Long glide focus.' },
    { daysAgo: 44, type: 'run', name: 'Sunday Long Run 14K', durationSec: 76 * 60, distanceKm: 14.2, elevationM: 112, effort: 'steady', hourUtc: '06:00:00Z', note: 'Strong last 3 km under morning sun.' },
    { daysAgo: 46, type: 'cycle', name: 'Sunset Gradients Ride', durationSec: 69 * 60, distanceKm: 31.4, elevationM: 340, effort: 'hard', hourUtc: '16:55:00Z', note: 'Repeating 3-min seated climbs.' },
    { daysAgo: 48, type: 'walk', name: 'Park Trees Loop', durationSec: 44 * 60, distanceKm: 4.1, elevationM: 25, effort: 'easy', hourUtc: '18:10:00Z', note: 'Relaxed sunset steps.' },
    { daysAgo: 51, type: 'run', name: 'Progressive 7K', durationSec: 36 * 60, distanceKm: 7.0, elevationM: 35, effort: 'steady', hourUtc: '06:25:00Z', note: 'Smooth build from easy to steady.' },
    { daysAgo: 53, type: 'cycle', name: 'Suburban Climb Ride', durationSec: 82 * 60, distanceKm: 38.0, elevationM: 430, effort: 'steady', hourUtc: '07:00:00Z', note: 'Zero traffic on ridge road.' },
    { daysAgo: 55, type: 'walk', name: 'Banyan Trail Hike', durationSec: 88 * 60, distanceKm: 6.9, elevationM: 360, effort: 'steady', hourUtc: '08:30:00Z', note: 'Cool breeze past the giant fig trees.' },
    { daysAgo: 57, type: 'run', name: 'Recovery 5K Jog', durationSec: 31 * 60, distanceKm: 5.0, elevationM: 20, effort: 'easy', hourUtc: '17:35:00Z', note: 'Kept heart rate low.' },

    // Earlier completed months (Sep / Aug) + Flipbook breadth
    { daysAgo: 62, type: 'cycle', name: 'Valley Fondo 50K', durationSec: 104 * 60, distanceKm: 49.5, elevationM: 610, effort: 'hard', hourUtc: '06:35:00Z', note: 'Clean group effort.' },
    { daysAgo: 65, type: 'run', name: 'Bridge Repeats Run', durationSec: 45 * 60, distanceKm: 7.9, elevationM: 95, effort: 'hard', hourUtc: '06:10:00Z', note: 'Crisp uphill form.' },
    { daysAgo: 68, type: 'walk', name: 'Mountain Lookout Trek', durationSec: 115 * 60, distanceKm: 9.2, elevationM: 590, effort: 'steady', hourUtc: '07:50:00Z', note: 'Clear views over the valley.' },
    { daysAgo: 72, type: 'cycle', name: 'Morning Road Tempo', durationSec: 63 * 60, distanceKm: 29.8, elevationM: 220, effort: 'steady', hourUtc: '06:50:00Z', note: 'Consistent power output.' },
    { daysAgo: 76, type: 'run', name: 'Golden Hour 9K', durationSec: 49 * 60, distanceKm: 9.1, elevationM: 56, effort: 'steady', hourUtc: '17:15:00Z', note: 'Warm breeze along the boulevard.' },
    { daysAgo: 81, type: 'walk', name: 'Lantern Street Walk', durationSec: 50 * 60, distanceKm: 4.5, elevationM: 15, effort: 'easy', hourUtc: '18:20:00Z', note: 'Active rest day outdoors.' },
    { daysAgo: 86, type: 'cycle', name: 'Harbor Loop Ride', durationSec: 71 * 60, distanceKm: 32.0, elevationM: 245, effort: 'steady', hourUtc: '07:15:00Z', note: 'Salt air and fast tailwind home.' },
    { daysAgo: 93, type: 'run', name: 'Summer Trail 10K', durationSec: 56 * 60, distanceKm: 10.0, elevationM: 185, effort: 'steady', hourUtc: '06:20:00Z', note: 'Rolling dirt singletrack.' },
    { daysAgo: 98, type: 'walk', name: 'Pine Ridge Trek', durationSec: 102 * 60, distanceKm: 8.1, elevationM: 490, effort: 'steady', hourUtc: '08:15:00Z', note: 'Great shade and quiet path.' },
    { daysAgo: 106, type: 'cycle', name: 'Hilltop Loop 40K', durationSec: 88 * 60, distanceKm: 40.4, elevationM: 470, effort: 'hard', hourUtc: '06:40:00Z', note: 'Strong finish up the final ramp.' },

    // Last-year baseline (~375–395 days ago) so YoY delta badges display realistic growth
    { daysAgo: 382, type: 'run', name: 'Autumn Base 6K', durationSec: 36 * 60, distanceKm: 6.0, elevationM: 32, effort: 'steady', hourUtc: '06:45:00Z', note: 'Last autumn base miles.' },
    { daysAgo: 388, type: 'cycle', name: 'River Path Spin', durationSec: 52 * 60, distanceKm: 21.5, elevationM: 130, effort: 'easy', hourUtc: '07:30:00Z', note: 'Easy Sunday spin.' },
    { daysAgo: 393, type: 'walk', name: 'Town Square Walk', durationSec: 40 * 60, distanceKm: 3.4, elevationM: 14, effort: 'easy', hourUtc: '18:00:00Z', note: 'Evening steps.' },
  ];

  return templates.map((tpl, idx) => {
    const date = addDays(today, -tpl.daysAgo);
    return {
      id: `ac-seed${idx}`,
      type: tpl.type,
      name: tpl.name,
      date,
      durationSec: tpl.durationSec,
      distanceKm: tpl.distanceKm,
      elevationM: tpl.elevationM,
      note: tpl.note,
      effort: tpl.effort,
      at: `${date}T${tpl.hourUtc}`,
      source: 'manual',
    };
  });
}

export function seedActivities(today: DateKey): void {
  const seeded = buildSampleActivities(today).flatMap(entry => {
    try {
      return [validateActivity(entry)];
    } catch {
      // Ignore if test runs with a synthetic clock vs device clock mismatch
      return [];
    }
  });
  write(KEYS.activities, seeded);
}
