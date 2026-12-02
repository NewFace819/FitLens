import { keys, ramp } from './yearly-intro-motion';
import { WORKOUT_STORY } from './yearly-workout-story';

const COVER_FRAMES = [0, 1, 2, 4, 6, 8];
const PUSH_FRAMES = [4, 6, 8, 11, 14, 17, WORKOUT_STORY.focusFrames];
const SWITCH_FRAMES = [0, 1, 2, 3, 4, 6, 8, WORKOUT_STORY.stepFrames];

export function workoutCoverProgress(elapsed: number) {
  'worklet';
  return keys(elapsed, COVER_FRAMES, [0, 0.18, 0.42, 0.66, 0.9, 1]);
}

export function firstWorkoutCardPose(elapsed: number, restScale: number, restX: number, restY: number) {
  'worklet';
  const cover = workoutCoverProgress(elapsed);
  const coverScale = restScale + (0.56 - restScale) * cover;
  const push = keys(elapsed, PUSH_FRAMES, [0, 0.08, 0.23, 0.54, 0.82, 0.98, 1]);
  return {
    opacity: 1,
    x: restX - restX * cover,
    y: restY - restY * cover,
    scale: coverScale + (1 - coverScale) * push,
    rotation: keys(elapsed, [0, 3, 8, 12, 16, WORKOUT_STORY.focusFrames], [0, -4, -8, -10, -3, 0]),
  };
}

export function incomingWorkoutCardPose(elapsed: number, width: number, height: number, index: number) {
  'worklet';
  return {
    opacity: ramp(elapsed, 0, 2),
    x: width * keys(elapsed, SWITCH_FRAMES, [0.37, 0.35, 0.29, 0.21, 0.125, 0.035, 0, 0]),
    y: height * keys(elapsed, SWITCH_FRAMES, [0.15, 0.15, 0.114, 0.077, 0.044, 0.01, 0, 0]),
    scale: keys(elapsed, SWITCH_FRAMES, [0.32, 0.39, 0.49, 0.63, 0.77, 0.94, 0.995, 1]),
    rotation: (index % 2 ? 1 : -1) * keys(elapsed, SWITCH_FRAMES, [12, 12, 11, 9, 6, 3, 1, 0]),
  };
}

export function outgoingWorkoutCardPose(elapsed: number, width: number, height: number, restScale: number) {
  'worklet';
  const shrink = keys(elapsed, SWITCH_FRAMES, [0, 0.14, 0.25, 0.39, 0.55, 0.8, 0.97, 1]);
  const slide = keys(elapsed, SWITCH_FRAMES, [0, 0.04, 0.105, 0.21, 0.37, 0.69, 0.9, 1]);
  return {
    opacity: 1 - ramp(elapsed, 5, WORKOUT_STORY.exitFrames - 1),
    x: -width * 0.82 * slide,
    y: -height * 0.15 * shrink,
    scale: 1 + (restScale - 1) * shrink,
    rotation: -9 * slide,
  };
}
