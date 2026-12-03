/**
 * Offline background music bridge for Yearly Recap.
 * Track: "Carefree" by Kevin MacLeod (incompetech.com)
 * License: Creative Commons: By Attribution 4.0 License (http://creativecommons.org/licenses/by/4.0/)
 */
import { NativeModules } from 'react-native';

export const RECAP_MUSIC_CREDIT =
  'Music: "Carefree" by Kevin MacLeod (incompetech.com) · CC BY 4.0';

type NativeRecapAudio = {
  play?: () => void;
  stop?: () => void;
  setMuted?: (muted: boolean) => void;
};

const nativeAudio = (): NativeRecapAudio | null =>
  (NativeModules.FitLensRecapAudio as NativeRecapAudio | undefined) ?? null;

export function playRecapMusic(): void {
  try {
    nativeAudio()?.play?.();
  } catch {
    // Ignore on non-Android / test environments
  }
}

export function stopRecapMusic(): void {
  try {
    nativeAudio()?.stop?.();
  } catch {
    // Ignore
  }
}

export function setRecapMusicMuted(muted: boolean): void {
  try {
    nativeAudio()?.setMuted?.(muted);
  } catch {
    // Ignore
  }
}
