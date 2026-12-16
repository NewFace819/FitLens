import React from 'react';
import {
  AbsoluteFill,
  Audio,
  interpolate,
  Sequence,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { linearTiming, TransitionSeries } from '@remotion/transitions';
import { fade } from '@remotion/transitions/fade';
import { slide } from '@remotion/transitions/slide';
import { AmbientBackground } from './components/AmbientBackground';
import { ChapterBar } from './components/MotionPrimitives';
import { PhoneFrame } from './components/PhoneFrame';
import { RealAvatar } from './components/RealAvatar';
import { THEME } from './theme';

const T = 9; // ultra-snappy 0.3s beat-cut transitions
const DUR = {
  three: 225,    // 7.5s
  popup: 195,    // 6.5s
  profile: 270,  // 9.0s
  plan: 315,     // 10.5s
  library: 285,  // 9.5s
  workout: 315,  // 10.5s
  camera: 315,   // 10.5s
  outdoor: 330,  // 11.0s
  checkin: 360,  // 12.0s
  recap: 285,    // 9.5s
  outro: 285,    // 9.5s
};

export const APPLE_STYLE_FRAMES =
  Object.values(DUR).reduce((a, b) => a + b, 0) - T * (Object.keys(DUR).length - 1);

/** Apple Fitness+ style: HUGE 2–4 word kinetic punchline, zero paragraph clutter! */
const BigPunch: React.FC<{
  lines: string[];
  accentIndex?: number;
  dark?: boolean;
  delay?: number;
  chip?: string;
}> = ({ lines, accentIndex = -1, dark = false, delay = 4, chip }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const chipP = spring({ frame: frame - delay, fps, config: { damping: 14, stiffness: 150 } });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 680 }}>
      {chip && (
        <div
          style={{
            alignSelf: 'flex-start',
            padding: '8px 18px',
            borderRadius: 999,
            backgroundColor: dark ? 'rgba(143,209,79,0.18)' : THEME.sageLight,
            border: `1.5px solid ${dark ? 'rgba(143,209,79,0.45)' : THEME.sageBorder}`,
            color: dark ? THEME.lime : THEME.forest,
            fontFamily: THEME.fontBody,
            fontSize: 15,
            fontWeight: 800,
            letterSpacing: 1.8,
            opacity: chipP,
            transform: `translateY(${(1 - chipP) * 14}px)`,
          }}
        >
          {chip}
        </div>
      )}
      {lines.map((line, i) => {
        const p = spring({ frame: frame - delay - i * 7, fps, config: { damping: 14, stiffness: 140 } });
        return (
          <div
            key={i}
            style={{
              fontFamily: THEME.fontDisplay,
              fontSize: 94,
              fontWeight: 900,
              lineHeight: 0.98,
              letterSpacing: '-0.04em',
              color:
                i === accentIndex
                  ? dark
                    ? THEME.lime
                    : THEME.forest
                  : dark
                    ? '#F7FAF5'
                    : THEME.forestDark,
              opacity: p,
              transform: `translateY(${(1 - p) * 28}px)`,
            }}
          >
            {line}
          </div>
        );
      })}
    </div>
  );
};

