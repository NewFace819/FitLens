import { easeOut, noise, ramp } from './yearly-intro-motion';

export const CONFETTI_START = 173;
export const CONFETTI_END = 201;
export const CONFETTI_COLORS = ['#4285E8', '#F9BD17', '#39AE64', '#E94C51'];
export const CONFETTI_SURFACE_SCALE = 1.6;

export const CONFETTI_PARTICLES = Array.from({ length: 76 }, (_, index) => {
  const angle = index * 2.399963;
  const distance = 0.16 + noise(index + 114) * 0.55;
  return {
    type: index % CONFETTI_COLORS.length,
    x: Math.cos(angle) * distance,
    y: Math.sin(angle) * distance,
    size: 0.008 + noise(index + 21) * 0.023,
    speed: 6 + noise(index + 87) * 17,
    delay: noise(index + 4) * 4,
    turn: (noise(index + 8) - 0.5) * 940,
  };
});

export function confettiPhase(frame: number, start: number) {
  'worklet';
  return Math.min(CONFETTI_END, Math.max(CONFETTI_START, frame - start + CONFETTI_START));
}

export function confettiPose(frame: number, particle: (typeof CONFETTI_PARTICLES)[number]) {
  'worklet';
  const age = Math.max(0, frame - CONFETTI_START - particle.delay);
  const spread = easeOut(ramp(age, 0, particle.speed)) * 0.77 + ramp(age, 0, 29) * 0.23;
  return {
    x: particle.x * spread,
    y: particle.y * spread + ramp(age, 0, 26) ** 2 * 0.15,
    angle: (age * particle.turn) / 28,
    flutter: 0.28 + 0.72 * Math.abs(Math.cos(age * 0.27 + particle.turn)),
    opacity: ramp(age, 0, 2) * (1 - ramp(frame, 197, CONFETTI_END)),
  };
}
