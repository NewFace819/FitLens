import React from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { AmbientBackground } from '../components/AmbientBackground';
import { Mascot } from '../components/Mascot';
import { THEME } from '../theme';

const PAIN_LINES = [
  { text: 'Not sure what to train today?', start: 10, end: 88 },
  { text: 'Worried about sore knees or back?', start: 84, end: 162 },
  { text: 'Tired of noisy, paywalled fitness apps?', start: 158, end: 235 },
];

export const Scene1Hook: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Brand reveal starts at frame 230
  const brandStart = 230;
  const brandP = spring({
    frame: frame - brandStart,
    fps,
    config: { damping: 15, stiffness: 90 },
  });
  const tagP = spring({
    frame: frame - brandStart - 22,
    fps,
    config: { damping: 16, stiffness: 95 },
  });

  const isBrandPhase = frame >= brandStart - 10;

  return (
    <AbsoluteFill>
      <AmbientBackground variant={isBrandPhase ? 'warm' : 'dark'} />

      {/* Phase 1: Kinetic Problem Statements */}
      {!isBrandPhase &&
        PAIN_LINES.map((line, i) => {
          const enter = spring({
            frame: frame - line.start,
            fps,
            config: { damping: 16, stiffness: 120 },
          });
          const exit = interpolate(frame, [line.end - 12, line.end], [1, 0], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          });
          const visible = frame >= line.start - 4 && frame <= line.end + 4;
          if (!visible) return null;

          return (
            <AbsoluteFill
              key={i}
              style={{
                justifyContent: 'center',
                alignItems: 'center',
                padding: '0 160px',
                opacity: enter * exit,
                transform: `translateY(${(1 - enter) * 36}px) scale(${0.96 + 0.04 * enter})`,
              }}
            >
              <div
                style={{
                  fontFamily: THEME.fontDisplay,
                  fontSize: 78,
                  fontWeight: 800,
                  textAlign: 'center',
                  letterSpacing: '-0.03em',
                  lineHeight: 1.12,
                  color: '#F6F9F4',
                }}
              >
                {line.text}
              </div>
              <div
                style={{
                  marginTop: 28,
                  width: 90,
                  height: 6,
                  borderRadius: 3,
                  backgroundColor: THEME.lime,
                }}
              />
            </AbsoluteFill>
          );
        })}

      {/* Phase 2: Meet FitLens */}
      {isBrandPhase && (
        <AbsoluteFill
          style={{
            justifyContent: 'center',
            alignItems: 'center',
            gap: 24,
            opacity: brandP,
            transform: `scale(${0.9 + 0.1 * brandP})`,
          }}
        >
          <Mascot size={170} mood="happy" />
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 16,
            }}
          >
            <span
              style={{
                fontFamily: THEME.fontDisplay,
                fontSize: 112,
                fontWeight: 900,
                letterSpacing: '-0.04em',
                color: THEME.forestDark,
              }}
            >
              FitLens
            </span>
          </div>
          <div
            style={{
              fontFamily: THEME.fontBody,
              fontSize: 34,
              fontWeight: 500,
              color: THEME.muted,
              opacity: tagP,
              transform: `translateY(${(1 - tagP) * 18}px)`,
            }}
          >
            Your calm, private, AI-powered training companion.
          </div>
          <div
            style={{
              marginTop: 12,
              display: 'flex',
              gap: 14,
              opacity: tagP,
            }}
          >
            {['AI Weekly Plans', 'On-Device Rep Counter', 'Health Connect Sync'].map(
              (chip, idx) => (
                <div
                  key={idx}
                  style={{
                    padding: '10px 22px',
                    borderRadius: 999,
                    backgroundColor: THEME.sageLight,
                    border: `1px solid ${THEME.sageBorder}`,
                    fontFamily: THEME.fontBody,
                    fontSize: 18,
                    fontWeight: 700,
                    color: THEME.forest,
                  }}
                >
                  {chip}
                </div>
              ),
            )}
          </div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};