// === 01: THREE PEOPLE — ULTRA PUNCHY ===
const S01Three: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const cards = [
    { emoji: '😮‍💨', big: '6 months off.', name: 'Minh', accent: THEME.amber, delay: 8 },
    { emoji: '🌱', big: 'Day one.', name: 'Linh', accent: '#7CC0F0', delay: 52 },
    { emoji: '🔥', big: 'Week 14.', name: 'Alex', accent: THEME.lime, delay: 96, active: true },
  ];

  return (
    <AbsoluteFill>
      <AmbientBackground variant="dark" />
      <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', padding: '0 110px' }}>
        <div style={{ display: 'flex', gap: 28, width: '100%' }}>
          {cards.map(c => {
            const p = spring({ frame: frame - c.delay, fps, config: { damping: 13, stiffness: 140 } });
            return (
              <div
                key={c.name}
                style={{
                  flex: 1,
                  padding: '44px 32px',
                  borderRadius: 36,
                  backgroundColor: c.active ? '#1A3024' : 'rgba(255,255,255,0.06)',
                  border: `2px solid ${c.active ? THEME.lime : 'rgba(255,255,255,0.12)'}`,
                  boxShadow: c.active ? '0 26px 70px rgba(143,209,79,0.24)' : 'none',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 20,
                  opacity: p,
                  transform: `translateY(${(1 - p) * 45}px) scale(${0.92 + 0.08 * p})`,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 52 }}>{c.emoji}</span>
                  {c.active && <RealAvatar size={60} ring={false} />}
                </div>
                <div style={{ fontFamily: THEME.fontDisplay, fontSize: 56, fontWeight: 900, color: c.accent, letterSpacing: '-0.03em' }}>
                  {c.big}
                </div>
                <div style={{ fontFamily: THEME.fontBody, fontSize: 26, fontWeight: 700, color: '#F7FAF5' }}>
                  {c.name}
                </div>
              </div>
            );
          })}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// === 02: FITLENS POPUP + TAP ===
const S02Popup: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const drop = spring({ frame: frame - 12, fps, config: { damping: 13, stiffness: 140 } });
  const tap = 74;
  const ripple = spring({ frame: frame - tap, fps, config: { damping: 16, stiffness: 95 } });
  const burst = frame >= 102;
  const brandP = spring({ frame: frame - 104, fps, config: { damping: 12, stiffness: 120 } });

  return (
    <AbsoluteFill>
      <AmbientBackground variant={burst ? 'warm' : 'dark'} />
      {!burst ? (
        <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center' }}>
          <div
            style={{
              width: 820,
              padding: '28px 34px',
              borderRadius: 36,
              backgroundColor: 'rgba(255,253,247,0.97)',
              boxShadow: '0 36px 90px rgba(0,0,0,0.45), 0 0 0 2px rgba(143,209,79,0.6)',
              display: 'flex',
              alignItems: 'center',
              gap: 24,
              transform: `translateY(${(1 - drop) * -200}px) scale(${frame >= tap && frame < tap + 10 ? 0.95 : 1})`,
              opacity: drop,
              position: 'relative',
            }}
          >
            <RealAvatar size={82} ring={false} />
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ fontFamily: THEME.fontDisplay, fontSize: 26, fontWeight: 900, color: THEME.forestDark }}>
                  FitLens
                </span>
                <span style={{ fontFamily: THEME.fontBody, fontSize: 18, color: THEME.muted }}>now</span>
              </div>
              <div style={{ fontFamily: THEME.fontBody, fontSize: 26, fontWeight: 600, color: THEME.ink, marginTop: 4 }}>
                Time to move — your 15-min plan is ready! 💪
              </div>
            </div>
            {frame >= tap && (
              <div
                style={{
                  position: 'absolute',
                  right: 110,
                  top: '50%',
                  width: 80 + ripple * 160,
                  height: 80 + ripple * 160,
                  borderRadius: '50%',
                  border: `6px solid ${THEME.lime}`,
                  transform: 'translate(50%, -50%)',
                  opacity: 1 - ripple,
                }}
              />
            )}
          </div>
        </AbsoluteFill>
      ) : (
        <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', gap: 18, opacity: brandP, transform: `scale(${0.86 + 0.14 * brandP})` }}>
          <RealAvatar size={172} />
          <div style={{ fontFamily: THEME.fontDisplay, fontSize: 132, fontWeight: 900, letterSpacing: '-0.045em', color: THEME.forestDark, lineHeight: 1 }}>
            FitLens
          </div>
          <div style={{ padding: '12px 34px', borderRadius: 999, backgroundColor: THEME.forest, color: '#FFF', fontFamily: THEME.fontDisplay, fontSize: 38, fontWeight: 800 }}>
            Fitness for Everyone.
          </div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};

// === 03: PROFILE, NO GEAR, AREAS TO AVOID, LEVEL 6 ===
const S03Profile: React.FC = () => {
  const frame = useCurrentFrame();
  const lvl = interpolate(frame, [20, 140], [22, 92], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const noGear = frame > 55;
  const knees = frame > 95;

  return (
    <AbsoluteFill>
      <AmbientBackground variant="warm" />
      <AbsoluteFill style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: '0 140px', gap: 70 }}>
        <BigPunch chip="PERSONALIZED" lines={['Made for', 'your body.']} accentIndex={1} />
        <PhoneFrame activeTab="Home" tiltY={-9} scale={1.04} delay={2}>
          <div style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 13, fontFamily: THEME.fontBody }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: 14, borderRadius: 22, backgroundColor: THEME.card, border: `1px solid ${THEME.cardBorder}` }}>
              <RealAvatar size={64} ring={false} />
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: 15, fontWeight: 800, color: THEME.forestDark }}>Strength · Lv 6</span>
                  <span style={{ fontSize: 11, fontWeight: 800, color: THEME.amber }}>PEAK</span>
                </div>
                <div style={{ marginTop: 8, height: 8, borderRadius: 4, backgroundColor: THEME.surface, overflow: 'hidden' }}>
                  <div style={{ width: `${lvl}%`, height: '100%', backgroundColor: THEME.amber }} />
                </div>
              </div>
            </div>
            <div style={{ padding: 14, borderRadius: 20, backgroundColor: THEME.card, border: `1px solid ${THEME.cardBorder}`, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ fontSize: 11, fontWeight: 800, color: THEME.forest }}>GOAL & EQUIPMENT</div>
              <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
                <span style={{ padding: '7px 12px', borderRadius: 14, backgroundColor: THEME.forest, color: '#FFF', fontSize: 12, fontWeight: 700 }}>✓ Beginner</span>
                <span style={{ padding: '7px 12px', borderRadius: 14, backgroundColor: noGear ? THEME.forest : THEME.surface, color: noGear ? '#FFF' : THEME.ink, fontSize: 12, fontWeight: 700 }}>
                  {noGear ? '✓ No equipment' : 'No equipment'}
                </span>
                <span style={{ padding: '7px 12px', borderRadius: 14, backgroundColor: THEME.surface, color: THEME.ink, fontSize: 12, fontWeight: 700 }}>15 min</span>
              </div>
            </div>
            <div style={{ padding: 14, borderRadius: 20, backgroundColor: THEME.card, border: `1px solid ${THEME.cardBorder}`, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ fontSize: 11, fontWeight: 800, color: THEME.coral }}>AREAS TO AVOID</div>
              <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
                {['Knees', 'Lower Back', 'Shoulders', 'Wrists'].map(a => {
                  const on = a === 'Knees' && knees;
                  return (
                    <span key={a} style={{ padding: '7px 12px', borderRadius: 14, backgroundColor: on ? THEME.coral : THEME.surface, color: on ? '#FFF' : THEME.ink, fontSize: 12, fontWeight: 700 }}>
                      {on ? `⚠ ${a}` : a}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>
        </PhoneFrame>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// === 04: AI PLAN + HEATMAP + REST DAYS ===
const S04Plan: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const glow = spring({ frame: frame - 35, fps, config: { damping: 14, stiffness: 110 } });
  const days = [
    { d: 'MON', t: 'Upper Push', tag: 'Medium', c: THEME.amber, bg: THEME.amberBg, dl: 18 },
    { d: 'TUE', t: 'Rest Day', tag: 'Protected', c: THEME.mint, bg: THEME.sageLight, dl: 36 },
    { d: 'WED', t: 'Core Flow', tag: 'Easy', c: THEME.forest, bg: THEME.sageLight, dl: 54 },
    { d: 'FRI', t: 'Full Strength', tag: 'Hard', c: THEME.coral, bg: THEME.coralBg, dl: 72 },
  ];

  return (
    <AbsoluteFill>
      <AmbientBackground variant="sage" />
      <AbsoluteFill style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: '0 140px', gap: 70 }}>
        <PhoneFrame activeTab="Plan" tiltY={9} scale={1.04} delay={2}>
          <div style={{ padding: '14px 18px', display: 'flex', flexDirection: 'column', gap: 11, fontFamily: THEME.fontBody }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontFamily: THEME.fontDisplay, fontSize: 23, fontWeight: 900, color: THEME.forestDark }}>Build My Week</span>
              <span style={{ padding: '5px 10px', borderRadius: 999, backgroundColor: THEME.forest, color: '#FFF', fontSize: 11, fontWeight: 800 }}>✦ Gemini AI</span>
            </div>
            <div style={{ padding: 12, borderRadius: 20, backgroundColor: THEME.card, border: `1px solid ${THEME.cardBorder}`, display: 'flex', alignItems: 'center', gap: 12 }}>
              <svg width="92" height="72" viewBox="0 0 110 86" fill="none">
                <circle cx="28" cy="11" r="6" fill="#DCE3D4" />
                <rect x="16" y="20" width="24" height="18" rx="6" fill={THEME.coral} opacity={0.3 + 0.7 * glow} />
                <rect x="20" y="40" width="16" height="12" rx="4" fill={THEME.amber} opacity={0.3 + 0.7 * glow} />
                <rect x="17" y="54" width="9" height="22" rx="4" fill="#DCE3D4" />
                <rect x="30" y="54" width="9" height="22" rx="4" fill="#DCE3D4" />
                <circle cx="80" cy="11" r="6" fill="#DCE3D4" />
                <rect x="68" y="20" width="24" height="20" rx="6" fill={THEME.coral} opacity={0.3 + 0.7 * glow} />
                <rect x="70" y="42" width="20" height="12" rx="5" fill={THEME.forest} opacity={0.3 + 0.7 * glow} />
                <rect x="69" y="56" width="9" height="20" rx="4" fill="#DCE3D4" />
                <rect x="82" y="56" width="9" height="20" rx="4" fill="#DCE3D4" />
              </svg>
              <div>
                <div style={{ fontSize: 13, fontWeight: 800, color: THEME.ink }}>Muscle Heatmap</div>
                <div style={{ fontSize: 11, color: THEME.muted }}>Front & Back · Offline fallback</div>
              </div>
            </div>
            {days.map(s => {
              const p = spring({ frame: frame - s.dl, fps, config: { damping: 14, stiffness: 140 } });
              return (
                <div key={s.d} style={{ padding: '11px 13px', borderRadius: 16, backgroundColor: THEME.card, border: `1px solid ${THEME.cardBorder}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center', opacity: p, transform: `translateX(${(1 - p) * 26}px)` }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ width: 38, textAlign: 'center', padding: '5px 0', borderRadius: 10, backgroundColor: THEME.surface, fontSize: 10, fontWeight: 800, color: THEME.forest }}>{s.d}</span>
                    <span style={{ fontSize: 14, fontWeight: 700, color: THEME.ink }}>{s.t}</span>
                  </div>
                  <span style={{ padding: '4px 9px', borderRadius: 999, backgroundColor: s.bg, color: s.c, fontSize: 10, fontWeight: 800 }}>{s.tag}</span>
                </div>
              );
            })}
          </div>
        </PhoneFrame>
        <BigPunch chip="GEMINI AI PLANNER" lines={['AI builds', 'your week.']} accentIndex={0} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// === 05: WORKOUT LIBRARY — EASY/MED/HARD + SAFE FOR ME + QUICK EXERCISE ===
const S05Library: React.FC = () => {
  const frame = useCurrentFrame();
  const safeOn = frame >= 70;
  const list = [
    { name: 'Wall Push-Up', level: 'Easy', c: THEME.forest, bg: THEME.sageLight, safe: true },
    { name: 'Dead Bug', level: 'Medium', c: THEME.amber, bg: THEME.amberBg, safe: true },
    { name: 'Bench Press', level: 'Hard', c: THEME.coral, bg: THEME.coralBg, safe: true },
    { name: 'Goblet Squat', level: 'Medium', c: THEME.amber, bg: THEME.amberBg, safe: false },
  ].filter(e => (!safeOn ? true : e.safe));

  return (
    <AbsoluteFill>
      <AmbientBackground variant="warm" />
      <AbsoluteFill style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: '0 140px', gap: 70 }}>
        <BigPunch chip="WORKOUT LIBRARY" lines={['Safe for', 'your body.']} accentIndex={1} />
        <PhoneFrame activeTab="Plan" tiltY={-9} scale={1.04} delay={2}>
          <div style={{ padding: '14px 18px', display: 'flex', flexDirection: 'column', gap: 11, fontFamily: THEME.fontBody }}>
            <div style={{ fontFamily: THEME.fontDisplay, fontSize: 23, fontWeight: 900, color: THEME.forestDark }}>Workout Library</div>
            <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
              <span style={{ padding: '6px 13px', borderRadius: 999, backgroundColor: safeOn ? THEME.forest : THEME.card, color: safeOn ? '#FFF' : THEME.ink, border: `1.5px solid ${safeOn ? THEME.forest : THEME.cardBorder}`, fontSize: 12, fontWeight: 800 }}>
                🛡️ Safe for me {safeOn ? '✓' : ''}
              </span>
              <span style={{ padding: '6px 11px', borderRadius: 999, backgroundColor: THEME.sageLight, color: THEME.forest, fontSize: 11, fontWeight: 800 }}>Quick 1-Ex</span>
              <span style={{ padding: '6px 11px', borderRadius: 999, backgroundColor: THEME.surface, color: THEME.ink, fontSize: 11, fontWeight: 700 }}>How to</span>
            </div>
            {list.map(ex => (
              <div key={ex.name} style={{ padding: '13px 15px', borderRadius: 18, backgroundColor: THEME.card, border: `1px solid ${ex.safe ? THEME.cardBorder : THEME.coral}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 15, fontWeight: 700, color: THEME.ink }}>{ex.name}</span>
                <span style={{ padding: '4px 10px', borderRadius: 999, backgroundColor: ex.bg, color: ex.c, fontSize: 11, fontWeight: 800 }}>{ex.level}</span>
              </div>
            ))}
          </div>
        </PhoneFrame>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// === 06: ACTIVE WORKOUT — USE LAST TIME + REST TIMER + I FEEL PAIN ===
const S06Workout: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const filled = frame >= 60;
  const painTapped = frame >= 185;
  const restSec = Math.max(0, 45 - Math.floor(Math.max(0, frame - 70) / 12));
  const painPop = spring({ frame: frame - 185, fps, config: { damping: 14, stiffness: 130 } });

  return (
    <AbsoluteFill>
      <AmbientBackground variant="sage" />
      <AbsoluteFill style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: '0 140px', gap: 70 }}>
        <PhoneFrame activeTab="none" tiltY={9} scale={1.04} delay={2}>
          <div style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 13, fontFamily: THEME.fontBody }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontFamily: THEME.fontDisplay, fontSize: 22, fontWeight: 900, color: THEME.forestDark }}>Dumbbell Press</span>
              <span style={{ padding: '5px 11px', borderRadius: 999, backgroundColor: THEME.sageLight, color: THEME.forest, fontSize: 12, fontWeight: 800 }}>
                Rest 0:{String(restSec).padStart(2, '0')}
              </span>
            </div>

            {/* Sets table with Use Last Time */}
            <div style={{ padding: 14, borderRadius: 20, backgroundColor: THEME.card, border: `1px solid ${THEME.cardBorder}`, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 11, fontWeight: 800, color: THEME.muted }}>SET 1 · TARGET 10 REPS</span>
                <span style={{ padding: '4px 10px', borderRadius: 999, backgroundColor: filled ? THEME.forest : THEME.sageLight, color: filled ? '#FFF' : THEME.forest, fontSize: 11, fontWeight: 800 }}>
                  {filled ? '✓ Use last time' : 'Use last time'}
                </span>
              </div>
              <div style={{ display: 'flex', gap: 10 }}>
                <div style={{ flex: 1, padding: '12px 0', borderRadius: 14, backgroundColor: THEME.surface, textAlign: 'center' }}>
                  <div style={{ fontSize: 10, color: THEME.muted, fontWeight: 700 }}>WEIGHT</div>
                  <div style={{ fontSize: 22, fontWeight: 900, color: THEME.forestDark }}>{filled ? '12 kg' : '—'}</div>
                </div>
                <div style={{ flex: 1, padding: '12px 0', borderRadius: 14, backgroundColor: THEME.surface, textAlign: 'center' }}>
                  <div style={{ fontSize: 10, color: THEME.muted, fontWeight: 700 }}>REPS</div>
                  <div style={{ fontSize: 22, fontWeight: 900, color: THEME.forestDark }}>{filled ? '10' : '—'}</div>
                </div>
              </div>
            </div>

            {/* I Feel Pain Safety Button */}
            <div
              style={{
                padding: '13px 16px',
                borderRadius: 18,
                backgroundColor: painTapped ? THEME.coral : THEME.coralBg,
                border: `1.5px solid ${THEME.coral}`,
                color: painTapped ? '#FFF' : THEME.coral,
                textAlign: 'center',
                fontSize: 15,
                fontWeight: 800,
              }}
            >
              {painTapped ? '🛑 Session Paused Safely' : 'I feel pain'}
            </div>

            {painTapped && (
              <div style={{ padding: 13, borderRadius: 18, backgroundColor: THEME.forestDark, color: '#FFF', fontSize: 12, fontWeight: 700, opacity: painPop, transform: `translateY(${(1 - painPop) * 14}px)` }}>
                ✓ Progress saved on device · Check-in ready
              </div>
            )}
          </div>
        </PhoneFrame>
        <BigPunch chip="IN-WORKOUT" lines={painTapped ? ['Feel pain?', 'Stop safely.'] : ['Train', 'smarter.']} accentIndex={1} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// === 07: ON-DEVICE CAMERA AI POSE TRACKER ===
