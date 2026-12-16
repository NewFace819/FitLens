import React from 'react';
import { AbsoluteFill, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { AmbientBackground } from '../components/AmbientBackground';
import { Mascot } from '../components/Mascot';
import { THEME } from '../theme';

const PILLARS = [
  { word: 'Calm.', sub: 'Zero clutter, zero guilt' },
  { word: 'Smart.', sub: 'AI plans that adapt to your body' },
  { word: 'Private.', sub: 'On-device AI & local-first data' },
];

export const Scene7Outro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const logoP = spring({ frame: frame - 75, fps, config: { damping: 14, stiffness: 85 } });
  const ctaP = spring({ frame: frame - 115, fps, config: { damping: 16, stiffness: 90 } });

  return (
    <AbsoluteFill>
      <AmbientBackground variant="dark" />
      <AbsoluteFill
        style={{
          justifyContent: 'center',
          alignItems: 'center',
          padding: '0 140px',
          gap: 34,
        }}
      >
        {/* 3 Pillars Row */}
        <div style={{ display: 'flex', gap: 36 }}>
          {PILLARS.map((item, idx) => {
            const p = spring({ frame: frame - 10 - idx * 18, fps, config: { damping: 16, stiffness: 110 } });
            return (
              <div
                key={item.word}
                style={{
                  padding: '22px 34px',
                  borderRadius: 26,
                  backgroundColor: 'rgba(255, 255, 255, 0.07)',
                  border: '1px solid rgba(143, 209, 79, 0.28)',
                  textAlign: 'center',
                  minWidth: 310,
                  opacity: p,
                  transform: `translateY(${(1 - p) * 28}px)`,
                }}
              >
                <div
                  style={{
                    fontFamily: THEME.fontDisplay,
                    fontSize: 44,
                    fontWeight: 900,
                    color: THEME.lime,
                    letterSpacing: '-0.02em',
                  }}
                >
                  {item.word}
                </div>
                <div
                  style={{
                    marginTop: 6,
                    fontFamily: THEME.fontBody,
                    fontSize: 19,
                    color: 'rgba(234, 242, 236, 0.8)',
                  }}
                >
                  {item.sub}
                </div>
              </div>
            );
          })}
        </div>

        {/* Brand Lockup */}
        <div
          style={{
            marginTop: 18,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 14,
            opacity: logoP,
            transform: `scale(${0.9 + 0.1 * logoP})`,
          }}
        >
          <Mascot size={150} mood="celebrate" />
          <div
            style={{
              fontFamily: THEME.fontDisplay,
              fontSize: 108,
              fontWeight: 900,
              letterSpacing: '-0.04em',
              color: '#F7F9F5',
            }}
          >
            FitLens
          </div>
          <div
            style={{
              fontFamily: THEME.fontBody,
              fontSize: 30,
              fontWeight: 500,
              color: 'rgba(234, 242, 236, 0.78)',
            }}
          >
            Train smarter. Stay consistent. Keep it yours.
          </div>
        </div>

        {/* Final Pill */}
        <div
          style={{
            marginTop: 8,
            padding: '16px 36px',
            borderRadius: 999,
            backgroundColor: THEME.lime,
            color: THEME.forestDeep,
            fontFamily: THEME.fontDisplay,
            fontSize: 24,
            fontWeight: 800,
            opacity: ctaP,
            transform: `translateY(${(1 - ctaP) * 16}px)`,
            boxShadow: '0 16px 40px rgba(143, 209, 79, 0.30)',
          }}
        >
          Android · Health Connect · On-Device Pose AI
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
