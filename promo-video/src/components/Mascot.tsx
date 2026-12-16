import React from 'react';
import { useCurrentFrame } from 'remotion';
import { THEME } from '../theme';

export const Mascot: React.FC<{
  size?: number;
  mood?: 'happy' | 'focused' | 'celebrate';
}> = ({ size = 120, mood = 'happy' }) => {
  const frame = useCurrentFrame();
  const bob = Math.sin(frame * 0.1) * 4;
  const blink = frame % 110 > 105 ? 0.15 : 1;
  const leafTilt = Math.sin(frame * 0.08) * 5;

  return (
    <div
      style={{
        width: size,
        height: size,
        transform: `translateY(${bob}px)`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <svg width={size} height={size} viewBox="0 0 120 120" fill="none">
        {/* Soft glow behind */}
        <circle cx="60" cy="66" r="46" fill={THEME.sageLight} />
        {/* Sprout leaf on top */}
        <g transform={`rotate(${leafTilt} 60 28)`}>
          <path
            d="M60 32 C60 16, 76 10, 82 18 C86 24, 72 34, 60 32 Z"
            fill={THEME.lime}
          />
          <path
            d="M60 32 C58 18, 44 14, 40 22 C37 28, 49 34, 60 32 Z"
            fill={THEME.mint}
          />
        </g>
        {/* Rounded pebble body */}
        <rect
          x="22"
          y="30"
          width="76"
          height="72"
          rx="36"
          fill={THEME.forest}
        />
        {/* Soft belly highlight */}
        <ellipse cx="60" cy="76" rx="26" ry="18" fill="rgba(255,253,247,0.14)" />
        {/* Eyes */}
        <ellipse
          cx="46"
          cy="62"
          rx="4.8"
          ry={4.8 * blink}
          fill={THEME.card}
        />
        <ellipse
          cx="74"
          cy="62"
          rx="4.8"
          ry={4.8 * blink}
          fill={THEME.card}
        />
        {/* Rosy cheeks */}
        <circle cx="36" cy="70" r="5" fill="rgba(245, 170, 148, 0.45)" />
        <circle cx="84" cy="70" r="5" fill="rgba(245, 170, 148, 0.45)" />
        {/* Mouth */}
        {mood === 'celebrate' ? (
          <path
            d="M49 72 Q60 85 71 72 Z"
            fill={THEME.card}
          />
        ) : mood === 'focused' ? (
          <path
            d="M52 74 Q60 77 68 74"
            stroke={THEME.card}
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        ) : (
          <path
            d="M50 72 Q60 81 70 72"
            stroke={THEME.card}
            strokeWidth="3.8"
            strokeLinecap="round"
          />
        )}
      </svg>
    </div>
  );
};
