import React from 'react';
import { useCurrentFrame } from 'remotion';
import { MASCOT_FACES, mixPath } from '../mascot-data';

const mixHex = (a: string, b: string, t: number) => {
  const pa = [1, 3, 5].map(i => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map(i => parseInt(b.slice(i, i + 2), 16));
  return `rgb(${pa.map((v, i) => Math.round(v + (pb[i] - v) * t)).join(',')})`;
};

/**
 * The app's real mascot (same face data as mobile/src/ui/Mascot.tsx): feathered colour glow
 * plus a line-drawn face. `to` + `t` morph between two moods, like the app does.
 */
export const Mascot: React.FC<{
  mood: string;
  to?: string;
  t?: number;
  size?: number;
  glow?: boolean;
  blink?: boolean;
}> = ({ mood, to, t = 0, size = 300, glow = true, blink = true }) => {
  const frame = useCurrentFrame();
  const a = MASCOT_FACES[mood] ?? MASCOT_FACES.happy;
  const b = to ? MASCOT_FACES[to] ?? a : a;
  const k = Math.max(0, Math.min(1, t));
  const eyesL = mixPath(a.left, b.left, k);
  const eyesR = mixPath(a.right, b.right, k);
  const mouth = mixPath(a.mouth, b.mouth, k);
  const stroke = a.stroke + (b.stroke - a.stroke) * k;
  const fillA = a.lineMouth ? 0 : 1;
  const fillB = b.lineMouth ? 0 : 1;
  const mouthFill = fillA + (fillB - fillA) * k;
  const tongue = k < 0.5 ? a.tongue : b.tongue;
  const tongueOpacity = tongue ? (k < 0.5 ? 1 - k * 2 : k * 2 - 1) : 0;
  const core = mixHex(a.core, b.core, k);
  const edge = mixHex(a.edge, b.edge, k);
  const soft = mixHex(a.soft, b.soft, k);

  const dotEyes = (k < 0.5 ? a : b).hasDotEyes;
  const blinkPhase = (frame % 96) / 96;
  const blinkScale = blink && dotEyes && blinkPhase > 0.94 ? 0.15 : 1;
  const breathe = 1 + Math.sin(frame * 0.07) * 0.015;
  const height = size * (145 / 220);
  const id = `m${mood}${to ?? ''}${size}`;

  return (
    <div style={{ position: 'relative', width: size, height, transform: `scale(${breathe})` }}>
      {glow && (
        <svg
          width={size * 1.9}
          height={height * 2.3}
          viewBox="0 0 240 210"
          preserveAspectRatio="none"
          style={{ position: 'absolute', left: -size * 0.45, top: -height * 0.65 }}
        >
          <defs>
            <radialGradient id={`${id}g`} cx="46%" cy="44%" r="50%">
              <stop offset="0%" stopColor={core} stopOpacity={0.62} />
              <stop offset="38%" stopColor={edge} stopOpacity={0.42} />
              <stop offset="70%" stopColor={soft} stopOpacity={0.28} />
              <stop offset="100%" stopColor={soft} stopOpacity={0} />
            </radialGradient>
          </defs>
          <rect width="240" height="210" fill={`url(#${id}g)`} />
        </svg>
      )}
      <svg width={size} height={height} viewBox="0 0 220 145" style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
        <defs>
          <clipPath id={`${id}c`}>
            <path d={mouth} />
          </clipPath>
        </defs>
        <g transform={`translate(0 ${47 * (1 - blinkScale)}) scale(1 ${blinkScale})`}>
          <path d={eyesL} fill="none" stroke="#17211f" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" />
          <path d={eyesR} fill="none" stroke="#17211f" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" />
        </g>
        <path
          d={mouth}
          fill="#17211f"
          fillOpacity={mouthFill}
          stroke="#17211f"
          strokeOpacity={1 - mouthFill}
          strokeWidth={2.4}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {tongue && tongueOpacity > 0.01 && (
          <path d={tongue} clipPath={`url(#${id}c)`} fill="#ee9884" fillOpacity={tongueOpacity} />
        )}
      </svg>
    </div>
  );
};
