/**
 * Local-only check-in photo helper — OWNER: Tu.
 * Bridges to the Android native FitLensCheckInPhoto module. Photos are stored
 * privately on this device (filesDir/checkin-photos) and never uploaded.
 */
import { NativeModules, PermissionsAndroid, Platform } from 'react-native';

export type CheckInSharePayload = {
  title: string;
  dateLabel: string;
  durationMin: number;
  setCount: number;
  exerciseCount: number;
  rpe: number;
  effortName: string;
  effortColor: string;
  headline: string;
  photoUri: string | null;
};

type NativePhotoModule = {
  takePhoto(): Promise<string | null>;
  pickPhoto(): Promise<string | null>;
  deletePhoto(uri: string): Promise<boolean>;
  shareCheckInCard?(payload: CheckInSharePayload): Promise<'facebook' | 'chooser'>;
};

const nativeModule = (): NativePhotoModule | null =>
  (NativeModules.FitLensCheckInPhoto as NativePhotoModule | undefined) ?? null;

export const hasCheckInPhoto = () => nativeModule() !== null;

/** Open the device camera to capture a local check-in photo. Returns `file://...` or null if cancelled. */
export async function takeCheckInPhoto(): Promise<string | null> {
  const mod = nativeModule();
  if (!mod) throw new Error('Photo capture is only available in the Android app.');
  if (Platform.OS === 'android') {
    const granted = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.CAMERA, {
      title: 'Camera for check-in photo',
      message: 'Take an optional check-in photo. It stays private on this device.',
      buttonPositive: 'Continue',
      buttonNegative: 'Not now',
    });
    if (granted !== PermissionsAndroid.RESULTS.GRANTED) return null;
  }
  return mod.takePhoto();
}

/** Pick an existing photo from the device gallery and copy it into local app storage. */
export async function pickCheckInPhoto(): Promise<string | null> {
  const mod = nativeModule();
  if (!mod) throw new Error('Photo picker is only available in the Android app.');
  return mod.pickPhoto();
}

/** Best-effort cleanup for a removed/replaced local check-in photo. */
export async function deleteCheckInPhoto(uri: string | null | undefined): Promise<void> {
  if (!uri) return;
  try {
    await nativeModule()?.deletePhoto(uri);
  } catch {
    // Ignore cleanup errors; missing files are harmless.
  }
}

/**
 * Render a FitLens-branded Check-in card PNG (with FitLens logo + optional photo)
 * and open Facebook (or Android Share Sheet fallback) to share it.
 */
export async function shareCheckInToFacebook(
  payload: CheckInSharePayload,
): Promise<'facebook' | 'chooser'> {
  const mod = nativeModule();
  if (!mod?.shareCheckInCard) {
    throw new Error('Sharing is only available in the Android app.');
  }
  return mod.shareCheckInCard(payload);
}
