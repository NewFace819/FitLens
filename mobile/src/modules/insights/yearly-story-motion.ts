import { easeOut, keys, noise, ramp, smooth } from './yearly-intro-motion';
import { MEMORY_STORIES } from './yearly-moments-motion';

export const STORY = {
  pullThrough: 247,
  photoEntry: 252,
  oldCopyEnd: 254,
  photoCopy: 255,
  foregroundSweep: 276,
  memoryEnd: 294,
  firstWord: 299,
  secondWord: 303,
  thirdWord: 307,
  rewrite: 324,
  birthPhoto: 332,
  collapse: 354,
  small: 359,
  smallPhoto: 370,
  grow: 386,
  growPop: 399,
  wall: 417,
  count: 426,
  countLabel: 427,
  countStop: 450,
  suffixFirst: 468,
  suffixLast: 472,
  end: 480,
} as const;

export const OPENING = {
  days: 455,
  activityMix: 469,
  activityMixSettled: 486,
  personality: 515,
  memory: 583,
  memorySettled: 620,
  memoryExit: 673,
  memoryGone: 696,
} as const;

const WALL_HIDDEN = 599;
export const WALL_FRAMES = { start: STORY.wall, end: WALL_HIDDEN } as const;

export const OPENING_CHECKPOINTS = {
  activities: { start: 266, hold: 361 },
  habit: { start: 390, hold: 470 },
  memory: { start: 482, hold: 596 },
} as const;

export function openingLayout(width: number, height: number) {
  const unit = Math.min(width, height, 430);
  return { unit, copyWidth: unit * 0.69, cardWidth: unit * 0.735 };
}

export function wallPresence(frame: number, hasHabit: boolean) {
  'worklet';
  const counter = 1 - 0.36 * smooth(ramp(frame, 433, 469));
  const habit = hasHabit ? 0.19 * smooth(ramp(frame, 496, 539)) : 0;
  const memory = keys(frame, [OPENING.memory, 588, WALL_HIDDEN], [1, 0.65, 0]);
  return (counter - habit) * memory;
}

export function habitCardAngles(frame: number) {
  'worklet';
  const times = [OPENING.personality - 2, OPENING.personality + 4, OPENING.personality + 9, 575, OPENING.memory];
  return {
    roll: keys(frame, times, [-13, -3, 4.5, 4.5, 11]),
    yaw: keys(frame, times, [27, -8, -11, -11, -23]),
    pitch: keys(frame, times, [12, 4, 5, 5, 1]),
  };
}

// Retain the authored motion and 30-second handoff. Trade the long text lead-in
// for reading time after the photo wall lands.
export function openingStoryFrame(playbackFrame: number) {
  'worklet';
  if (playbackFrame >= 720) return playbackFrame;
  return keys(
    playbackFrame,
    [0, 24, 39, 103, 133, 172, 206, 266, 278, 302, 402, 496, 545, 652, 692, 720],
    [0, 46, 71, 165, 199, 247, 294, 417, 426, 450, OPENING.personality,
      OPENING.memory, OPENING.memorySettled, OPENING.memoryExit, OPENING.memoryGone, 720],
  );
}

// Stretch the opening copy, logo, scroll and word reveal. The intervening
// photo entries, flips and the count keep their original playback distances.
const OPENING_DURATION = 222;
const OPENING_EXTRA = 20;
const OPENING_PLAYBACK = [0, 24, 39, 58, 81, 103, 132, 206, OPENING_DURATION];
const OPENING_ELAPSED = [0, 29, 46, 65, 92, 114, 148, 222, OPENING_DURATION + OPENING_EXTRA];

function annualStoryGap(storyCount: number) {
  'worklet';
  return storyCount === 0
    ? [MEMORY_STORIES.first.start, MEMORY_STORIES.exit, 12] as const
    : [MEMORY_STORIES.first.hold, MEMORY_STORIES.second.hold, 3] as const;
}

