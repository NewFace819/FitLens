import { keys, ramp, smooth } from './yearly-intro-motion';

export const MEMORY_STORIES = {
  first: { start: 499, hold: 613 },
  second: { start: 613, hold: 647, durationFrames: 12 },
  exit: 663,
} as const;

const FIRST_STORY_FOCUSED = 573;
const SECOND_STORY_FOCUSED = MEMORY_STORIES.second.start + 15;

export function annualTrackFill(frame: number, distanceShare: number, lane: number, largestShare = 1) {
  'worklet';
  const start = FIRST_STORY_FOCUSED + Math.min(lane, 2);
  const duration = 8 + 32 * (distanceShare / largestShare) ** 1.05;
  const progress = ramp(frame, start, Math.min(start + duration, MEMORY_STORIES.first.hold));
  return distanceShare * (1 - (1 - progress) ** 1.65);
}

export function annualStoryReveal(frame: number, index: number) {
  'worklet';
  return index === 0 ? smooth(ramp(frame, FIRST_STORY_FOCUSED, FIRST_STORY_FOCUSED + 7))
    : smooth(ramp(frame, SECOND_STORY_FOCUSED, MEMORY_STORIES.second.hold));
}

export function memoryStoryPose(frame: number, index: number, paired: boolean) {
  'worklet';
  const enterAt = 543 + 4 * index;
  const rise = smooth(ramp(frame, enterAt, enterAt + 13));
  const firstFocus = keys(frame, [562, 564, 567, 570, FIRST_STORY_FOCUSED], [0, 0.16, 0.59, 0.92, 1]);
  const secondStart = MEMORY_STORIES.second.start;
  const secondFocus = paired
    ? keys(frame, [secondStart, secondStart + 3, secondStart + 6, secondStart + 10, SECOND_STORY_FOCUSED], [0, 0.17, 0.52, 0.88, 1])
    : 0;
  const exit = smooth(ramp(frame, 650, MEMORY_STORIES.exit));
  const lane = index === 0 ? -0.228 : 0.228;
  const x = !paired ? 0 : index === 0
    ? lane * (1 - firstFocus) - 0.85 * secondFocus
    : (lane + 0.58 * firstFocus) * (1 - secondFocus);
  return {
    x: x - 0.54 * exit,
    y: 0.84 * (1 - rise) + 0.12 * exit,
    opacity: ramp(frame, enterAt, enterAt + 4) * (1 - exit),
    focus: index === 0 ? firstFocus * (1 - secondFocus) : secondFocus,
    retreat: !paired ? 0 : index === 0 ? secondFocus : firstFocus * (1 - secondFocus),
  };
}

export const MOMENTS = {
  collageCopy: 680,
  collageRight: 683,
  collageLeft: 685,
  colorIn: 687,
  colorOut: 712,
  firstLineUp: 712,
  secondLineUp: 715,
  end: 720,
} as const;

export function momentCollageUp(frame: number, starts: number) {
  'worklet';
  const progress = ramp(frame, starts, MOMENTS.end);
  return progress * progress;
}

export const PORTRAIT_COLLAGE = {
  leftTop: 0.34,
  rightTop: 0.24,
  tileHeight: 0.235,
  gap: 0.025,
  lift: 0.1,
} as const;

export const RIGHT_COLLAGE_TILE_HEIGHTS = [0.85, 1, 0.67] as const;

export function collageCaptionLead(frame: number) {
  'worklet';
  return keys(
    frame,
    [
      MOMENTS.firstLineUp - 1,
      MOMENTS.firstLineUp,
      MOMENTS.secondLineUp,
      MOMENTS.end,
    ],
    [0, 0.002, 0.008, 0],
  );
}

// Keep the crop fixed while the story changes scale.
export function photoCoverBounds(
  width: number,
  height: number,
  sourceWidth: number,
  sourceHeight: number,
  focusY = 0.5,
) {
  const scale = Math.max(width / sourceWidth, height / sourceHeight);
  const scaledWidth = sourceWidth * scale;
  const scaledHeight = sourceHeight * scale;
  return {
    position: 'absolute' as const,
    width: scaledWidth,
    height: scaledHeight,
    left: (width - scaledWidth) / 2,
    top: Math.min(0, Math.max(height - scaledHeight, height / 2 - scaledHeight * focusY)),
  };
}
