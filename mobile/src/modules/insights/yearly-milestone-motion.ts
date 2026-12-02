import { CODA } from './yearly-coda-motion';
import { keys, ramp } from './yearly-intro-motion';
import { JOURNAL } from './yearly-journal-motion';

export const MILESTONES = { cover: 0, open: 10, next: 8, exit: 8, peek: 3 } as const;
const TILTS = [-27, 15, -19, 16, -12];
const PUSH = [0, 1, 2, 3, 5, 7, MILESTONES.next];

export function milestoneHold(index: number) {
  'worklet';
  return MILESTONES.open + index * MILESTONES.next;
}

export function milestoneTiming(start: number, count: number) {
  const checkpoints = count ? [
    { start: start - (JOURNAL.end - JOURNAL.preview), hold: start },
    ...Array.from({ length: count }, (_, index) => ({
      start: start + (index ? milestoneHold(index - 1) : MILESTONES.cover),
      hold: start + milestoneHold(index),
    })),
  ] : [];
  const celebration = start + (count ? milestoneHold(count - 1) + MILESTONES.exit : 0);
  return { checkpoints, celebration, finish: celebration + CODA.end - CODA.celebration };
}

export function milestoneClosingFrame(frame: number, celebration: number) {
  'worklet';
  return frame < celebration ? JOURNAL.end : CODA.celebration + frame - celebration;
}

export function milestoneLayout(width: number, height: number, unit: number) {
  const cardWidth = Math.min(width * (height > width ? 0.79 : 0.51), height * 0.67);
  const cardHeight = Math.min(cardWidth * (height > width ? 1.60 : 1.35), height * 0.67);
  const coverWidth = unit * 0.28;
  const cardTop = height * 0.46 - cardHeight / 2;
  return { cardWidth, cardHeight, cardTop, coverWidth,
    coverY: height * 0.47 + coverWidth * 0.05 - (cardTop + cardHeight / 2) };
}

export function milestoneCardPose(frame: number, index: number, final: boolean, width: number, height: number, base: number, coverY: number) {
  'worklet';
  const hold = milestoneHold(index);
  const arrived = index ? milestoneHold(index - 1) : MILESTONES.cover;
  if (frame >= hold) {
    const t = frame - hold;
    const tilt = TILTS[index];
    const duration = final ? MILESTONES.exit : MILESTONES.next;
    const growth = keys(t, PUSH, [0, 0.12, 0.29, 0.52, 0.86, 0.99, 1]);
    return {
      x: Math.sign(tilt) * width * 0.85 * growth,
      y: -height * 0.18 * growth,
      scale: 1 + 1.44 * growth,
      tilt: tilt * growth,
      opacity: 1 - ramp(t, duration - 3, duration),
      caption: 1 - ramp(t, 0, 2),
      zIndex: index + 2,
    };
  }
  if (!index) {
    const push = keys(frame, [0, 1, 3, 5, 7, 9, MILESTONES.open], [0, 0.045, 0.30, 0.68, 0.90, 0.985, 1]);
    return {
      x: 0, y: coverY * (1 - push),
      scale: base + (1 - base) * push,
      tilt: -7 * (1 - ramp(frame, 4, 9)),
      opacity: 1, caption: ramp(frame, 6, MILESTONES.open), zIndex: 2,
    };
  }
  const t = frame - arrived;
  const tilt = TILTS[index];
  const travel = keys(t, PUSH, [1, 0.88, 0.71, 0.50, 0.16, 0.025, 0]);
  return {
    x: Math.sign(tilt) * width * 0.16 * travel,
    y: height * 0.095 * travel,
    scale: keys(t, PUSH, [0.66, 0.69, 0.75, 0.83, 0.94, 0.99, 1]),
    tilt: tilt * keys(t, PUSH, [0.35, 0.78, 1, 0.74, 0.30, 0.06, 0]),
    opacity: ramp(t, -MILESTONES.peek, -1), caption: ramp(t, 5, MILESTONES.next), zIndex: t >= 1 ? index + 2 : 1,
  };
}
