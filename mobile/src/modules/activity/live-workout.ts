import { NativeModules, PermissionsAndroid } from 'react-native';
import { toDateKey } from '../../shared/dates';
import { newId } from '../../shared/ids';
import { KEYS, read, write, writeDurable } from '../../shared/storage';
import type { Activity } from './activity';
import type { RoutePoint } from './workout-route';

export const outdoorWorkouts = [
  { kind: 'walk', title: 'Outdoor Walk' },
  { kind: 'run', title: 'Outdoor Run' },
  { kind: 'hike', title: 'Hiking' },
  { kind: 'cycle', title: 'Outdoor Cycle' },
] as const;

export type OutdoorWorkout = (typeof outdoorWorkouts)[number];
export type Goal = {
  type: 'open' | 'calories' | 'time' | 'distance';
  value: number;
};
export const calorieStep = 5;
export const calorieMax = 2000;
export const openGoal: Goal = { type: 'open', value: 0 };
export const distanceUnits = [
  { key: 'mi', label: 'Miles', meters: 1609.344 },
  { key: 'yd', label: 'Yards', meters: 0.9144 },
  { key: 'km', label: 'Kilometres', meters: 1000 },
  { key: 'm', label: 'Metres', meters: 1 },
] as const;
export type DistanceUnit = (typeof distanceUnits)[number]['key'];
export type TargetPreset =
  | { id: string; type: 'calories'; value: number }
  | { id: string; type: 'time'; value: number }
  | { id: string; type: 'distance'; value: number; unit: DistanceUnit };
export type WorkoutSettings = {
  goal: Goal;
  voice: boolean;
  targets?: TargetPreset[];
};
export type Settings = Partial<Record<OutdoorWorkout['kind'], WorkoutSettings>>;
export const defaultSettings: WorkoutSettings = {
  goal: openGoal,
  voice: false,
};

export function validTarget(goal: Goal) {
  if (!Number.isInteger(goal.value)) return false;
  if (goal.type === 'open') return goal.value === 0;
  if (goal.type === 'calories')
    return (
      goal.value >= calorieStep &&
      goal.value <= calorieMax &&
      goal.value % calorieStep === 0
    );
  if (goal.type === 'time') return goal.value >= 1 && goal.value <= 86400;
  return goal.type === 'distance' && goal.value >= 1 && goal.value <= 100000;
}

export function defaultTarget(
  type: TargetPreset['type'],
  id: string = type,
): TargetPreset {
  if (type === 'calories') return { id, type, value: 100 };
  return type === 'time'
    ? { id, type, value: 1800 }
    : { id, type, value: 3000, unit: 'km' };
}

export function targetsFor(settings: WorkoutSettings): TargetPreset[] {
  if (settings.targets) {
    return settings.targets.some(target => target.type === 'calories')
      ? settings.targets
      : [defaultTarget('calories'), ...settings.targets];
  }
  return (['calories', 'time', 'distance'] as const).map(type => ({
    ...defaultTarget(type),
    value:
      settings.goal.type === type
        ? Math.round(settings.goal.value)
        : defaultTarget(type).value,
  }));
}

export function metersPerUnit(key: DistanceUnit) {
  return distanceUnits.find(unit => unit.key === key)!.meters;
}

export function targetLabel(target: TargetPreset) {
  if (target.type !== 'distance') return goalLabel(target);
  const amount = target.value / metersPerUnit(target.unit);
  const precision = target.unit === 'm' || target.unit === 'yd' ? 0 : 2;
  return `${Number(amount.toFixed(precision))} ${target.unit}`;
}

export function readWorkoutSettings(): Settings {
  const saved = read<Settings>(KEYS.outdoorWorkoutSettings, {});
  const valid: Settings = {};
  for (const { kind } of outdoorWorkouts) {
    const value = saved?.[kind];
    const goal = value?.goal;
    if (goal && validTarget(goal)) {
      const ids = new Set<string>();
      const targets = Array.isArray(value.targets)
        ? value.targets
            .filter(target => {
              if (
                !target ||
                typeof target.id !== 'string' ||
                ids.has(target.id) ||
                !validTarget(target) ||
                (target.type !== 'time' &&
                  target.type !== 'distance' &&
                  target.type !== 'calories') ||
                (target.type === 'distance' &&
                  !distanceUnits.some(unit => unit.key === target.unit))
              )
                return false;
              ids.add(target.id);
              return true;
            })
            .slice(0, 13)
        : undefined;
      valid[kind] = { goal, voice: value.voice === true, targets };
    }
  }
  return valid;
}

export function saveWorkoutSettings(settings: Settings) {
  return write(KEYS.outdoorWorkoutSettings, settings);
}
export type Recording = {
  id: string;
  kind: OutdoorWorkout['kind'];
  title: string;
  startedAt: number;
  gps: boolean;
  goalType: Goal['type'];
  goalValue: number;
  voice: boolean;
  elapsedMs: number;
  wallElapsedMs?: number;
  elevationM?: number;
  route?: RoutePoint[];
  meters: number;
  hasFix: boolean;
  activeKcal?: number;
  reached: boolean;
  phase: 'running' | 'paused' | 'finished';
};

