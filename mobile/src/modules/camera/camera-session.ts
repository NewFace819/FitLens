import { SquatCounter, type Landmark } from './rep-counter';
import {
  getCameraExercise,
  measureExercise,
  type CameraExercise,
  type TrackingSide,
} from './exercise-profiles';
import { MovementCounter } from './movement-counter';
export { supportsSquat, supportsCameraExercise } from './exercise-profiles';
export type PoseFrame = {
  tMs: number;
  width: number;
  height: number;
  /** Extra clockwise degrees applied beyond display rotation so MediaPipe sees gravity-upright frames. */
  rotation?: number;
  landmarks: Landmark[];
};

/** Map normalized landmark coordinates from the gravity-upright bitmap back onto the display preview. */
export function unrotateLandmark(
  x: number,
  y: number,
  rotation = 0,
): { x: number; y: number } {
  const deg = ((rotation % 360) + 360) % 360;
  if (deg === 90) return { x: y, y: 1 - x };
  if (deg === 180) return { x: 1 - x, y: 1 - y };
  if (deg === 270) return { x: 1 - y, y: x };
  return { x, y };
}
export type CameraSnapshot = {
  reps: number;
  angle: number | null;
  isDown: boolean;
  visible: boolean;
  ready: boolean;
};
/** State owned by this camera session only. Pauses never complete a half-rep. */
export class CameraSession {
  private readonly exercise: CameraExercise | null;
  private counter: SquatCounter | MovementCounter;
  private side: TrackingSide | null = null;
  constructor(exerciseId = 'squat') {
    this.exercise = getCameraExercise(exerciseId);
    this.counter = this.createCounter();
  }
  private createCounter() {
    return this.exercise && this.exercise.id !== 'squat'
      ? new MovementCounter(this.exercise)
      : new SquatCounter();
  }
  private carried = 0;
  private running = false;
  private epoch: number | null = null;
  private lastT = -1;
  private latest: CameraSnapshot = {
    reps: 0,
    angle: null,
    isDown: false,
    visible: false,
    ready: false,
  };
  start() {
    this.counter = this.createCounter();
    this.side = null;
    this.carried = 0;
    this.running = true;
    this.epoch = null;
    this.lastT = -1;
    this.latest = {
      reps: 0,
      angle: null,
      isDown: false,
      visible: false,
      ready: false,
    };
    return this.snapshot();
  }
  pause() {
    this.carried += this.counter.reps;
    this.counter = this.createCounter();
    this.side = null;
    this.running = false;
    this.latest = { ...this.latest, reps: this.carried, isDown: false };
    return this.snapshot();
  }
  resume() {
    this.counter = this.createCounter();
    this.side = null;
    this.running = true;
    this.epoch = null;
    this.lastT = -1;
    return this.snapshot();
  }
  frame(frame: PoseFrame): CameraSnapshot {
    if (
      !Number.isFinite(frame.tMs) ||
      frame.tMs <= this.lastT ||
      !Number.isFinite(frame.width) ||
      !Number.isFinite(frame.height) ||
      frame.width <= 0 ||
      frame.height <= 0 ||
      !Array.isArray(frame.landmarks)
    )
      return this.snapshot();
    this.lastT = frame.tMs;
    const points = frame.landmarks.map(point =>
      point &&
      Number.isFinite(point.x) &&
      Number.isFinite(point.y) &&
      point.x >= 0 &&
      point.x <= 1 &&
      point.y >= 0 &&
      point.y <= 1
        ? point
        : { x: 0, y: 0, visibility: 0 },
    );
    const measurement = this.exercise
      ? measureExercise(
          this.exercise,
          points,
          frame.width,
          frame.height,
          this.side,
        )
      : null;
    if (measurement && this.side !== null && this.side !== measurement.side) {
      this.carried += this.counter.reps;
      this.counter = this.createCounter();
      this.epoch = null;
    }
    if (measurement) this.side = measurement.side;
    if (this.epoch === null) this.epoch = frame.tMs;
    const angles = measurement?.angles ?? null;
    const angle = this.running
      ? this.counter instanceof SquatCounter
        ? this.counter.update(frame.tMs - this.epoch, angles?.[0] ?? null)
        : this.counter.update(frame.tMs - this.epoch, angles)
      : angles
      ? angles.reduce((sum, a) => sum + a, 0) / angles.length
      : null;
    this.latest = {
      reps: this.carried + this.counter.reps,
      angle,
      isDown: this.running && this.counter.isDown,
      visible: measurement !== null,
      ready:
        this.counter instanceof MovementCounter
          ? this.counter.ready
          : measurement !== null,
    };
    return this.snapshot();
  }
  snapshot() {
    return { ...this.latest };
  }
}
