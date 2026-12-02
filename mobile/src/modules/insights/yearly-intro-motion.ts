export const INTRO_FRAMES = 1998;
export const INTRO_FPS = 24;
export const TUNNEL_TILE_COUNT = 78;
export const TUNNEL_START = 199;
export const TUNNEL_END = 252;

// Frame coordinates stay fractional during playback so 60 Hz devices scroll smoothly.
export function ramp(frame: number, start: number, end: number) {
  'worklet';
  return Math.max(0, Math.min(1, (frame - start) / (end - start)));
}

export function easeOut(t: number) {
  'worklet';
  return 1 - (1 - t) ** 3;
}

export function smooth(t: number) {
  'worklet';
  return t * t * (3 - 2 * t);
}

export function keys(frame: number, frames: number[], values: number[]) {
  'worklet';
  let index = 1;
  while (index < frames.length - 1 && frame > frames[index]) index++;
  const t = ramp(frame, frames[index - 1], frames[index]);
  return values[index - 1] + (values[index] - values[index - 1]) * t;
}

export function titleZoom(frame: number) {
  'worklet';
  return keys(
    frame,
    [192, 194, 196, 197, 198, 199, 200],
    [1, 1.05, 1.18, 1.4, 1.8, 2.85, 6.5],
  );
}

export function stripPosition(
  frame: number,
  height: number,
  firstHeight: number,
  lastStart: number,
  totalHeight: number,
) {
  'worklet';
  const start = height * 0.23;
  if (frame < 86) {
    const at78 = Math.min(
      height * 0.72,
      Math.max(height * 0.47, height - firstHeight * 0.88),
    );
    return keys(
      frame,
      [71, 73, 75, 78, 81, 84, 86],
      [
        height,
        Math.max(at78, height - firstHeight * 0.61),
        Math.max(at78, height - firstHeight * 0.69),
        at78,
        height * 0.47,
        height * 0.3,
        start,
      ],
    );
  }
  const lastEntrance = Math.min(start, height * 0.95 - lastStart);
  const settle = Math.min(lastEntrance, height * 0.4 - lastStart);
  const exit = Math.min(settle, height * 0.18 - lastStart);
  const travel = start - lastEntrance;
  return keys(
    frame,
    [
      86, 90, 95, 97, 104, 112, 118, 123, 129, 134, 143, 149, 155, 160, 162,
      165,
    ],
    [
      start,
      start - travel * 0.009,
      start - travel * 0.025,
      start - travel * 0.04,
      start - travel * 0.105,
      start - travel * 0.235,
      start - travel * 0.43,
      start - travel * 0.62,
      start - travel * 0.84,
      lastEntrance,
      settle + (lastEntrance - settle) * 0.15,
      settle,
      settle + (exit - settle) * 0.15,
      exit,
      exit + (-totalHeight - exit) * 0.46,
      -totalHeight,
    ],
  );
}

export function tunnelCamera(frame: number) {
  'worklet';
  return keys(
    frame,
    [
      TUNNEL_START, 200, 201, 202, 203, 205, 207, 209, 212, 216, 220, 225, 231, 240, 245,
      248, 250, TUNNEL_END,
    ],
    [
      -40, -22, -11, -6.2, -2.9, -1.6, -0.66, -0.05, 0.48, 1.02, 1.64, 2.02,
      2.22, 2.4, 2.54, 2.91, 3.46, 4.86,
    ],
  );
}

export function noise(index: number) {
  const value = Math.sin(index * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
}

export function tunnelTile(index: number) {
  // The closest photos cover the center until the camera passes through them.
  if (index >= 72) {
    const angle = (index - 72) * ((Math.PI * 2) / 6);
    const radius = 0.058;
    return {
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius,
      depth: 0.48,
      size: 0.13 + 0.025 * noise(index + 40),
      aspect: 0.86 + noise(index + 16) * 0.23,
      turn: (noise(index + 51) - 0.5) * 0.43,
    };
  }
  const band = Math.floor(index / 9);
  const depth = [4.95, 4.25, 3.62, 3.15, 2.6, 1.9, 1.02, 0.43][band];
  const radius = [0.94, 0.79, 0.64, 0.5, 0.4, 0.32, 0.29, 0.25][band];
  const angle =
    ((index % 9) / 9 + band * 0.145 + noise(index + 2) * 0.06) * Math.PI * 2;
  const spread = 0.86 + noise(index + 18) * 0.27;
  return {
    x: Math.cos(angle) * radius * spread,
    y: Math.sin(angle) * radius * spread,
    depth,
    size:
      [0.31, 0.25, 0.215, 0.22, 0.2, 0.19, 0.202, 0.18][band] *
      (0.76 + noise(index + 33) * 0.47),
    aspect: 0.78 + noise(index + 39) * 0.43,
    turn: (noise(index + 51) - 0.5) * 0.63,
  };
}

export function projectTile(
  frame: number,
  camera: number,
  tile: ReturnType<typeof tunnelTile>,
  width: number,
  height: number,
) {
  'worklet';
  const distance = tile.depth - camera;
  const scale = 1 / Math.max(distance, 0.22);
  const drift = smooth(ramp(frame, 203, 234));
  const spread = 1 + drift * 0.1;
  const coreSpread =
    tile.depth === 0.48 ? 1 + smooth(ramp(frame, 204, 211)) * 5.3 : 1;
  const x = tile.x * scale * width * spread * coreSpread;
  const y =
    tile.y *
    scale *
    coreSpread *
    (width + (Math.max(width, height * 0.87) - width) * drift);
  const visible =
    distance > 0.23 &&
    Math.abs(x) < width / 2 + tile.size * width * scale &&
    Math.abs(y) < height / 2 + tile.size * width * scale;
  return {
    x,
    y,
    scale,
    opacity: visible
      ? ramp(frame, TUNNEL_START, 201) *
        ramp(distance, 0.23, 0.43) *
        (1 - ramp(frame, 248, TUNNEL_END))
      : 0,
    rotation: tile.turn * (1 - drift * 0.82) + drift * tile.y * 0.065,
  };
}
