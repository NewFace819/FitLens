import type { CameraExercise } from './exercise-profiles';
const median = (values: number[]) => {
  const a = [...values].sort((x, y) => x - y),
    n = Math.floor(a.length / 2);
  return a.length % 2 ? a[n] : (a[n - 1] + a[n]) / 2;
};
/** A whole rest → active → rest cycle, with a baseline after every lost pose/pause. */
export class MovementCounter {
  reps = 0;
  private phase = false;
  private armed = false;
  private lastSeen: number | null = null;
  private began = 0;
  private windows: number[][] = [];
  constructor(private readonly exercise: CameraExercise) {}
  get isDown() {
    return this.phase;
  }
  get ready() {
    return this.armed;
  }
  update(tMs: number, angles: number[] | null): number | null {
    if (
      !angles?.length ||
      !angles.every(a => Number.isFinite(a) && a >= 0 && a <= 180)
    )
      return null;
    if (this.lastSeen !== null && tMs - this.lastSeen > 1000) {
      this.phase = false;
      this.armed = false;
      this.windows = [];
    }
    this.lastSeen = tMs;
    if (this.windows.length !== angles.length)
      this.windows = angles.map(() => []);
    const smooth = angles.map((a, i) => {
      this.windows[i].push(a);
      if (this.windows[i].length > 5) this.windows[i].shift();
      return median(this.windows[i]);
    });
    const above = this.exercise.direction === 'above';
    const active = smooth.every(a =>
      above ? a > this.exercise.activeAt : a < this.exercise.activeAt,
    );
    const rest = smooth.every(a =>
      above ? a < this.exercise.restAt : a > this.exercise.restAt,
    );
    if (!this.armed) {
      if (rest) this.armed = true;
    } else if (!this.phase && active) {
      this.phase = true;
      this.began = tMs;
    } else if (this.phase && rest) {
      this.phase = false;
      if (tMs - this.began >= 400) this.reps++;
    }
    return smooth.reduce((sum, a) => sum + a, 0) / smooth.length;
  }
}
