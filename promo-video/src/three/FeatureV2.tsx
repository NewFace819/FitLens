import React from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { PersonBadge, type Bullet } from './Feature';
import { C, F, PEOPLE, type PersonKey } from './tokens';
import { Backdrop, Icon, ICON, useSpring } from './ui';

/**
 * A zoom target on the phone: from scene-local frame `at`, zoom to `s` around the point `y`
 * (0 = top of the phone, 1 = bottom), so the part the narrator is talking about is big enough to read.
 */
export type Focus = { at: number; y: number; s?: number };

const BASE_SCALE = 1.14;
const FOCUS_SCALE = 1.55;
const PHONE_H = 812;

/**
 * Sum of springs: each focus adds its delta once its spring has run, so the zoom glides
 * from one target to the next instead of jumping. Returns the current scale and focus point.
 */
export const useZoom = (focus: Focus[]) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  let s = BASE_SCALE;
  let y = 0.5;
  let prevS = BASE_SCALE;
  let prevY = 0.5;
  for (const f of focus) {
    const p = spring({ frame: frame - f.at, fps, config: { damping: 20, stiffness: 90 } });
    const ts = f.s ?? FOCUS_SCALE;
    s += (ts - prevS) * p;
    y += (f.y - prevY) * p;
    prevS = ts;
    prevY = f.y;
  }
  // transform-origin at the focus point, written as a translate so it can move smoothly
  const ty = -(s - 1) * (y - 0.5) * PHONE_H;
  return { s, ty };
};

export const ZoomPhone: React.FC<{ focus: Focus[]; width?: number; children: React.ReactNode }> = ({ focus, width = 560, children }) => {
  const { s, ty } = useZoom(focus);
  return (
    <div style={{ width, display: 'flex', justifyContent: 'center', transform: `translateY(${ty}px) scale(${s})` }}>{children}</div>
  );
};

const TOTAL_FEATURES = 8;

