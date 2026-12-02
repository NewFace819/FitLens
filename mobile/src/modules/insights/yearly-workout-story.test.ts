import type { HistoryEntry } from '../history/history-model';
import { JOURNAL } from './yearly-journal-motion';
import { summarizeYearlyWorkouts, trainingVolumeComparison, WORKOUT_STORY, workoutStoryTiming } from './yearly-workout-story';
import { workoutChatLayout, workoutChatScroll, workoutChatTypedCount, workoutChatZoom } from './yearly-workout-chat-motion';
import { firstWorkoutCardPose, incomingWorkoutCardPose, outgoingWorkoutCardPose } from './yearly-workout-card-motion';

function workout(date: string, exerciseId: string, kg: number): HistoryEntry {
  return {
    id: date, date, workoutId: 'test', sessionId: null, durationSec: 1800, stoppedByPain: false,
    sets: Array.from({ length: 4 }, () => ({ exerciseId, kg, reps: 8 })),
  };
}

it('uses the workout logs for monthly volume, sets and mapped muscle groups', () => {
  const story = summarizeYearlyWorkouts([
    workout('2026-01-02', 'bench-press', 40), workout('2026-02-02', 'bench-press', 45),
    workout('2026-08-03', 'goblet-squat', 20), workout('2026-09-03', 'goblet-squat', 25),
    workout('2025-10-02', 'bench-press', 100),
  ], 2026);
  expect(story.cards).toEqual(['volume', 'sets', 'focus', 'halves']);
  expect(story.summary).toMatchObject({ sets: 16, volumeKg: 4160 });
  expect(story.topExercises.map(({ count }) => count)).toEqual([2, 2]);
  expect(trainingVolumeComparison(5210)).toBe('About 3.5 small cars');
  expect(trainingVolumeComparison(1500)).toBe('About 1 small car');
  expect(trainingVolumeComparison(750)).toBe('About 50% of a small car');
  expect(story.reps).toBe(128);
  expect(story.months[0]).toBe(1280);
  expect(story.months[8]).toBe(800);
  expect(story.halves.map(half => half.mappedSets)).toEqual([8, 8]);
  expect(summarizeYearlyWorkouts([], 2026).cards).toEqual([]);
});

it('starts directly after the activity chapters and resumes the year cover after the last workout', () => {
  const activityEnd = 1023;
  const inserted = 304;
  const timing = workoutStoryTiming(activityEnd, inserted, 3);
  expect(timing.offset + JOURNAL.panelIn).toBe(activityEnd + 1);
  expect(timing.checkpoints.slice(1).map(cue => cue.start)).toEqual(timing.checkpoints.slice(0, -1).map(cue => cue.hold));
  expect(timing.end - timing.delta - inserted).toBe(JOURNAL.title - 1);
});

it('holds the camera through typing, then scrolls the pane as the first preview arrives', () => {
  const questionLength = 63;
  expect(workoutChatZoom(1023)).toBe(0);
  expect(workoutChatZoom(1029)).toBeGreaterThan(0.8);
  expect(workoutChatZoom(1043)).toBe(1);
  expect(workoutChatTypedCount(1043, questionLength)).toBe(0);
  expect(workoutChatTypedCount(1059, questionLength)).toBe(questionLength);
  expect(workoutChatZoom(1078)).toBe(1);
  expect(workoutChatZoom(1088)).toBe(0);
  expect(workoutChatScroll(1088)).toBe(0);
  expect(workoutChatScroll(JOURNAL.photoRight + 9)).toBeGreaterThan(0.45);
  const layout = workoutChatLayout(360, 800);
  expect(layout.maxZoom * layout.panelWidth).toBeLessThan(360);
  expect(layout.galleryTop - layout.panelHeight * workoutChatScroll(JOURNAL.galleryRest)).toBeGreaterThan(layout.promptTop - layout.panelHeight * workoutChatScroll(JOURNAL.galleryRest));
});

it('pushes into the first workout while the cover is still moving', () => {
  const pose = (frame: number) => firstWorkoutCardPose(frame, 0.24, -76, -149);
  expect(pose(0)).toMatchObject({ x: -76, y: -149, scale: 0.24 });
  expect(pose(6).x).toBeLessThan(0);
  expect(pose(8).scale).toBeGreaterThan(0.56);
  expect(pose(12).rotation).toBeLessThan(-8);
  expect(pose(16).scale).toBeGreaterThan(pose(12).scale);
  expect(pose(WORKOUT_STORY.focusFrames)).toMatchObject({ x: 0, y: 0, scale: 1, rotation: 0 });
});

it('layers the incoming workout card over the outgoing card before the next reading stop', () => {
  const incoming = incomingWorkoutCardPose(3, 360, 800, 1);
  const outgoing = outgoingWorkoutCardPose(3, 360, 800, 0.24);
  expect(incomingWorkoutCardPose(1, 360, 800, 1).opacity).toBeGreaterThan(0);
  expect(incoming.opacity).toBe(1);
  expect(outgoing.opacity).toBe(1);
  expect(incoming.x).toBeGreaterThan(0);
  expect(outgoing.x).toBeLessThan(0);
  expect(outgoing.scale).toBeLessThan(1);
  expect(incomingWorkoutCardPose(WORKOUT_STORY.stepFrames, 360, 800, 1))
    .toMatchObject({ x: 0, y: 0, scale: 1, rotation: 0 });
  expect(outgoingWorkoutCardPose(WORKOUT_STORY.exitFrames, 360, 800, 0.24).opacity).toBe(0);
});
