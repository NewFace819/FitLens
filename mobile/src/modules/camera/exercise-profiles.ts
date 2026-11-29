import {
  jointAngle,
  kneeAngle,
  MIN_VISIBILITY,
  type Landmark,
} from './rep-counter';
export type TrackingSide = 'left' | 'right' | 'both';
export type CameraExercise = {
  id: 'squat' | 'biceps-curl' | 'lateral-raise' | 'push-up' | 'glute-bridge';
  catalogId: string;
  name: string;
  view: 'SIDE VIEW' | 'FRONT VIEW';
  setup: string;
  framing: string;
  baseline: string;
  startCue: string;
  returnCue: string;
  angleName: string;
  edges: readonly (readonly [number, number])[];
  direction: 'below' | 'above';
  activeAt: number;
  restAt: number;
};
const legs = [
  [23, 25],
  [25, 27],
  [24, 26],
  [26, 28],
  [23, 24],
] as const;
const arms = [
  [11, 13],
  [13, 15],
  [12, 14],
  [14, 16],
  [11, 12],
] as const;
/** Initial engineering thresholds, not validated form or injury criteria. */
export const CAMERA_EXERCISES: readonly CameraExercise[] = [
  {
    id: 'squat',
    catalogId: 'goblet-squat',
    name: 'Squat',
    view: 'SIDE VIEW',
    setup: 'Place the phone side-on. Keep your hip, knee and ankle visible.',
    framing: 'Bring your hip, knee and ankle into view',
    baseline: 'Stand in view before moving.',
    startCue: 'Squat down',
    returnCue: 'Now stand tall',
    angleName: 'Knee',
    edges: legs,
    direction: 'below',
    activeAt: 100,
    restAt: 160,
  },
  {
    id: 'biceps-curl',
    catalogId: 'biceps-curl',
    name: 'Biceps Curl',
    view: 'SIDE VIEW',
    setup:
      'Place the phone side-on. Keep your shoulder, elbow, wrist and hip visible.',
    framing: 'Bring your shoulder, elbow, wrist and hip into view',
    baseline: 'Begin with your arm lowered and elbow extended.',
    startCue: 'Curl your arm',
    returnCue: 'Lower your arm',
    angleName: 'Elbow',
    edges: [...arms, [11, 23], [12, 24]],
    direction: 'below',
    activeAt: 65,
    restAt: 150,
  },
  {
    id: 'lateral-raise',
    catalogId: 'lateral-raise',
    name: 'Lateral Raise',
    view: 'FRONT VIEW',
    setup:
      'Face the phone. Keep both shoulders, elbows, wrists and hips visible.',
    framing: 'Bring both arms and hips into view',
    baseline: 'Begin with both arms by your sides.',
    startCue: 'Raise both arms to the sides',
    returnCue: 'Lower both arms',
    angleName: 'Shoulder',
    edges: [...arms, [11, 23], [12, 24]],
    direction: 'above',
    activeAt: 70,
    restAt: 25,
  },
  {
    id: 'push-up',
    catalogId: 'push-up',
    name: 'Push-up',
    view: 'SIDE VIEW',
    setup:
      'Place the phone low and side-on. Keep your shoulder, elbow, wrist, hip and ankle visible.',
    framing: 'Bring your arms and body into the side view',
    baseline: 'Begin in the top position with elbows extended.',
    startCue: 'Lower your body',
    returnCue: 'Push back up',
    angleName: 'Elbow',
    edges: [...arms, [11, 23], [12, 24], [23, 27], [24, 28]],
    direction: 'below',
    activeAt: 112,
    restAt: 148,
  },
  {
    id: 'glute-bridge',
    catalogId: 'glute-bridge',
    name: 'Glute Bridge',
    view: 'SIDE VIEW',
    setup:
      'Place the phone low and side-on. Keep your shoulder, hip, bent knee and ankle visible.',
    framing: 'Bring your shoulder, hip, knee and ankle into view',
    baseline: 'Begin with your hips lowered and knees bent.',
    startCue: 'Lift your hips',
    returnCue: 'Lower your hips',
    angleName: 'Hip',
    edges: [...legs, [11, 23], [12, 24]],
    direction: 'above',
    activeAt: 152,
    restAt: 140,
  },
];
export function supportsSquat(id: string): boolean {
  return [
    'squat',
    'bodyweight-squat',
    'goblet-squat',
    'chair-squat',
    'barbell-squat',
  ].includes(id);
}
export function getCameraExercise(id: string): CameraExercise | null {
  return (
    CAMERA_EXERCISES.find(ex => ex.id === (supportsSquat(id) ? 'squat' : id)) ??
    null
  );
}
export const supportsCameraExercise = (id: string) =>
  getCameraExercise(id) !== null;
