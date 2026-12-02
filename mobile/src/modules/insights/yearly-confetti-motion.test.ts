import { easeOut, ramp } from './yearly-intro-motion';
import {
  CONFETTI_END,
  CONFETTI_PARTICLES,
  CONFETTI_START,
  CONFETTI_SURFACE_SCALE,
  confettiPhase,
  confettiPose,
} from './yearly-confetti-motion';

test('the opening and coda share the same confetti timing', () => {
  const codaStart = 1849;
  for (let offset = -2; offset <= 30; offset++) {
    expect(confettiPhase(codaStart + offset, codaStart))
      .toBe(confettiPhase(CONFETTI_START + offset, CONFETTI_START));
  }
  expect(confettiPhase(codaStart - 1, codaStart)).toBe(CONFETTI_START);
  expect(confettiPhase(codaStart + 29, codaStart)).toBe(CONFETTI_END);
});

test('particle transforms match the former View animation and fit the canvas', () => {
  expect(CONFETTI_PARTICLES).toHaveLength(76);
  const unit = 360;
  const halfSurface = CONFETTI_SURFACE_SCALE / 2;
  let largestRadius = 0;
  let maxMotionDifference = 0;
  for (let frame = CONFETTI_START; frame <= CONFETTI_END; frame += 0.125) {
    for (const particle of CONFETTI_PARTICLES) {
      const age = Math.max(0, frame - 173 - particle.delay);
      const spread = easeOut(ramp(age, 0, particle.speed)) * 0.77 + ramp(age, 0, 29) * 0.23;
      const pose = confettiPose(frame, particle);
      const oldX = particle.x * unit * spread;
      const oldY = (particle.y * spread + ramp(age, 0, 26) ** 2 * 0.15) * unit;
      maxMotionDifference = Math.max(maxMotionDifference,
        Math.abs(pose.x * unit - oldX), Math.abs(pose.y * unit - oldY),
        Math.abs(pose.angle - age * particle.turn / 28),
        Math.abs(pose.flutter - (0.28 + 0.72 * Math.abs(Math.cos(age * 0.27 + particle.turn)))),
        Math.abs(pose.opacity - (ramp(age, 0, 2) * (1 - ramp(frame, 197, 201)))),
      );
      if (pose.opacity > 0) {
        largestRadius = Math.max(largestRadius,
          Math.max(Math.abs(pose.x), Math.abs(pose.y)) + particle.size * Math.SQRT1_2,
        );
      }
    }
  }
  expect(maxMotionDifference).toBeLessThan(1e-9);
  expect(largestRadius).toBeLessThan(halfSurface);
});