/** V2 of FeatureScene: bigger phone that zooms into what is being said, and an optional dark "hero" look. */
export const FeatureSceneV2: React.FC<{
  index: number;
  label: string;
  who: PersonKey | 'all';
  headline: string;
  bullets: Bullet[];
  phone: React.ReactNode;
  focus: Focus[];
  side?: 'left' | 'right';
  glow?: string;
}> = ({ index, label, who, headline, bullets, phone, focus, side = 'right', glow }) => {
  const frame = useCurrentFrame();
  const eyebrowP = useSpring(4);
  const headP = useSpring(9, 15, 110);
  const personColor = who === 'all' ? C.accent : PEOPLE[who].color;
  const activeIdx = bullets.reduce((acc, b, i) => (frame >= b.at ? i : acc), -1);

  const text = (
    <div style={{ width: 720, display: 'flex', flexDirection: 'column', gap: 26 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, opacity: eyebrowP, transform: `translateY(${(1 - eyebrowP) * 14}px)` }}>
        <WhoBadge who={who} />
        <span style={{ fontFamily: F.display, fontWeight: 600, fontSize: 26, color: personColor }}>
          {who === 'all' ? 'For all three' : `For ${PEOPLE[who].name}`}
        </span>
        <span style={{ fontFamily: F.text, fontWeight: 700, fontSize: 18, letterSpacing: 4, color: C.faint, marginLeft: 8 }}>
          {String(index).padStart(2, '0')}/{String(TOTAL_FEATURES).padStart(2, '0')} · {label.toUpperCase()}
        </span>
      </div>
      <Headline text={headline} dot={personColor} p={headP} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 6 }}>
        {bullets.map((b, i) => (
          <BulletRow key={b.text} bullet={b} active={i === activeIdx} color={personColor} />
        ))}
      </div>
    </div>
  );

  return (
    <AbsoluteFill>
      <Backdrop glow={glow ?? (who === 'all' ? C.sage : PEOPLE[who].soft)} x={side === 'right' ? 72 : 28} />
      <AbsoluteFill
        style={{
          flexDirection: side === 'right' ? 'row' : 'row-reverse',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 170px 40px',
        }}
      >
        {text}
        <ZoomPhone focus={focus}>{phone}</ZoomPhone>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/**
 * Hero layout for the one feature that should feel different (camera rep counter):
 * dark room, phone in the middle, headline on the left, a giant live rep number on the right.
 */
export const HeroCameraScene: React.FC<{
  headline: string;
  bullets: Bullet[];
  phone: React.ReactNode;
  focus: Focus[];
  repsFrom: number;
}> = ({ headline, bullets, phone, focus, repsFrom }) => {
  const frame = useCurrentFrame();
  const headP = useSpring(6, 15, 110);
  const activeIdx = bullets.reduce((acc, b, i) => (frame >= b.at ? i : acc), -1);
  // same cadence as CameraScreen's squat loop (40-frame cycle, starting at rep 3)
  const t = Math.max(0, frame - repsFrom + 10);
  const reps = Math.min(10, 3 + Math.floor(t / 40));
  const pop = interpolate(t % 40, [0, 6, 14], [1.12, 1.03, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const repsP = useSpring(repsFrom - 6, 16, 120);
  const color = PEOPLE.minh.color;

  return (
    <AbsoluteFill>
      <Backdrop dark glow={'#5E7A63'} glow2={'#C9A33A'} x={50} y={46} />
      <AbsoluteFill style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: '0 120px 40px' }}>
        <div style={{ width: 600, display: 'flex', flexDirection: 'column', gap: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, opacity: headP }}>
            <PersonBadge who="minh" size={54} />
            <span style={{ fontFamily: F.display, fontWeight: 600, fontSize: 26, color }}>For Minh</span>
            <span style={{ fontFamily: F.text, fontWeight: 700, fontSize: 18, letterSpacing: 4, color: 'rgba(242,244,239,0.45)', marginLeft: 8 }}>05/08 · CAMERA</span>
          </div>
          <Headline text={headline} dot={color} p={headP} color="#F2F4EF" size={92} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 6 }}>
            {bullets.map((b, i) => (
              <BulletRow key={b.text} bullet={b} active={i === activeIdx} color={color} dark />
            ))}
          </div>
        </div>
        <ZoomPhone focus={focus} width={480}>
          {phone}
        </ZoomPhone>
        <div style={{ width: 420, display: 'flex', flexDirection: 'column', alignItems: 'center', opacity: repsP, transform: `translateY(${(1 - repsP) * 30}px)` }}>
          <div style={{ fontFamily: F.text, fontWeight: 700, fontSize: 22, letterSpacing: 5, color: 'rgba(242,244,239,0.6)' }}>REPS</div>
          <div style={{ fontFamily: F.round, fontWeight: 800, fontSize: 300, lineHeight: 1, color: '#F2F4EF', transform: `scale(${pop})` }}>{reps}</div>
          <div style={{ fontFamily: F.display, fontWeight: 600, fontSize: 30, color: 'rgba(242,244,239,0.55)' }}>of 10 · counted hands-free</div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const WhoBadge: React.FC<{ who: PersonKey | 'all' }> = ({ who }) =>
  who === 'all' ? (
    <div style={{ display: 'flex' }}>
      {(['minh', 'linh', 'an'] as PersonKey[]).map((k, i) => (
        <div key={k} style={{ marginLeft: i ? -14 : 0 }}>
          <PersonBadge who={k} size={54} />
        </div>
      ))}
    </div>
  ) : (
    <PersonBadge who={who} size={54} />
  );

const Headline: React.FC<{ text: string; dot: string; p: number; color?: string; size?: number }> = ({ text, dot, p, color = C.ink, size = 104 }) => (
  <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: size, lineHeight: 0.98, letterSpacing: '-0.035em', color, opacity: p, transform: `translateY(${(1 - p) * 26}px)` }}>
    {text.split('\n').map((line, i, all) => (
      <div key={i}>
        {line}
        {i === all.length - 1 && <span style={{ color: dot }}>.</span>}
      </div>
    ))}
  </div>
);

const BulletRow: React.FC<{ bullet: Bullet; active: boolean; color: string; dark?: boolean }> = ({ bullet, active, color, dark }) => {
  const frame = useCurrentFrame();
  const p = useSpring(bullet.at - 3, 15, 160);
  if (frame < bullet.at - 4) return <div style={{ height: 54 }} />;
  const glow = interpolate(frame - bullet.at, [0, 6, 40], [0, 1, 0.65], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const on = dark ? '#F2F4EF' : C.ink;
  const off = dark ? 'rgba(242,244,239,0.5)' : C.muted;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 18, height: 54, opacity: p, transform: `translateX(${(1 - p) * -24}px)` }}>
      <div
        style={{
          width: 46,
          height: 46,
          borderRadius: '50%',
          backgroundColor: active ? color : dark ? 'rgba(242,244,239,0.12)' : C.accentSoft,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: active ? `0 0 0 ${8 * glow}px ${color}33` : 'none',
          flexShrink: 0,
        }}
      >
        <Icon d={ICON.check} size={24} w={2.6} color={active ? '#FFF' : dark ? '#CFE3C4' : C.accent} />
      </div>
      <span style={{ fontFamily: F.display, fontWeight: active ? 600 : 500, fontSize: 38, color: active ? on : off, letterSpacing: '-0.01em' }}>{bullet.text}</span>
    </div>
  );
};
