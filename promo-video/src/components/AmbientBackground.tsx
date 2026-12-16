import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { THEME } from '../theme';

type Variant = 'warm' | 'dark' | 'sage';

export const AmbientBackground: React.FC<{ variant?: Variant }> = ({ variant = 'warm' }) => {
  const frame = useCurrentFrame();
  const driftX = Math.sin(frame * 0.015) * 45;
  const driftY = Math.cos(frame * 0.012) * 35;

  const baseBg =
    variant === 'dark'
      ? `linear-gradient(135deg, ${THEME.forestDeep} 0%, #1F352B 55%, #16261E 100%)`
      : variant === 'sage'
        ? `linear-gradient(135deg, #EEF3E8 0%, ${THEME.paper} 60%, #E5EDDF 100%)`
        : `linear-gradient(135deg, ${THEME.paper} 0%, #F3EFE4 55%, #EBECE2 100%)`;

  const orb1 = variant === 'dark' ? 'rgba(92, 169, 120, 0.22)' : 'rgba(143, 209, 79, 0.16)';
  const orb2 = variant === 'dark' ? 'rgba(54, 91, 72, 0.35)' : 'rgba(54, 91, 72, 0.10)';
  const dotColor = variant === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(36,59,48,0.06)';

  return (
    <AbsoluteFill style={{ background: baseBg, overflow: 'hidden' }}>
      {/* Soft drifting radial orbs */}
      <div
        style={{
          position: 'absolute',
          width: 900,
          height: 900,
          borderRadius: '50%',
          background: `radial-gradient(circle, ${orb1} 0%, transparent 70%)`,
          top: -220 + driftY,
          right: -140 + driftX,
        }}
      />
      <div
        style={{
          position: 'absolute',
          width: 820,
          height: 820,
          borderRadius: '50%',
          background: `radial-gradient(circle, ${orb2} 0%, transparent 70%)`,
          bottom: -260 - driftY,
          left: -180 - driftX,
        }}
      />
      {/* Subtle dot texture */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: `radial-gradient(${dotColor} 1.5px, transparent 1.5px)`,
          backgroundSize: '36px 36px',
        }}
      />
    </AbsoluteFill>
  );
};
