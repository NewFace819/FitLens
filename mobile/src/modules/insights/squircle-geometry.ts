/**
 * Continuous Superellipse / G2 Squircle geometry utilities for Skia & Reanimated worklets.
 * Precomputes unit paths once so per-frame animations perform zero trig math and only 1 C++ interpolate call.
 */
import { useEffect } from 'react';
import type { ImageSourcePropType } from 'react-native';
import {
  Skia,
  useImage,
  type SkImage,
  type SkPath,
  type SkPoint,
} from '@shopify/react-native-skia';

const SAMPLES_PER_QUADRANT = 8;

/**
 * Creates a closed Skia superellipse path centered at (cx, cy) with half-size r.
 * @param exponent 4.2 = crisp iOS squircle, 2.0 = true circle
 */
export function createSquircleSkPath(
  cx: number,
  cy: number,
  halfSize: number,
  exponent = 4.2,
): SkPath {
  'worklet';
  if (halfSize <= 0) return Skia.Path.Make();

  const p = Math.max(2, exponent);
  const invP = 2 / p;
  const totalPoints = SAMPLES_PER_QUADRANT * 4;
  const points: SkPoint[] = [];

  for (let i = 0; i < totalPoints; i++) {
    const theta = (i / totalPoints) * Math.PI * 2;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);

    const x = cx + halfSize * (cosT >= 0 ? 1 : -1) * Math.pow(Math.abs(cosT), invP);
    const y = cy + halfSize * (sinT >= 0 ? 1 : -1) * Math.pow(Math.abs(sinT), invP);
    points.push({ x, y });
  }

  return Skia.Path.Polygon(points, true);
}

/** Precomputed unit paths (radius = 1 centered at 0,0) with matching vertex counts for C++ path.interpolate(). */
export const UNIT_CIRCLE_PATH = createSquircleSkPath(0, 0, 1, 2.0);
export const UNIT_SQUIRCLE_PATH = createSquircleSkPath(0, 0, 1, 4.2);

/** Extracts a Skia-compatible `useImage` input from a React Native `ImageSourcePropType`. */
export function resolveSkiaImageSource(
  source: ImageSourcePropType | null | undefined,
): number | string | null {
  if (typeof source === 'number') return source;
  if (source && typeof source === 'object' && !Array.isArray(source) && 'uri' in source) {
    return typeof source.uri === 'string' && source.uri.length > 0 ? source.uri : null;
  }
  return null;
}

/** Stable string key for caching decoded Skia images by source. */
export function getPhotoSourceKey(
  source: ImageSourcePropType | null | undefined,
): string | null {
  const resolved = resolveSkiaImageSource(source);
  return resolved === null ? null : String(resolved);
}

/** Headless preloader component that decodes one Skia image once and reports it to parent state. */
export function SkiaPhotoPreloader({
  sourceKey,
  source,
  onReady,
}: {
  sourceKey: string;
  source: ImageSourcePropType;
  onReady: (key: string, image: SkImage) => void;
}) {
  const skImage = useImage(resolveSkiaImageSource(source));

  useEffect(() => {
    if (skImage) {
      onReady(sourceKey, skImage);
    }
  }, [skImage, sourceKey, onReady]);

  return null;
}