const S07Camera: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const repCycle = 42;
  const reps = Math.min(10, Math.floor((frame + 6) / repCycle) + 1);
  const phase = ((frame + 6) % repCycle) / repCycle;
  const depth = Math.sin(phase * Math.PI);
  const hipY = 230 + depth * 56;
  const kneeX = 22 + depth * 28;
  const kneeY = 306 + depth * 12;
  const shY = 150 + depth * 48;
  const headY = 108 + depth * 46;
  const repPop = spring({ frame: (frame + 6) % repCycle, fps, config: { damping: 11, stiffness: 200 } });

  return (
    <AbsoluteFill>
      <AmbientBackground variant="dark" />
      <AbsoluteFill style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: '0 140px', gap: 70 }}>
        <BigPunch chip="ON-DEVICE POSE AI" lines={['Hands-free.', 'Zero video', 'saved.']} accentIndex={0} dark />
        <PhoneFrame activeTab="none" tiltY={-9} scale={1.04} delay={2} darkScreen>
          <div style={{ width: '100%', height: '100%', background: 'radial-gradient(circle at 50% 40%, #1F3229 0%, #0D1511 100%)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: 18, fontFamily: THEME.fontBody }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ padding: '6px 12px', borderRadius: 999, backgroundColor: 'rgba(143,209,79,0.2)', border: `1px solid ${THEME.lime}`, color: THEME.lime, fontSize: 11, fontWeight: 800 }}>● RAM ONLY</span>
              <span style={{ padding: '6px 11px', borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.12)', color: '#FFF', fontSize: 11, fontWeight: 700 }}>Camera Practice</span>
            </div>
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <svg width="310" height="420" viewBox="0 0 320 440" fill="none">
                <g stroke={depth > 0.65 ? THEME.lime : '#7FD8A8'} strokeWidth="5.5" strokeLinecap="round">
                  <line x1="160" y1={shY} x2="160" y2={hipY} />
                  <line x1="122" y1={shY + 6} x2="198" y2={shY + 6} />
                  <line x1="122" y1={shY + 6} x2={96 - depth * 10} y2={shY + 42 - depth * 12} />
                  <line x1="198" y1={shY + 6} x2={224 + depth * 10} y2={shY + 42 - depth * 12} />
                  <line x1="145" y1={hipY} x2={160 - kneeX} y2={kneeY} />
                  <line x1="175" y1={hipY} x2={160 + kneeX} y2={kneeY} />
                  <line x1={160 - kneeX} y1={kneeY} x2="134" y2="390" />
                  <line x1={160 + kneeX} y1={kneeY} x2="186" y2="390" />
                </g>
                <circle cx="160" cy={headY} r="22" stroke={THEME.lime} strokeWidth="4" fill="rgba(143,209,79,0.16)" />
                {[[122, shY + 6], [198, shY + 6], [145, hipY], [175, hipY], [160 - kneeX, kneeY], [160 + kneeX, kneeY], [134, 390], [186, 390]].map(([cx, cy], i) => (
                  <circle key={i} cx={cx} cy={cy} r="6.5" fill="#FFF" stroke={THEME.forest} strokeWidth="2.5" />
                ))}
              </svg>
            </div>
            <div style={{ padding: '14px 18px', borderRadius: 22, backgroundColor: 'rgba(255,253,247,0.12)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ fontFamily: THEME.fontDisplay, fontSize: 50, fontWeight: 900, color: '#FFF', transform: `scale(${0.92 + 0.14 * repPop})` }}>
                {reps}<span style={{ fontSize: 22, opacity: 0.55 }}> / 10</span>
              </div>
              <span style={{ padding: '10px 18px', borderRadius: 14, backgroundColor: THEME.lime, color: THEME.forestDeep, fontSize: 14, fontWeight: 800 }}>Save reps</span>
            </div>
          </div>
        </PhoneFrame>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// === 08: OUTDOOR GPS + HEALTH CONNECT STEPS -> KM ===
const S08Outdoor: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const prog = interpolate(frame, [15, 220], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const km = (prog * 5.24).toFixed(2);
  const steps = Math.round(interpolate(frame, [20, 220], [2400, 8420], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }));
  const syncedKm = (steps * 0.00075).toFixed(2);
  const dash = 460 * (1 - prog);

  return (
    <AbsoluteFill>
      <AmbientBackground variant="warm" />
      <AbsoluteFill style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: '0 140px', gap: 70 }}>
        <PhoneFrame activeTab="Home" tiltY={9} scale={1.04} delay={2}>
          <div style={{ padding: '14px 18px', display: 'flex', flexDirection: 'column', gap: 11, fontFamily: THEME.fontBody }}>
            <div style={{ display: 'flex', gap: 7 }}>
              {['🚶 Walk', '🏃 Run', '🥾 Hike'].map((m, i) => (
                <span key={m} style={{ flex: 1, textAlign: 'center', padding: '7px 0', borderRadius: 14, backgroundColor: i === 1 ? THEME.forest : THEME.surface, color: i === 1 ? '#FFF' : THEME.ink, fontSize: 12, fontWeight: 800 }}>
                  {m}
                </span>
              ))}
            </div>
            <div style={{ height: 215, borderRadius: 22, backgroundColor: '#E8EFE2', border: `1px solid ${THEME.sageBorder}`, position: 'relative', overflow: 'hidden' }}>
              <svg width="338" height="215" viewBox="0 0 338 215" fill="none">
                <path d="M0 155 Q90 115 170 150 T338 130 V215 H0 Z" fill="#D4E6E8" />
                <path d="M44 166 C55 104, 95 58, 152 64 C210 70, 224 122, 274 108 C306 100, 304 54, 266 42" stroke={THEME.forest} strokeWidth="6" strokeLinecap="round" strokeDasharray={460} strokeDashoffset={dash} />
                <circle cx="44" cy="166" r="7" fill={THEME.forest} stroke="#FFF" strokeWidth="3" />
              </svg>
              <div style={{ position: 'absolute', bottom: 10, left: 10, right: 10, padding: '9px 14px', borderRadius: 15, backgroundColor: 'rgba(255,253,247,0.95)', display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ fontSize: 18, fontWeight: 900, color: THEME.forestDark }}>{km} km</span>
                <span style={{ fontSize: 16, fontWeight: 800, color: THEME.forest }}>5:38 /km</span>
              </div>
            </div>
            <div style={{ padding: 14, borderRadius: 20, backgroundColor: THEME.card, border: `1px solid ${THEME.cardBorder}`, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 10, fontWeight: 800, color: THEME.forest }}>HEALTH CONNECT · 90 DAYS</span>
                <span style={{ padding: '4px 9px', borderRadius: 999, backgroundColor: THEME.sageLight, color: THEME.forest, fontSize: 11, fontWeight: 800 }}>→ {syncedKm} km</span>
              </div>
              <div style={{ fontFamily: THEME.fontDisplay, fontSize: 28, fontWeight: 900, color: THEME.forestDark }}>
                {steps.toLocaleString('en')} <span style={{ fontSize: 13, color: THEME.muted }}>steps</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'flex-end', gap: 7, height: 56 }}>
                {[0.6, 0.85, 0.5, 0.95, 0.78, 1, 0.88].map((r, i) => {
                  const bp = spring({ frame: frame - 30 - i * 6, fps, config: { damping: 14, stiffness: 120 } });
                  return <div key={i} style={{ flex: 1, height: Math.max(8, 52 * r * bp), borderRadius: 6, backgroundColor: i === 6 ? THEME.forest : THEME.mint }} />;
                })}
              </div>
            </div>
          </div>
        </PhoneFrame>
        <BigPunch chip="OUTDOOR & STEPS" lines={['Take it', 'outside.']} accentIndex={1} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// === 09: ADAPTIVE CHECK-IN + VERTICAL SHARE CARD + STREAK + ASK FITLENS ===
const S09CheckInInsights: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const phase2 = frame >= 180;
  const sharePop = spring({ frame: frame - 55, fps, config: { damping: 13, stiffness: 120 } });

  return (
    <AbsoluteFill>
      <AmbientBackground variant="sage" />
      <AbsoluteFill style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: '0 140px', gap: 60 }}>
        <BigPunch
          chip={phase2 ? 'HISTORY & INSIGHTS' : 'ADAPTIVE CHECK-IN'}
          lines={phase2 ? ['Keep your', 'rhythm.'] : ['Your plan', 'adapts.']}
          accentIndex={1}
        />
        <PhoneFrame activeTab={phase2 ? 'Insights' : 'History'} tiltY={-9} scale={1.04} delay={2}>
          {!phase2 ? (
            <div style={{ padding: '14px 18px', display: 'flex', flexDirection: 'column', gap: 11, fontFamily: THEME.fontBody }}>
              <div style={{ fontFamily: THEME.fontDisplay, fontSize: 22, fontWeight: 900, color: THEME.forestDark }}>Check-In & Share</div>
              <div style={{ padding: 12, borderRadius: 18, backgroundColor: THEME.card, border: `1px solid ${THEME.cardBorder}` }}>
                <div style={{ fontSize: 12, fontWeight: 800, color: THEME.amber, marginBottom: 6 }}>RPE 8.5/10 · Knees Sore</div>
                <div style={{ padding: 10, borderRadius: 12, backgroundColor: THEME.forestDark, color: THEME.lime, fontSize: 12, fontWeight: 800 }}>
                  ✦ Next week auto-lightened ✓
                </div>
              </div>
              {/* Vertical Branded Share Card preview */}
              <div style={{ padding: 16, borderRadius: 22, background: `linear-gradient(155deg, ${THEME.forest} 0%, ${THEME.forestDeep} 100%)`, color: '#FFF', display: 'flex', flexDirection: 'column', gap: 10, opacity: sharePop, transform: `scale(${0.92 + 0.08 * sharePop})` }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 11, fontWeight: 800, color: THEME.lime }}>FITLENS SHARE CARD</span>
                  <RealAvatar size={34} ring={false} />
                </div>
                <div style={{ fontFamily: THEME.fontDisplay, fontSize: 24, fontWeight: 900 }}>Upper Body Done!</div>
                <div style={{ fontSize: 12, opacity: 0.85 }}>32 min · 14 sets · 5,240 kg · Effort 8/10</div>
              </div>
            </div>
          ) : (
            <div style={{ padding: '14px 18px', display: 'flex', flexDirection: 'column', gap: 11, fontFamily: THEME.fontBody }}>
              <div style={{ padding: 14, borderRadius: 20, backgroundColor: THEME.card, border: `1px solid ${THEME.cardBorder}` }}>
                <div style={{ fontSize: 11, fontWeight: 800, color: THEME.forest }}>RHYTHM STREAK</div>
                <div style={{ fontFamily: THEME.fontDisplay, fontSize: 28, fontWeight: 900, color: THEME.forestDark }}>14 Weeks 🔥</div>
                <div style={{ fontSize: 11, color: THEME.muted }}>Goal changes start next Monday</div>
              </div>
              <div style={{ padding: 14, borderRadius: 20, backgroundColor: THEME.forestDark, color: '#FFF', display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ fontSize: 11, fontWeight: 800, color: THEME.lime }}>✦ ASK FITLENS</div>
                <div style={{ fontSize: 13, fontWeight: 600, lineHeight: 1.35 }}>
                  “Your upper body volume rose 18% this month — great steady pace!”
                </div>
              </div>
              <div style={{ padding: 12, borderRadius: 16, backgroundColor: THEME.card, border: `1px solid ${THEME.cardBorder}`, fontSize: 12, fontWeight: 700, color: THEME.ink }}>
                📖 Training Guides · Bulk History Sync
              </div>
            </div>
          )}
        </PhoneFrame>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// === 10: YEARLY ACTIVITY RECAP FLIPBOOK ===
