import React from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { C, F } from './tokens';
import { captionChunks } from './timeline';

export const useSpring = (delay: number, damping = 16, stiffness = 120) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: frame - delay, fps, config: { damping, stiffness } });
};

/* ───────────────────────── app-style building blocks (inside the phone) ───────────────────────── */

export const Eyebrow: React.FC<{ children: React.ReactNode; color?: string; size?: number; center?: boolean }> = ({
  children,
  color = C.muted,
  size = 10.5,
  center,
}) => (
  <div style={{ fontFamily: F.text, fontWeight: 700, fontSize: size, letterSpacing: size * 0.2, color, textTransform: 'uppercase', textAlign: center ? 'center' : 'left' }}>
    {children}
  </div>
);

/** The app's editorial headline: heavy, tight, ending in a coloured full stop ("Find your next move."). */
export const DotTitle: React.FC<{ text: string; size?: number; dot?: string; color?: string }> = ({ text, size = 34, dot = C.accent, color = C.ink }) => (
  <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: size, lineHeight: 1.02, letterSpacing: '-0.02em', color }}>
    {text}
    <span style={{ color: dot }}>.</span>
  </div>
);

export const Tag: React.FC<{ children: React.ReactNode; tone?: 'heat' | 'plain' | 'sage' | 'gold' | 'danger'; size?: number }> = ({ children, tone = 'plain', size = 11.5 }) => {
  const tones = {
    heat: { bg: C.blushSoft, fg: '#9B3B26' },
    plain: { bg: '#E7E7DE', fg: C.muted },
    sage: { bg: C.accentSoft, fg: C.accent },
    gold: { bg: '#F3DE9A', fg: '#6B4F08' },
    danger: { bg: C.danger, fg: '#FFF' },
  }[tone];
  return (
    <span style={{ padding: `${size * 0.35}px ${size * 0.85}px`, borderRadius: 999, backgroundColor: tones.bg, color: tones.fg, fontFamily: F.text, fontWeight: 600, fontSize: size, whiteSpace: 'nowrap' }}>
      {children}
    </span>
  );
};

export const Card: React.FC<{ children: React.ReactNode; style?: React.CSSProperties; tone?: 'surface' | 'card' }> = ({ children, style, tone = 'surface' }) => (
  <div style={{ borderRadius: 22, padding: 14, backgroundColor: tone === 'surface' ? C.surface : C.card, border: `1px solid ${C.line}`, ...style }}>{children}</div>
);

export const DarkButton: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
  <div style={{ borderRadius: 999, backgroundColor: C.dark, color: '#FFF', fontFamily: F.display, fontWeight: 600, fontSize: 16, padding: '14px 0', textAlign: 'center', ...style }}>
    {children}
  </div>
);

/**
 * Wrap a piece of phone UI to spotlight it while the narrator talks about it:
 * a soft accent ring, a small lift, and the rest of the line stays readable.
 */
export const Spot: React.FC<{ on: number; off?: number; color?: string; radius?: number; children: React.ReactNode; style?: React.CSSProperties }> = ({
  on,
  off = 99999,
  color = C.accent,
  radius = 22,
  children,
  style,
}) => {
  const frame = useCurrentFrame();
  const inP = useSpring(on, 14, 170);
  const outP = useSpring(off, 18, 140);
  const p = Math.max(0, inP - outP);
  const pulse = frame >= on && frame < off ? 0.5 + 0.5 * Math.sin((frame - on) * 0.18) : 0;
  return (
    <div
      style={{
        position: 'relative',
        borderRadius: radius,
        transform: `scale(${1 + 0.035 * p})`,
        boxShadow: p > 0.01 ? `0 0 0 ${3 * p}px ${color}, 0 0 0 ${(7 + pulse * 5) * p}px ${color}33, 0 ${14 * p}px ${30 * p}px rgba(39,54,45,${0.22 * p})` : 'none',
        zIndex: p > 0.01 ? 5 : 1,
        ...style,
      }}
    >
      {children}
    </div>
  );
};

/* ───────────────────────── icons (line style like the app's tab bar) ───────────────────────── */