export function recapElapsedFrame(playbackFrame: number, annualStoryCount = 2) {
  if (playbackFrame < OPENING_DURATION) return keys(playbackFrame, OPENING_PLAYBACK, OPENING_ELAPSED);
  const standard = playbackFrame + OPENING_EXTRA;
  if (annualStoryCount >= 2) return standard;

  const [start, end, framesKept] = annualStoryGap(annualStoryCount);
  return standard - ramp(playbackFrame, start, end) * (end - start - framesKept);
}

export function recapPlaybackFrame(elapsedFrame: number, annualStoryCount = 2) {
  'worklet';
  if (elapsedFrame < OPENING_DURATION + OPENING_EXTRA) return keys(elapsedFrame, OPENING_ELAPSED, OPENING_PLAYBACK);
  const standard = elapsedFrame - OPENING_EXTRA;
  if (annualStoryCount >= 2) return standard;

  const [start, end, framesKept] = annualStoryGap(annualStoryCount);
  return standard + ramp(standard, start, start + framesKept) * (end - start - framesKept);
}

export function closingZoom(frame: number) {
  'worklet';
  return keys(
    frame,
    [240, 246, 248, 249, 250, 251, 252, 253, 254],
    [1, 1.035, 1.24, 1.46, 2.45, 4.1, 7.9, 12.8, 16],
  );
}

export function recallExit(frame: number) {
  'worklet';
  return keys(
    frame,
    [274, 278, 282, 286, 288, 291, 294],
    [0, 0.02, 0.08, 0.23, 0.35, 0.57, 1.04],
  );
}

// The moving icon and text mask use the same horizontal position.
export function aperturePosition(frame: number) {
  'worklet';
  return keys(
    frame,
    [306, 312, 317, 322, 324, 331, 336, 342, 346],
    [-0.062, 0.012, 0.089, 0.22, 0.28, 0.59, 0.81, 0.96, 1.08],
  );
}

export function activityCountAt(frame: number, total: number) {
  'worklet';
  const progress = ramp(Math.floor(frame), STORY.count, STORY.countStop - 1);
  if (frame >= STORY.countStop) return total;
  const value = Math.round(total * (0.2 + 0.799 * progress));
  return Math.max(0, Math.min(total - 1, value));
}

export function wallTiles(width: number, height: number) {
  const portrait = height > width;
  const columns = portrait ? 22 : 43;
  const rows = portrait ? 38 : 24;
  const { unit } = openingLayout(width, height);
  const ax = unit * 0.348;
  const ay = unit * 0.128;
  const leadRow = Math.floor((0.5 - ay / (height * 1.05)) * rows - 0.5);
  return Array.from({ length: columns * rows }, (_, index) => {
    const row = Math.floor(index / columns);
    const col = index % columns;
    const u = ((col + 0.5) / columns) * 2 - 1;
    const v = ((row + 0.5) / rows) * 2 - 1;
    const x = u * width * 0.525;
    const y = v * height * 0.525;
    const separation =
      (1 - smooth(ramp(Math.abs(x), unit * 0.33, unit * 0.46))) *
      (1 - smooth(ramp(Math.abs(y), unit * 0.19, unit * 0.48)));
    const sideRoom =
      (1 - smooth(ramp(Math.abs(x), unit * 0.38, unit * 0.48))) *
      (1 - smooth(ramp(Math.abs(y), unit * 0.25, unit * 0.46)));
    const reach = Math.max(Math.abs(x) / ax, Math.abs(y) / ay) - 1;
    // A sparse pair of rows starts the expansion; the rest of the wall catches up.
    const lead =
      (row === leadRow || row === rows - 1 - leadRow) &&
      col % (portrait ? 3 : 4) === 1;
    const spread = Math.min(
      1,
      Math.max(0, reach) * (portrait ? 0.19 : 0.26) + Math.abs(u) ** 1.6 * 0.46,
    );
    const start = lead
      ? STORY.wall + Math.abs(u) * 6 + noise(index + 7) * 1.2
      : 423 + spread * 18 + noise(index + 7) * 1.8;
    const density = noise(index + 237);
    const edge = Math.max(Math.abs(u), Math.abs(v));
    return {
      x,
      y,
      start,
      u,
      v,
      index,
      lead,
      separation,
      sideRoom,
      near: noise(index + 57) > 0.981 && (Math.abs(x) > unit * 0.385 || Math.abs(y) > unit * 0.265),
      density,
      edgeScale: 1 - 0.45 * smooth(ramp(edge, 0.76, 1)),
      curve: v * u ** 2,
      initialRotation: u * v * 0.43 + (density - 0.5) * 0.42,
    };
  }).filter(({ x, y, u, v }) => {
    const inner = Math.abs(y) < ay * (1 - smooth(ramp(Math.abs(x), ax * 0.76, ax)));
    return !inner && Math.abs(u) ** 6 + Math.abs(v) ** 6 < 1.68;
  });
}

