import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { THEME } from '../theme';

export const SceneHeader: React.FC<{
  eyebrow: string;
  title: string;
  subtitle: string;
  dark?: boolean;
  delay?: number;
}> = ({ eyebrow, title, subtitle, dark = false, delay = 0 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const p1 = spring({ frame: frame - delay, fps, config: { damping: 18, stiffness: 110 } });
  const p2 = spring({ frame: frame - delay - 6, fps, config: { damping: 18, stiffness: 100 } });
  const p3 = spring({ frame: frame - delay - 13, fps, config: { damping: 18, stiffness: 95 } });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18, maxWidth: 680 }}>
      <div
        style={{
          alignSelf: 'flex-start',
          padding: '8px 18px',
          borderRadius: 999,
          backgroundColor: dark ? 'rgba(143, 209, 79, 0.16)' : THEME.sageLight,
          border: `1px solid ${dark ? 'rgba(143, 209, 79, 0.35)' : THEME.sageBorder}`,
          color: dark ? THEME.lime : THEME.forest,
          fontFamily: THEME.fontBody,
          fontSize: 15,
          fontWeight: 800,
          letterSpacing: 1.8,
          textTransform: 'uppercase',
          opacity: p1,
          transform: `translateY(${(1 - p1) * 16}px)`,
        }}
      >
        {eyebrow}
      </div>

      <div
        style={{
          fontFamily: THEME.fontDisplay,
          fontSize: 64,
          fontWeight: 800,
          lineHeight: 1.06,
          letterSpacing: '-0.03em',
          color: dark ? '#F7F9F5' : THEME.forestDark,
          opacity: p2,
          transform: `translateY(${(1 - p2) * 26}px)`,
        }}
      >
        {title}
      </div>

      <div
        style={{
          fontFamily: THEME.fontBody,
          fontSize: 25,
          fontWeight: 400,
          lineHeight: 1.45,
          color: dark ? 'rgba(234, 242, 236, 0.78)' : THEME.muted,
          opacity: p3,
          transform: `translateY(${(1 - p3) * 20}px)`,
        }}
      >
        {subtitle}
      </div>
    </div>
  );
};

export const FeaturePill: React.FC<{
  icon: string;
  label: string;
  sublabel?: string;
  delay?: number;
  dark?: boolean;
  accent?: string;
}> = ({ icon, label, sublabel, delay = 0, dark = false, accent }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({ frame: frame - delay, fps, config: { damping: 16, stiffness: 110 } });

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 14,
        padding: '14px 20px',
        borderRadius: 20,
        backgroundColor: dark ? 'rgba(255,255,255,0.08)' : THEME.card,
        border: `1px solid ${dark ? 'rgba(255,255,255,0.14)' : THEME.cardBorder}`,
        boxShadow: dark
          ? '0 10px 26px rgba(0,0,0,0.22)'
          : '0 8px 24px rgba(36,59,48,0.06)',
        opacity: p,
        transform: `translateY(${(1 - p) * 22}px) scale(${0.95 + 0.05 * p})`,
      }}
    >
      <div
        style={{
          width: 42,
          height: 42,
          borderRadius: 14,
          backgroundColor: accent ?? (dark ? 'rgba(143,209,79,0.2)' : THEME.sageLight),
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 20,
        }}
      >
        {icon}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <span
          style={{
            fontFamily: THEME.fontBody,
            fontSize: 19,
            fontWeight: 700,
            color: dark ? '#F7F9F5' : THEME.ink,
          }}
        >
          {label}
        </span>
        {sublabel ? (
          <span
            style={{
              fontFamily: THEME.fontBody,
              fontSize: 15,
              color: dark ? 'rgba(234,242,236,0.7)' : THEME.muted,
            }}
          >
            {sublabel}
          </span>
        ) : null}
      </div>
    </div>
  );
};

export const ChapterBar: React.FC<{ totalFrames: number }> = ({ totalFrames }) => {
  const frame = useCurrentFrame();
  const pct = interpolate(frame, [0, totalFrames], [0, 100], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <div
      style={{
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        height: 5,
        backgroundColor: 'rgba(36, 59, 48, 0.12)',
        zIndex: 100,
      }}
    >
      <div
        style={{
          height: '100%',
          width: `${pct}%`,
          background: `linear-gradient(90deg, ${THEME.forest} 0%, ${THEME.lime} 100%)`,
        }}
      />
    </div>
  );
};