const I: React.FC<{ d: string; size?: number; color?: string; w?: number }> = ({ d, size = 20, color = C.ink, w = 1.8 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);
export const ICON = {
  home: 'M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z',
  plan: 'M4 6.5A1.5 1.5 0 0 1 5.5 5h13A1.5 1.5 0 0 1 20 6.5v12a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5zM4 10h16M8.5 3v4M15.5 3v4',
  history: 'M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17zM12 7.5V12l3 2',
  insights: 'M5 20v-6M9.7 20V8M14.3 20v-9M19 20V4',
  back: 'M15 5l-7 7 7 7',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  close: 'M6 6l12 12M18 6 6 18',
  shield: 'M12 3.5 19 6v5.5c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6z',
  bell: 'M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0',
  pin: 'M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11zM12 12.2a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4z',
  warn: 'M12 4 21 19.5H3zM12 10v4.5M12 17.2v.3',
  lock: 'M6.5 11h11v9h-11zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  spark: 'M12 3c.6 4.6 2.4 6.4 7 7-4.6.6-6.4 2.4-7 7-.6-4.6-2.4-6.4-7-7 4.6-.6 6.4-2.4 7-7z',
};
export const Icon = I;

/* ───────────────────────── the phone ───────────────────────── */

type Tab = 'Home' | 'Plan' | 'History' | 'Insights';

const StatusBar: React.FC<{ dark?: boolean }> = ({ dark }) => {
  const c = dark ? '#F2F4EF' : C.ink;
  return (
    <div style={{ height: 34, padding: '0 22px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontFamily: F.text, fontWeight: 600, fontSize: 13, color: c }}>
      <span>9:41</span>
      <div style={{ width: 11, height: 11, borderRadius: '50%', backgroundColor: '#0E1311' }} />
      <div style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
        <svg width="16" height="11" viewBox="0 0 16 11"><g fill={c}><rect x="0" y="7" width="3" height="4" rx="1" /><rect x="4.3" y="5" width="3" height="6" rx="1" /><rect x="8.6" y="2.5" width="3" height="8.5" rx="1" /><rect x="12.9" y="0" width="3" height="11" rx="1" /></g></svg>
        <svg width="22" height="11" viewBox="0 0 22 11"><rect x="0.5" y="0.5" width="18" height="10" rx="3" fill="none" stroke={c} opacity={0.5} /><rect x="2" y="2" width="13" height="7" rx="1.8" fill={c} /><rect x="19.5" y="3.5" width="1.6" height="4" rx="0.8" fill={c} opacity={0.5} /></svg>
      </div>
    </div>
  );
};

export const TabBar: React.FC<{ active: Tab }> = ({ active }) => (
  <div
    style={{
      position: 'absolute',
      left: 12,
      right: 12,
      bottom: 12,
      height: 64,
      borderRadius: 32,
      backgroundColor: 'rgba(240,240,233,0.97)',
      border: '1px solid rgba(255,255,255,0.9)',
      boxShadow: '0 8px 22px rgba(39,54,45,0.13)',
      display: 'flex',
      padding: 5,
      gap: 2,
      zIndex: 20,
    }}
  >
    {(['Home', 'Plan', 'History', 'Insights'] as Tab[]).map(t => {
      const on = t === active;
      return (
        <div key={t} style={{ flex: 1, borderRadius: 27, backgroundColor: on ? '#E1E9D9' : 'transparent', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2 }}>
          <I d={ICON[t.toLowerCase() as 'home']} size={19} color={C.muted} />
          <span style={{ fontFamily: F.text, fontSize: 10.5, fontWeight: 500, color: C.muted }}>{t}</span>
        </div>
      );
    })}
  </div>
);

/** A modern Android phone, flat-on with a gentle float: no heavy 3D tilt, so the UI reads clearly. */
export const AppPhone: React.FC<{
  children: React.ReactNode;
  tab?: Tab;
  dark?: boolean;
  screenBg?: string;
  delay?: number;
  scale?: number;
}> = ({ children, tab, dark, screenBg, delay = 0, scale = 1 }) => {
  const frame = useCurrentFrame();
  const enter = useSpring(delay, 18, 90);
  const float = Math.sin(frame * 0.045) * 5;
  return (
    <div
      style={{
        width: 384,
        height: 812,
        borderRadius: 54,
        padding: 11,
        background: 'linear-gradient(150deg, #3B463F 0%, #1B231F 45%, #2E3933 100%)',
        boxShadow: '0 50px 100px rgba(39,54,45,0.28), 0 16px 34px rgba(39,54,45,0.18), inset 0 1px 1px rgba(255,255,255,0.25)',
        transform: `translateY(${(1 - enter) * 90 + float}px) scale(${scale * (0.94 + 0.06 * enter)})`,
        opacity: enter,
        flexShrink: 0,
      }}
    >
      <div style={{ width: '100%', height: '100%', borderRadius: 44, overflow: 'hidden', position: 'relative', backgroundColor: screenBg ?? (dark ? '#111714' : C.bg), display: 'flex', flexDirection: 'column' }}>
        <StatusBar dark={dark} />
        <div style={{ flex: 1, position: 'relative', overflow: 'hidden' }}>{children}</div>
        {tab && <TabBar active={tab} />}
        <div style={{ position: 'absolute', bottom: 5, left: '50%', width: 110, height: 4, marginLeft: -55, borderRadius: 2, backgroundColor: dark ? 'rgba(255,255,255,0.6)' : 'rgba(39,54,45,0.55)', zIndex: 30 }} />
      </div>
    </div>
  );
};

/* ───────────────────────── video-level pieces ───────────────────────── */

/** The app's warm paper background with a soft mascot-style colour glow drifting behind the content. */
export const Backdrop: React.FC<{ glow?: string; glow2?: string; x?: number; y?: number; dark?: boolean }> = ({ glow = '#B8CFB3', glow2 = '#F3D6CB', x = 70, y = 45, dark }) => {
  const frame = useCurrentFrame();
  const dx = Math.sin(frame * 0.012) * 3;
  const dy = Math.cos(frame * 0.01) * 3;
  return (
    <AbsoluteFill
      style={{
        backgroundColor: dark ? '#1E2923' : C.bg,
        backgroundImage: `radial-gradient(ellipse 42% 58% at ${x + dx}% ${y + dy}%, ${glow}${dark ? '55' : 'AA'} 0%, transparent 70%), radial-gradient(ellipse 35% 45% at ${x - 22 - dx}% ${y + 30}%, ${glow2}${dark ? '33' : '88'} 0%, transparent 70%)`,
      }}
    />
  );
};

/**
 * Burned-in subtitles, karaoke style: the phrase appears as a whole, each word brightens as it is said,
 * and the word being spoken is gold. Driven by the TTS word timings, so it always matches the voice.
 */
const CHUNKS = captionChunks();
/** `compact` (V2): smaller, lighter pill that sits lower, so it supports the picture instead of competing with it. */
export const Captions: React.FC<{ compact?: boolean }> = ({ compact }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const chunk = CHUNKS.find(c => frame >= c.start - 2 && frame < c.end);
  if (!chunk) return null;
  const p = spring({ frame: frame - chunk.start + 2, fps, config: { damping: 18, stiffness: 220 } });
  const fadeOut = interpolate(frame, [chunk.end - 5, chunk.end], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ justifyContent: 'flex-end', alignItems: 'center', paddingBottom: compact ? 30 : 46, pointerEvents: 'none' }}>
      <div
        style={{
          maxWidth: 1500,
          padding: compact ? '9px 24px 11px' : '13px 30px 15px',
          borderRadius: compact ? 16 : 22,
          backgroundColor: compact ? 'rgba(30,41,35,0.66)' : 'rgba(30,41,35,0.86)',
          boxShadow: compact ? 'none' : '0 10px 30px rgba(0,0,0,0.18)',
          fontFamily: F.display,
          fontWeight: 600,
          fontSize: compact ? 34 : 42,
          lineHeight: 1.2,
          letterSpacing: '-0.005em',
          textAlign: 'center',
          opacity: p * fadeOut,
          transform: `translateY(${(1 - p) * 14}px)`,
        }}
      >
        {chunk.words.map((w, i) => {
          const speaking = frame >= w.start && frame < w.end + 2;
          const said = frame >= w.start;
          return (
            <span key={i} style={{ color: speaking ? C.gold : said ? '#FFFFFF' : 'rgba(255,255,255,0.5)' }}>
              {w.text}
              {i < chunk.words.length - 1 ? ' ' : ''}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
