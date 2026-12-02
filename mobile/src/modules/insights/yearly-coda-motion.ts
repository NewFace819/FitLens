import { ramp } from './yearly-intro-motion';

// Zero-based frames on the 24 fps reference timeline.
export const CODA = {
  celebration: 1669,
  celebrationCopy: 1678,
  gallery: 1706,
  blueCard: 1720,
  greenCard: 1749,
  galleryOut: 1791,
  badge: 1799,
  galleryGone: 1811,
  badgePhotos: 1829,
  confetti: 1849,
  badgePhotosOut: 1902,
  markAlone: 1918,
  wordmark: 1931,
  wordmarkSettle: 1937,
  end: 1998,
} as const;

const GALLERY_END_FRAME = 1804;
const GALLERY_DISTANCE = 4.91;
const INITIAL_SPEED = 0.45;
const ACCELERATION = 1 - INITIAL_SPEED;

export function codaGalleryTravel(frame: number) {
  'worklet';
  const progress = ramp(frame, CODA.gallery, GALLERY_END_FRAME);
  return GALLERY_DISTANCE * progress * (INITIAL_SPEED + ACCELERATION * progress);
}

export function codaGalleryRevealFrame(x: number) {
  const distance = Math.max(0, x - 0.42) / GALLERY_DISTANCE;
  const progress = (Math.sqrt(INITIAL_SPEED ** 2 + 4 * ACCELERATION * distance) - INITIAL_SPEED) / (2 * ACCELERATION);
  return CODA.gallery + Math.round((GALLERY_END_FRAME - CODA.gallery) * progress);
}

export function codaBadgeFill(frame: number) {
  'worklet';
  return (
    ramp(frame, CODA.badgePhotos - 1, 1833) *
    (1 - ramp(frame, CODA.badgePhotosOut, 1905))
  );
}
