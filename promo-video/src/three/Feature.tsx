import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { Mascot } from './Mascot';
import { C, F, PEOPLE, type PersonKey } from './tokens';
import { Backdrop, Icon, ICON, useSpring } from './ui';

export const PersonBadge: React.FC<{ who: PersonKey; size?: number; mood?: string }> = ({ who, size = 54, mood }) => {
  const p = PEOPLE[who];
  return (
    <div style={{ width: size, height: size, borderRadius: '50%', backgroundColor: p.soft, border: `2px solid ${p.color}55`, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', flexShrink: 0 }}>
      <Mascot mood={mood ?? p.mood} size={size * 0.82} glow={false} />
    </div>
  );
};

export type Bullet = { text: string; at: number };

const TOTAL_FEATURES = 8;

/**
 * One feature = one clear message: number + who it's for, a big app-style headline,
 * and benefit lines that appear exactly when the narrator says them (the phone spotlights the same thing).
 */
export const FeatureScene: React.FC<{
  index: number;
  label: string;
  who: PersonKey | 'all';
  headline: string;
  bullets: Bullet[];
  phone: React.ReactNode;
  side?: 'left' | 'right';
  glow?: string;
}> = ({ index, label, who, headline, bullets, phone, side = 'right', glow }) => {
  const frame = useCurrentFrame();
  const eyebrowP = useSpring(4);
  const headP = useSpring(9, 15, 110);
  const personColor = who === 'all' ? C.accent : PEOPLE[who].color;
  const activeIdx = bullets.reduce((acc, b, i) => (frame >= b.at ? i : acc), -1);

  const text = (
    <div style={{ width: 760, display: 'flex', flexDirection: 'column', gap: 26 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 18, opacity: eyebrowP, transform: `translateY(${(1 - eyebrowP) * 14}px)` }}>
        <span style={{ fontFamily: F.text, fontWeight: 700, fontSize: 19, letterSpacing: 4, color: C.muted }}>
          {String(index).padStart(2, '0')} / {String(TOTAL_FEATURES).padStart(2, '0')} · {label.toUpperCase()}
        </span>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 14, opacity: eyebrowP }}>
        {who === 'all' ? (
          <div style={{ display: 'flex' }}>
            {(['minh', 'linh', 'an'] as PersonKey[]).map((k, i) => (
              <div key={k} style={{ marginLeft: i ? -14 : 0 }}>
                <PersonBadge who={k} size={50} />
              </div>
            ))}
          </div>
        ) : (
          <PersonBadge who={who} size={50} />
        )}
        <span style={{ fontFamily: F.display, fontWeight: 600, fontSize: 24, color: personColor }}>
          {who === 'all' ? 'For all three' : `For ${PEOPLE[who].name}`}
        </span>
      </div>

      <div
        style={{
          fontFamily: F.display,
          fontWeight: 700,
          fontSize: 100,
          lineHeight: 0.98,
          letterSpacing: '-0.035em',
          color: C.ink,
          opacity: headP,
          transform: `translateY(${(1 - headP) * 26}px)`,
        }}
      >
        {headline.split('\n').map((line, i, all) => (
          <div key={i}>
            {line}
            {i === all.length - 1 && <span style={{ color: personColor }}>.</span>}
          </div>
        ))}
      </div>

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
          padding: '0 150px 70px',
        }}
      >
        {text}
        <div style={{ width: 560, display: 'flex', justifyContent: 'center', transform: 'scale(1.1)' }}>{phone}</div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const BulletRow: React.FC<{ bullet: Bullet; active: boolean; color: string }> = ({ bullet, active, color }) => {
  const frame = useCurrentFrame();
  const p = useSpring(bullet.at - 3, 15, 160);
  if (frame < bullet.at - 4) return <div style={{ height: 52 }} />;
  const glow = interpolate(frame - bullet.at, [0, 6, 40], [0, 1, 0.65], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 18, height: 52, opacity: p, transform: `translateX(${(1 - p) * -24}px)` }}>
      <div
        style={{
          width: 44,
          height: 44,
          borderRadius: '50%',
          backgroundColor: active ? color : C.accentSoft,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: active ? `0 0 0 ${8 * glow}px ${color}22` : 'none',
        }}
      >
        <Icon d={ICON.check} size={24} w={2.6} color={active ? '#FFF' : C.accent} />
      </div>
      <span style={{ fontFamily: F.display, fontWeight: active ? 600 : 500, fontSize: 36, color: active ? C.ink : C.muted, letterSpacing: '-0.01em' }}>
        {bullet.text}
      </span>
    </div>
  );
};