type Action = 'pause' | 'resume' | 'finish' | 'clear';
type NativeRecorder = {
  snapshot(): Promise<string | null>;
  canUseGps(): Promise<boolean>;
  canSpeak(): Promise<boolean>;
  start(options: string): Promise<string>;
  change(id: string, action: Action): Promise<string | null>;
  openMusic(): Promise<void>;
  openBluetooth(): Promise<void>;
};

const recorder = () =>
  NativeModules.FitLensLiveActivity as NativeRecorder | undefined;
function requiredRecorder() {
  const native = recorder();
  if (!native)
    throw new Error(
      'Install the FitLens Android update to record outdoor workouts.',
    );
  return native;
}
function parse(value: string | null): Recording | null {
  return value === null ? null : (JSON.parse(value) as Recording);
}

export async function currentRecording() {
  const native = recorder();
  return native ? parse(await native.snapshot()) : null;
}

export async function recordingGps() {
  const native = requiredRecorder();
  const precise = PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION;
  if (!(await PermissionsAndroid.check(precise))) {
    await PermissionsAndroid.requestMultiple([
      PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION,
      precise,
    ]);
  }
  return native.canUseGps();
}

export async function startRecording(
  workout: OutdoorWorkout,
  goal: Goal,
  gps: boolean,
  voice: boolean,
  weightKg?: number,
) {
  const native = requiredRecorder();
  const raw = await native.start(
    JSON.stringify({
      id: newId('ac'),
      ...workout,
      gps,
      voice,
      goalType: goal.type,
      goalValue: goal.value,
      weightKg,
    }),
  );
  return JSON.parse(raw) as Recording;
}

export async function changeRecording(id: string, action: Action) {
  return parse(await requiredRecorder().change(id, action));
}

export const canSpeak = async () => requiredRecorder().canSpeak();
export const openMusic = async () => requiredRecorder().openMusic();
export const openBluetooth = async () => requiredRecorder().openBluetooth();

type WorkoutPhoto = { recordingId: string; uri: string };

export function recordingPhoto(id: string): string | undefined {
  const photo = read<WorkoutPhoto | null>(KEYS.outdoorWorkoutPhoto, null);
  return photo?.recordingId === id && typeof photo.uri === 'string'
    ? photo.uri
    : undefined;
}

export function saveRecordingPhoto(id: string, uri: string) {
  return writeDurable<WorkoutPhoto>(KEYS.outdoorWorkoutPhoto, {
    recordingId: id,
    uri,
  });
}

export async function clearRecordingPhoto(id: string) {
  if (recordingPhoto(id)) await writeDurable(KEYS.outdoorWorkoutPhoto, null);
}

type WorkoutReview = { note: string; effort: number | null };
const emptyReview: WorkoutReview = { note: '', effort: null };

export function recordingReview(id: string): WorkoutReview {
  const review = read<(WorkoutReview & { recordingId: string }) | null>(KEYS.outdoorWorkoutReview, null);
  return review?.recordingId === id ? review : emptyReview;
}

export async function saveRecordingReview(id: string, review: WorkoutReview) {
  await writeDurable(KEYS.outdoorWorkoutReview, { recordingId: id, ...review });
}

export function clearRecordingReview() {
  return writeDurable(KEYS.outdoorWorkoutReview, null);
}

export function workoutEntry(state: Recording): Activity {
  const started = new Date(state.startedAt);
  const photoUri = recordingPhoto(state.id);
  const review = recordingReview(state.id);
  return {
    id: state.id,
    type: state.kind,
    name: state.title,
    date: toDateKey(started),
    durationSec: Math.max(1, Math.floor(state.elapsedMs / 1000)),
    distanceKm: state.hasFix ? state.meters / 1000 : null,
    elevationM: state.elevationM ?? null,
    note: review.note,
    effort: review.effort,
    at: started.toISOString(),
    source: 'live',
    ...(state.route && state.route.length > 1 ? { route: state.route } : {}),
    ...(photoUri ? { photoUri } : {}),
    ...(state.activeKcal != null && state.hasFix
      ? { activeKcal: Math.floor(state.activeKcal) }
      : {}),
  };
}

export function durationLabel(elapsedMs: number) {
  const seconds = Math.floor(elapsedMs / 1000);
  return [
    Math.floor(seconds / 3600),
    Math.floor(seconds / 60) % 60,
    seconds % 60,
  ]
    .map(part => String(part).padStart(2, '0'))
    .join(':');
}

export function goalLabel(goal: Goal) {
  if (goal.type === 'time') {
    const minutes = Math.floor(goal.value / 60);
    const seconds = goal.value % 60;
    return [minutes ? `${minutes} min` : '', seconds ? `${seconds} sec` : '']
      .filter(Boolean)
      .join(' ');
  }
  if (goal.type === 'calories') return `${goal.value} kcal`;
  if (goal.type === 'distance') return `${goal.value / 1000} km`;
  return 'Open goal';
}