export function wallOpeningOffset(frame: number, unit: number, hasHabit: boolean, hasMix = false) {
  'worklet';
  const countSpace = unit * 0.069 * smooth(ramp(frame, STORY.count - 4, OPENING.days + 15));
  const habitSpace = hasHabit
    ? unit * 0.16 * smooth(ramp(frame, 496, 536)) * (1 - smooth(ramp(frame, 565, 595)))
    : 0;
  const mixSpace = hasMix
    ? unit * 0.107 * smooth(ramp(frame, OPENING.days, OPENING.activityMixSettled)) *
      (1 - smooth(ramp(frame, 491, hasHabit ? 529 : OPENING.memory)))
    : 0;
  return countSpace + habitSpace + mixSpace;
}

export function featuredWallTile(tiles: ReturnType<typeof wallTiles>) {
  const targetX = 0.46;
  const targetY = 0.4;
  return tiles.reduce((closest, tile) => {
    const distance = (tile.u - targetX) ** 2 + (tile.v - targetY) ** 2;
    const best = (closest.u - targetX) ** 2 + (closest.v - targetY) ** 2;
    return distance < best ? tile : closest;
  });
}

export function wallFramePose(frame: number, width: number, height: number, opening: number) {
  'worklet';
  const settle = smooth(ramp(frame, 425, 449));
  return {
    frame, width, height, opening, settle,
    wobble: frame * 0.075,
    gap: Math.min(width / (height > width ? 22 : 43), height / (height > width ? 38 : 24)),
    open: smooth(ramp(opening, 0, Math.min(width, height, 430) * 0.23)),
  };
}

export function wallTilePoseAt(
  tile: ReturnType<typeof wallTiles>[number],
  { frame, width, height, opening, settle, wobble, gap, open }: ReturnType<typeof wallFramePose>,
) {
  'worklet';
  const grow = easeOut(ramp(frame, tile.start, tile.start + 7));
  if (grow === 0) return [0, 0, 0, 0];
  const drift = Math.sin(wobble + tile.index * 0.84);
  const x = width / 2 + tile.x * (0.79 + 0.21 * settle) + drift * settle * 0.85 +
    Math.sign(tile.u) * tile.sideRoom * opening * 0.19;
  const y =
    height / 2 +
    tile.y * (0.73 + 0.27 * settle) +
    (1 - settle) * tile.curve * height * 0.14 +
    Math.sign(tile.v) * tile.separation * opening;
  const leadSize = tile.lead ? 1 + (1 - settle) * 1.55 : 1;
  const inForeground = tile.near ? 1 + (1 - settle) * 0.5 : 1;
  const centerFade = 1 - tile.separation * open * 0.66;
  const size =
    gap *
    grow *
    leadSize *
    (0.74 + tile.density * 0.23) *
    tile.edgeScale *
    (1 + (1 - settle) * (1 - Math.abs(tile.u)) * 0.5) * inForeground * centerFade;
  const rotation =
    (1 - settle) * tile.initialRotation +
    (tile.near ? drift * settle * 0.06 : 0);
  return [x, y, size, rotation];
}

export function wallTilePose(
  frame: number,
  tile: ReturnType<typeof wallTiles>[number],
  width: number,
  height: number,
  opening = wallOpeningOffset(frame, Math.min(width, height, 430), true),
) {
  'worklet';
  return wallTilePoseAt(tile, wallFramePose(frame, width, height, opening));
}