export type PoseMeasurement = {
  angles: number[];
  side: TrackingSide;
  confidence: number;
};
const left = {
  shoulder: 11,
  elbow: 13,
  wrist: 15,
  hip: 23,
  knee: 25,
  ankle: 27,
};
const right = {
  shoulder: 12,
  elbow: 14,
  wrist: 16,
  hip: 24,
  knee: 26,
  ankle: 28,
};
export function measureExercise(
  ex: CameraExercise,
  points: Landmark[],
  width: number,
  height: number,
  preferred: TrackingSide | null,
): PoseMeasurement | null {
  if (ex.id === 'squat') {
    const other =
      preferred === 'left'
        ? [24, 26, 28]
        : preferred === 'right'
        ? [23, 25, 27]
        : [];
    const stable = other.length
      ? points.map((p, i) => (other.includes(i) ? { ...p, visibility: 0 } : p))
      : points;
    const knee =
      kneeAngle(stable, width, height) ?? kneeAngle(points, width, height);
    return knee
      ? { angles: [knee.angle], side: knee.side, confidence: 1 }
      : null;
  }
  const valid = (indices: number[]) =>
    indices.every(i => {
      const p = points[i];
      return (
        p &&
        Number.isFinite(p.x) &&
        Number.isFinite(p.y) &&
        p.x >= 0 &&
        p.x <= 1 &&
        p.y >= 0 &&
        p.y <= 1 &&
        Number.isFinite(p.visibility) &&
        p.visibility! >= MIN_VISIBILITY
      );
    });
  const px = (i: number) => ({
    x: points[i].x * width,
    y: points[i].y * height,
  });
  const angle = (a: number, b: number, c: number) => {
    const p = px(a),
      q = px(b),
      r = px(c);
    const minSpan = Math.min(width, height) * 0.025;
    return Math.hypot(p.x - q.x, p.y - q.y) >= minSpan &&
      Math.hypot(r.x - q.x, r.y - q.y) >= minSpan
      ? jointAngle(p, q, r)
      : null;
  };
  const upright = (s: number, h: number) => {
    const a = px(s),
      b = px(h);
    return b.y - a.y > Math.abs(b.x - a.x) * 0.8;
  };
  if (ex.id === 'lateral-raise') {
    const indices = [11, 12, 13, 14, 15, 16, 23, 24];
    if (!valid(indices) || !upright(11, 23) || !upright(12, 24)) return null;
    // Both arms participate in one cycle; lowering only one must not finish it.
    const a = angle(23, 11, 13),
      b = angle(24, 12, 14);
    if (
      a === null ||
      b === null ||
      Math.abs(px(11).x - px(12).x) < Math.min(width, height) * 0.06
    )
      return null;
    return {
      angles: [a, b],
      side: 'both',
      confidence: Math.min(...indices.map(i => points[i].visibility!)),
    };
  }
  const candidates: PoseMeasurement[] = [];
  for (const [side, j] of [
    ['left', left],
    ['right', right],
  ] as const) {
    const indices =
      ex.id === 'biceps-curl'
        ? [j.shoulder, j.elbow, j.wrist, j.hip]
        : ex.id === 'push-up'
        ? [j.shoulder, j.elbow, j.wrist, j.hip]
        : [j.shoulder, j.hip, j.knee];
    if (!valid(indices)) continue;
    let value: number | null = null;
    if (ex.id === 'biceps-curl') {
      if (!upright(j.shoulder, j.hip) || px(j.elbow).y <= px(j.shoulder).y)
        continue;
      value = angle(j.shoulder, j.elbow, j.wrist);
    } else if (ex.id === 'push-up') {
      const s = px(j.shoulder),
        h = px(j.hip);
      const lower = valid([j.ankle])
        ? j.ankle
        : valid([j.knee])
        ? j.knee
        : null;
      const line = lower !== null ? angle(j.shoulder, j.hip, lower) : null;
      // Reject standing elbow flexion; this profile is a floor push-up, not a curl.
      if (
        Math.abs(s.y - h.y) > Math.abs(s.x - h.x) * 1.1 ||
        (line !== null && line < 125)
      )
        continue;
      value = angle(j.shoulder, j.elbow, j.wrist);
    } else {
      const s = px(j.shoulder),
        k = px(j.knee);
      if (Math.abs(s.x - k.x) < Math.abs(s.y - k.y) * 0.85) continue;
      if (valid([j.ankle])) {
        const a = px(j.ankle),
          bend = angle(j.hip, j.knee, j.ankle);
        if (a.y <= k.y || bend === null || bend < 35 || bend > 155) continue;
      }
      value = angle(j.shoulder, j.hip, j.knee);
    }
    if (value !== null)
      candidates.push({
        angles: [value],
        side,
        confidence: Math.min(...indices.map(i => points[i].visibility!)),
      });
  }
  return (
    candidates.find(c => c.side === preferred) ??
    candidates.sort((a, b) => b.confidence - a.confidence)[0] ??
    null
  );
}
