import React from 'react';
import { Img, staticFile, useCurrentFrame } from 'remotion';

/**
 * Exact real FitLens app avatar (ic_launcher_round.png) with lively gentle bounce.
 */
export const RealAvatar: React.FC<{
  size?: number;
  ring?: boolean;
}> = ({ size = 120, ring = true }) => {
  const frame = useCurrentFrame();
  const bob = Math.sin(frame * 0.12) * 4;

  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        transform: `translateY(${bob}px)`,
        boxShadow: ring
          ? '0 14px 36px rgba(24, 41, 33, 0.25), 0 0 0 6px rgba(143, 209, 79, 0.28)'
          : '0 10px 26px rgba(24, 41, 33, 0.22)',
        overflow: 'hidden',
        flexShrink: 0,
      }}
    >
      <Img
        src={staticFile('fitlens-avatar.png')}
        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
      />
    </div>
  );
};
