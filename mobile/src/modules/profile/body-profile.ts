/** Optional local measurements, in metric units. No inferred value is saved. */
import { read, writeConfirmed, write } from '../../shared/storage';

export type BodySex = 'male' | 'female';
export type BodyProfile = {
  sex?: BodySex;
  birthYear?: number;
  heightCm?: number;
  weightKg?: number;
  stepLengthCm?: number;
};
export type BodyPatch = { [K in keyof BodyProfile]?: BodyProfile[K] | null };
export const BODY_PROFILE_KEY = 'fitlens.bodyProfile';
const BODY_MODEL_KEY = 'fitlens.insights.bodyModel';
export const yearNow = () => new Date().getFullYear();
export function validBodyValue(key: keyof BodyProfile, val: unknown): boolean {
  if (key === 'sex') return val === 'male' || val === 'female';
  if (typeof val !== 'number' || !Number.isFinite(val)) return false;
  if (key === 'birthYear')
    return Number.isInteger(val) && val >= yearNow() - 120 && val <= yearNow();
  if (key === 'heightCm') return val >= 50 && val <= 250;
  if (key === 'weightKg') return val >= 20 && val <= 400;
  return key === 'stepLengthCm' && val >= 20 && val <= 150;
}
export const BODY_KEYS = [
  'sex',
  'birthYear',
  'heightCm',
  'weightKg',
  'stepLengthCm',
] as const;
export function parseBodyProfile(raw: unknown): BodyProfile {
  if (!raw || typeof raw !== 'object') return {};
  const source = raw as Record<string, unknown>;
  return Object.fromEntries(
    BODY_KEYS.filter(key => validBodyValue(key, source[key])).map(key => [
      key,
      source[key],
    ]),
  ) as BodyProfile;
}
export function getBodyProfile(): BodyProfile {
  return read(BODY_PROFILE_KEY, {}, { parse: parseBodyProfile });
}
export async function saveBodyProfile(patch: BodyPatch): Promise<boolean> {
  if (
    Object.entries(patch).some(
      ([k, v]) =>
        !BODY_KEYS.includes(k as keyof BodyProfile) ||
        (v != null && !validBodyValue(k as keyof BodyProfile, v)),
    )
  )
    return false;
  return writeConfirmed(
    BODY_PROFILE_KEY,
    parseBodyProfile({ ...getBodyProfile(), ...patch }),
  );
}
export function bodyModel(): BodySex {
  const explicit = read<string | null>(BODY_MODEL_KEY, null);
  return explicit === 'male' || explicit === 'female'
    ? explicit
    : getBodyProfile().sex ?? 'male';
}
export function saveBodyModel(model: BodySex) {
  return write(BODY_MODEL_KEY, model);
}
export function stepLengthCm(profile: BodyProfile): number | null {
  return (
    profile.stepLengthCm ??
    (profile.heightCm
      ? profile.heightCm *
        (profile.sex === 'male'
          ? 0.415
          : profile.sex === 'female'
          ? 0.413
          : 0.414)
      : null)
  );
}
export function estimatedDistanceKm(
  steps: number,
  profile: BodyProfile,
): number | null {
  const length = stepLengthCm(profile);
  return length !== null && Number.isFinite(steps) && steps >= 0
    ? (steps * length) / 100000
    : null;
}
/** Mifflin-St Jeor adult resting energy estimate (not a calorie target or activity burn). Birth year gives approximate age. */
export function restingEnergyEstimate(profile: BodyProfile): number | null {
  const { sex, birthYear, heightCm, weightKg } = profile;
  if (!sex || !birthYear || !heightCm || !weightKg) return null;
  const age = yearNow() - birthYear;
  if (age < 20 || age > 78) return null;
  const kcal =
    10 * weightKg + 6.25 * heightCm - 5 * age + (sex === 'male' ? 5 : -161);
  return kcal > 0 ? Math.round(kcal) : null;
}
