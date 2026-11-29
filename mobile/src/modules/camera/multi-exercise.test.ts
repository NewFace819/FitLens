import {
  CameraSession,
  supportsCameraExercise,
  supportsSquat,
  type PoseFrame,
} from './camera-session';
import {
  CAMERA_EXERCISES,
  getCameraExercise,
  measureExercise,
} from './exercise-profiles';
import { MovementCounter } from './movement-counter';
import { getExercise } from '../workouts/exercises';

type NewExercise = 'biceps-curl' | 'lateral-raise' | 'push-up' | 'glute-bridge';
function frame(
  id: NewExercise,
  tMs: number,
  raised: boolean,
  rightRaised = raised,
): PoseFrame {
  const landmarks = Array.from({ length: 33 }, () => ({
    x: 0.5,
    y: 0.5,
    visibility: 0,
  }));
  const put = (i: number, x: number, y: number) => {
    landmarks[i] = { x, y, visibility: 1 };
  };
  const third = (
    a: number,
    b: number,
    c: number,
    deg: number,
    length: number,
  ) => {
    const A = landmarks[a],
      B = landmarks[b],
      n = Math.hypot(A.x - B.x, A.y - B.y),
      x = (A.x - B.x) / n,
      y = (A.y - B.y) / n,
      r = (deg * Math.PI) / 180;
    put(
      c,
      B.x + length * (x * Math.cos(r) - y * Math.sin(r)),
      B.y + length * (x * Math.sin(r) + y * Math.cos(r)),
    );
  };
  if (id === 'biceps-curl') {
    put(11, 0.5, 0.2);
    put(13, 0.5, 0.45);
    put(23, 0.5, 0.8);
    third(11, 13, 15, raised ? 45 : 170, 0.2);
  } else if (id === 'push-up') {
    put(11, 0.25, 0.45);
    put(13, 0.3, 0.62);
    put(23, 0.6, 0.45);
    put(27, 0.9, 0.45);
    third(11, 13, 15, raised ? 80 : 170, 0.2);
  } else if (id === 'glute-bridge') {
    put(11, 0.15, 0.65);
    put(23, raised ? 0.42 : 0.45, raised ? 0.48 : 0.68);
    put(25, 0.68, 0.35);
    put(27, 0.8, 0.7);
  } else {
    for (const [shoulder, elbow, wrist, hip, x, sign, up] of [
      [11, 13, 15, 23, 0.35, -1, raised],
      [12, 14, 16, 24, 0.65, 1, rightRaised],
    ] as const) {
      put(shoulder, x, 0.25);
      put(hip, x, 0.75);
      const r = ((up ? 85 : 10) * Math.PI) / 180;
      put(elbow, x + sign * 0.14 * Math.sin(r), 0.25 + 0.14 * Math.cos(r));
      put(wrist, x + sign * 0.26 * Math.sin(r), 0.25 + 0.26 * Math.cos(r));
    }
  }
  return { tMs, width: 640, height: 640, landmarks };
}
function segment(
  s: CameraSession,
  id: NewExercise,
  from: number,
  to: number,
  active: boolean,
  right = active,
) {
  for (let t = from; t <= to; t += 100) s.frame(frame(id, t, active, right));
}
function cycle(s: CameraSession, id: NewExercise, start = 0) {
  segment(s, id, start, start + 400, false);
  segment(s, id, start + 500, start + 1100, true);
  segment(s, id, start + 1200, start + 1800, false);
}
const ids: NewExercise[] = [
  'biceps-curl',
  'lateral-raise',
  'push-up',
  'glute-bridge',
];
test.each(ids)(
  '%s counts two complete cycles, without counting a held resting pose',
  id => {
    const s = new CameraSession(id);
    s.start();
    cycle(s, id);
    cycle(s, id, 2000);
    segment(s, id, 3900, 5000, false);
    expect(s.snapshot().reps).toBe(2);
  },
);
test.each(ids)('%s cannot count entering in the middle of a repetition', id => {
  const s = new CameraSession(id);
  s.start();
  segment(s, id, 0, 700, true);
  segment(s, id, 800, 1500, false);
  expect(s.snapshot().reps).toBe(0);
  cycle(s, id, 1700);
  expect(s.snapshot().reps).toBe(1);
});
test.each(ids)(
  '%s discards a partial rep across a pause, keeps completed reps',
  id => {
    const s = new CameraSession(id);
    s.start();
    cycle(s, id);
    segment(s, id, 2000, 2700, true);
    s.pause();
    s.resume();
    segment(s, id, 3000, 3700, false);
    expect(s.snapshot().reps).toBe(1);
    cycle(s, id, 3900);
    expect(s.snapshot().reps).toBe(2);
  },
);
test.each(ids)(
  '%s drops a half-rep after missing landmarks and a long gap',
  id => {
    const s = new CameraSession(id);
    s.start();
    segment(s, id, 0, 400, false);
    segment(s, id, 500, 1100, true);
    s.frame({ ...frame(id, 1500, false), landmarks: [] });
    segment(s, id, 3000, 3700, false);
    expect(s.snapshot().reps).toBe(0);
    cycle(s, id, 3900);
    expect(s.snapshot().reps).toBe(1);
  },
);
test('bilateral lateral raises finish only after both arms return', () => {
  const s = new CameraSession('lateral-raise');
  s.start();
  segment(s, 'lateral-raise', 0, 400, false);
  segment(s, 'lateral-raise', 500, 1100, true);
  segment(s, 'lateral-raise', 1200, 1900, false, true);
  expect(s.snapshot().reps).toBe(0);
  segment(s, 'lateral-raise', 2000, 2600, false);
  expect(s.snapshot().reps).toBe(1);
});
test('one raised arm alone is not a bilateral lateral-raise repetition', () => {
  const s = new CameraSession('lateral-raise');
  s.start();
  segment(s, 'lateral-raise', 0, 400, false);
  segment(s, 'lateral-raise', 500, 1200, true, false);
  segment(s, 'lateral-raise', 1300, 2000, false);
  expect(s.snapshot().reps).toBe(0);
});
test('standing arm curls cannot masquerade as floor push-ups', () => {
  const s = new CameraSession('push-up');
  s.start();
  for (let t = 0; t <= 2000; t += 100)
    s.frame(frame('biceps-curl', t, t >= 500 && t < 1200));
  expect(s.snapshot()).toMatchObject({ reps: 0, visible: false });
});
test.each(ids)('%s rejects offscreen or low-visibility tracking points', id => {
  const p = getCameraExercise(id)!;
  const f = frame(id, 0, false);
  for (const joint of f.landmarks) if (joint.visibility) joint.visibility = 0.1;
  expect(measureExercise(p, f.landmarks, 640, 640, null)).toBeNull();
  const off = frame(id, 0, false);
  for (const joint of off.landmarks) if (joint.visibility) joint.x = 2;
  expect(measureExercise(p, off.landmarks, 640, 640, null)).toBeNull();
});
test('a side change never combines halves from different arms', () => {
  const s = new CameraSession('biceps-curl');
  s.start();
  segment(s, 'biceps-curl', 0, 400, false);
  segment(s, 'biceps-curl', 500, 1100, true);
  const mirror = (f: PoseFrame) => {
    const mapped = frame('biceps-curl', f.tMs, false);
    for (const p of mapped.landmarks) p.visibility = 0;
    for (const [a, b] of [
      [11, 12],
      [13, 14],
      [15, 16],
      [23, 24],
    ])
      mapped.landmarks[b] = { ...f.landmarks[a], x: 1 - f.landmarks[a].x };
    return mapped;
  };
  for (let t = 1300; t <= 2000; t += 100)
    s.frame(mirror(frame('biceps-curl', t, false)));
  expect(s.snapshot().reps).toBe(0);
});
test.each(ids)(
  '%s uses pixel aspect ratio rather than distorted normalized angles',
  id => {
    const f = frame(id, 0, true),
      p = getCameraExercise(id)!;
    const expected = measureExercise(p, f.landmarks, 640, 640, null)!.angles;
    const wide = f.landmarks.map(point => ({
      ...point,
      x: 0.5 + (point.x - 0.5) / 2,
    }));
    expect(measureExercise(p, wide, 1280, 640, null)!.angles).toEqual(
      expect.arrayContaining(expected.map(a => expect.closeTo(a, 5))),
    );
  },
);
test.each(ids)('%s rejects small movement and implausibly fast cycles', id => {
  const p = getCameraExercise(id)!,
    c = new MovementCounter(p),
    rest = p.direction === 'below' ? 175 : 10;
  const middle = (p.activeAt + p.restAt) / 2;
  for (let t = 0; t <= 500; t += 10) c.update(t, [rest]);
  for (let t = 510; t <= 1000; t += 10) c.update(t, [middle]);
  for (let t = 1010; t <= 1400; t += 10) c.update(t, [rest]);
  expect(c.reps).toBe(0);
  const active = p.direction === 'below' ? 40 : 175;
  for (let t = 1410; t <= 1460; t += 10) c.update(t, [active]);
  for (let t = 1470; t <= 1600; t += 10) c.update(t, [rest]);
  expect(c.reps).toBe(0);
});
test('supported IDs and the new catalog Push-up are available without calling curls squats', () => {
  for (const id of ids) expect(supportsCameraExercise(id)).toBe(true);
  expect(supportsSquat('biceps-curl')).toBe(false);
  expect(supportsCameraExercise('bench-press')).toBe(false);
  expect(
    new CameraSession('bench-press').frame(frame('push-up', 0, false)),
  ).toMatchObject({ visible: false, reps: 0 });
  expect(getExercise('push-up')).toMatchObject({
    id: 'push-up',
    name: 'Push-up',
    equipment: [],
  });
  expect(CAMERA_EXERCISES).toHaveLength(5);
});