const S10Recap: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = spring({ frame: frame - 10, fps, config: { damping: 13, stiffness: 110 } });

  return (
    <AbsoluteFill>
      <AmbientBackground variant="dark" />
      <AbsoluteFill style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: '0 140px', gap: 70 }}>
        <div style={{ transform: `scale(${0.92 + 0.08 * pop})`, opacity: pop }}>
          <div style={{ width: 420, padding: '38px 32px', borderRadius: 38, background: 'linear-gradient(145deg, #2C2559 0%, #172B22 100%)', border: '2px solid rgba(143,209,79,0.45)', boxShadow: '0 40px 100px rgba(0,0,0,0.55)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16, textAlign: 'center', color: '#FFF' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', fontSize: 13, fontWeight: 700, opacity: 0.85 }}>
              <span>ACTIVITY RECAP 26</span>
              <span>🔊 Offline Music</span>
            </div>
            <RealAvatar size={110} />
            <div style={{ fontFamily: THEME.fontDisplay, fontSize: 44, fontWeight: 900, lineHeight: 1.05 }}>
              118 Workouts
            </div>
            <div style={{ fontFamily: THEME.fontBody, fontSize: 20, color: THEME.lime, fontWeight: 700 }}>
              1.8M Steps · 14-Week Streak
            </div>
          </div>
        </div>
        <BigPunch chip="YEARLY RECAP" lines={['Your year.', 'Your story.']} accentIndex={1} dark />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// === 11: GRAND FINALE — FITNESS FOR EVERYONE ===
const S11Outro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const logoP = spring({ frame: frame - 18, fps, config: { damping: 12, stiffness: 120 } });
  const ctaP = spring({ frame: frame - 48, fps, config: { damping: 14, stiffness: 110 } });

  return (
    <AbsoluteFill>
      <AmbientBackground variant="dark" />
      <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', gap: 20 }}>
        <div style={{ display: 'flex', gap: 16 }}>
          {['✓ Minh · Back on Track', '✓ Linh · Loving Day 1', '✓ Alex · Week 14+'].map((t, i) => {
            const p = spring({ frame: frame - 6 - i * 7, fps, config: { damping: 13, stiffness: 140 } });
            return (
              <span key={t} style={{ padding: '10px 22px', borderRadius: 999, backgroundColor: 'rgba(143,209,79,0.16)', border: '1px solid rgba(143,209,79,0.45)', color: THEME.lime, fontFamily: THEME.fontBody, fontSize: 19, fontWeight: 800, opacity: p, transform: `translateY(${(1 - p) * 18}px)` }}>
                {t}
              </span>
            );
          })}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, opacity: logoP, transform: `scale(${0.88 + 0.12 * logoP})` }}>
          <RealAvatar size={160} />
          <div style={{ fontFamily: THEME.fontDisplay, fontSize: 138, fontWeight: 900, letterSpacing: '-0.045em', color: '#F7FAF5', lineHeight: 1 }}>
            FitLens
          </div>
          <div style={{ fontFamily: THEME.fontDisplay, fontSize: 54, fontWeight: 800, color: THEME.lime }}>
            Fitness for Everyone.
          </div>
        </div>
        <div style={{ marginTop: 8, padding: '14px 36px', borderRadius: 999, backgroundColor: THEME.lime, color: THEME.forestDeep, fontFamily: THEME.fontDisplay, fontSize: 22, fontWeight: 800, opacity: ctaP, boxShadow: '0 16px 40px rgba(143,209,79,0.34)' }}>
          Private · Local-First · No Ads
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// === MAIN APPLE FITNESS+ STYLE COMPOSITION (~103s, 11 SNAPPY SCENES, ALL 19 FEATURES) ===
export const FitLensAppleStyle: React.FC = () => {
  const { durationInFrames } = useVideoConfig();
  const timing = linearTiming({ durationInFrames: T });

  const keys = Object.keys(DUR) as (keyof typeof DUR)[];
  const starts: Record<string, number> = {};
  let cursor = 0;
  for (const k of keys) {
    starts[k] = cursor;
    cursor += DUR[k] - T;
  }

  const vos = [
    { file: 'vo-apple/ap_01_three.mp3', from: starts.three + 8 },
    { file: 'vo-apple/ap_02_popup.mp3', from: starts.popup + 12 },
    { file: 'vo-apple/ap_03_profile.mp3', from: starts.profile + 10 },
    { file: 'vo-apple/ap_04_plan.mp3', from: starts.plan + 10 },
    { file: 'vo-apple/ap_05_library.mp3', from: starts.library + 10 },
    { file: 'vo-apple/ap_06_workout.mp3', from: starts.workout + 10 },
    { file: 'vo-apple/ap_07_camera.mp3', from: starts.camera + 10 },
    { file: 'vo-apple/ap_08_outdoor.mp3', from: starts.outdoor + 10 },
    { file: 'vo-apple/ap_09_checkin.mp3', from: starts.checkin + 10 },
    { file: 'vo-apple/ap_10_recap.mp3', from: starts.recap + 12 },
    { file: 'vo-apple/ap_11_outro.mp3', from: starts.outro + 12 },
  ];

  return (
    <AbsoluteFill>
      {/* High-energy driving electronic dance/fitness track (Raving Energy — Kevin MacLeod, CC BY 4.0) */}
      <Audio
        src={staticFile('bgm-energy.mp3')}
        loop
        volume={f =>
          interpolate(
            f,
            [0, 15, durationInFrames - 45, durationInFrames],
            [0, 0.28, 0.34, 0],
            { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
          )
        }
      />
      {vos.map(v => (
        <Sequence key={v.file} from={v.from} layout="none">
          <Audio src={staticFile(v.file)} volume={1.0} />
        </Sequence>
      ))}

      <TransitionSeries>
        <TransitionSeries.Sequence durationInFrames={DUR.three}><S01Three /></TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={fade()} timing={timing} />
        <TransitionSeries.Sequence durationInFrames={DUR.popup}><S02Popup /></TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={slide({ direction: 'from-bottom' })} timing={timing} />
        <TransitionSeries.Sequence durationInFrames={DUR.profile}><S03Profile /></TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={slide({ direction: 'from-right' })} timing={timing} />
        <TransitionSeries.Sequence durationInFrames={DUR.plan}><S04Plan /></TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={slide({ direction: 'from-left' })} timing={timing} />
        <TransitionSeries.Sequence durationInFrames={DUR.library}><S05Library /></TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={fade()} timing={timing} />
        <TransitionSeries.Sequence durationInFrames={DUR.workout}><S06Workout /></TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={slide({ direction: 'from-bottom' })} timing={timing} />
        <TransitionSeries.Sequence durationInFrames={DUR.camera}><S07Camera /></TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={slide({ direction: 'from-right' })} timing={timing} />
        <TransitionSeries.Sequence durationInFrames={DUR.outdoor}><S08Outdoor /></TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={slide({ direction: 'from-left' })} timing={timing} />
        <TransitionSeries.Sequence durationInFrames={DUR.checkin}><S09CheckInInsights /></TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={fade()} timing={timing} />
        <TransitionSeries.Sequence durationInFrames={DUR.recap}><S10Recap /></TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={fade()} timing={timing} />
        <TransitionSeries.Sequence durationInFrames={DUR.outro}><S11Outro /></TransitionSeries.Sequence>
      </TransitionSeries>

      <ChapterBar totalFrames={durationInFrames} />
    </AbsoluteFill>
  );
};
