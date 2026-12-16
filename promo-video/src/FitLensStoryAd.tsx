import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Img,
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
import { ChapterBar, FeaturePill, SceneHeader } from './components/MotionPrimitives';
import { PhoneFrame } from './components/PhoneFrame';
import { RealAvatar } from './components/RealAvatar';
import { Scene4CameraWorkout } from './scenes/Scene4CameraWorkout';
import { Scene5RunSteps } from './scenes/Scene5RunSteps';
import { THEME } from './theme';

const T = 10; // snappy 0.33s transitions
const DUR = {
  threePeople: 255, // 8.5s
  popup: 210,       // 7.0s
  onboarding: 265,  // 8.8s
  planner: 295,     // 9.8s
  library: 265,     // 8.8s
  camera: 325,      // 10.8s
  outdoor: 295,     // 9.8s
  recap: 350,       // 11.7s
  outro: 260,       // 8.7s
};

export const STORY_AD_FRAMES =
  DUR.threePeople +
  DUR.popup +
  DUR.onboarding +
  DUR.planner +
  DUR.library +
  DUR.camera +
  DUR.outdoor +
  DUR.recap +
  DUR.outro -
  T * 8;

// === SCENE 1: THREE REAL PEOPLE ===
const SceneThreePeople: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const people = [
    {
      emoji: '😮‍💨',
      badge: 'QUIT GYM · 6 MONTHS AGO',
      name: 'Minh',
      quote: '“I stopped going for months… restarting feels so heavy.”',
      accent: THEME.amber,
      bg: '#2A2319',
      delay: 14,
    },
    {
      emoji: '🌱',
      badge: 'FIRST DAY EVER',
      name: 'Linh',
      quote: '“Total beginner. No equipment. No idea what to do first.”',
      accent: '#78B8E6',
      bg: '#19252E',
      delay: 68,
    },
    {
      emoji: '🔥',
      badge: 'ALREADY ON FITLENS',
      name: 'Alex',
      quote: '“14-week streak! Calm plan, zero burnout, loving every day.”',
      accent: THEME.lime,
      bg: '#1A2D23',
      delay: 122,
      active: true,
    },
  ];

  const titleP = spring({ frame: frame - 4, fps, config: { damping: 16, stiffness: 130 } });

  return (
    <AbsoluteFill>
      <AmbientBackground variant="dark" />
      <AbsoluteFill
        style={{
          justifyContent: 'center',
          alignItems: 'center',
          padding: '0 110px',
          gap: 44,
        }}
      >
        <div
          style={{
            fontFamily: THEME.fontDisplay,
            fontSize: 68,
            fontWeight: 900,
            color: '#F7FAF5',
            letterSpacing: '-0.03em',
            textAlign: 'center',
            opacity: titleP,
            transform: `translateY(${(1 - titleP) * 22}px)`,
          }}
        >
          Three people. <span style={{ color: THEME.lime }}>Three different starts.</span>
        </div>

        <div style={{ display: 'flex', gap: 30, width: '100%' }}>
          {people.map(person => {
            const p = spring({
              frame: frame - person.delay,
              fps,
              config: { damping: 14, stiffness: 115 },
            });
            return (
              <div
                key={person.name}
                style={{
                  flex: 1,
                  padding: '32px 28px',
                  borderRadius: 32,
                  backgroundColor: person.bg,
                  border: `2px solid ${person.active ? THEME.lime : 'rgba(255,255,255,0.12)'}`,
                  boxShadow: person.active
                    ? '0 24px 60px rgba(143,209,79,0.22)'
                    : '0 20px 50px rgba(0,0,0,0.35)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 18,
                  opacity: p,
                  transform: `translateY(${(1 - p) * 40}px) scale(${0.94 + 0.06 * p})`,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div
                    style={{
                      width: 68,
                      height: 68,
                      borderRadius: '50%',
                      backgroundColor: 'rgba(255,255,255,0.08)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 36,
                    }}
                  >
                    {person.emoji}
                  </div>
                  {person.active && <RealAvatar size={54} ring={false} />}
                </div>
                <div
                  style={{
                    alignSelf: 'flex-start',
                    padding: '6px 14px',
                    borderRadius: 999,
                    backgroundColor: 'rgba(255,255,255,0.08)',
                    color: person.accent,
                    fontFamily: THEME.fontBody,
                    fontSize: 13,
                    fontWeight: 800,
                    letterSpacing: 1.5,
                  }}
                >
                  {person.badge}
                </div>
                <div
                  style={{
                    fontFamily: THEME.fontDisplay,
                    fontSize: 38,
                    fontWeight: 800,
                    color: '#F7FAF5',
                  }}
                >
                  {person.name}
                </div>
                <div
                  style={{
                    fontFamily: THEME.fontBody,
                    fontSize: 23,
                    lineHeight: 1.4,
                    color: 'rgba(234,242,236,0.82)',
                  }}
                >
                  {person.quote}
                </div>
              </div>
            );
          })}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// === SCENE 2: FITLENS NOTIFICATION POPUP + TAP! ===
const ScenePopupTap: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Notification slides down at frame 18, finger taps at frame 85, zooms into FitLens brand at frame 118
  const notifDrop = spring({ frame: frame - 18, fps, config: { damping: 14, stiffness: 120 } });
  const tapFrame = 88;
  const tapRipple = spring({ frame: frame - tapFrame, fps, config: { damping: 16, stiffness: 90 } });
  const isPressed = frame >= tapFrame && frame < tapFrame + 12;
  const burstPhase = frame >= 112;
  const brandP = spring({ frame: frame - 115, fps, config: { damping: 13, stiffness: 110 } });

  return (
    <AbsoluteFill>
      <AmbientBackground variant={burstPhase ? 'warm' : 'dark'} />

      {!burstPhase ? (
        <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center' }}>
          {/* Subtle lock-screen clock */}
          <div
            style={{
              position: 'absolute',
              top: 110,
              fontFamily: THEME.fontDisplay,
              fontSize: 112,
              fontWeight: 800,
              color: 'rgba(255,255,255,0.22)',
              letterSpacing: '-0.04em',
            }}
          >
            07:30
          </div>

          {/* Notification Popup Card */}
          <div
            style={{
              width: 860,
              padding: '28px 34px',
              borderRadius: 36,
              backgroundColor: 'rgba(255, 253, 247, 0.96)',
              boxShadow:
                '0 36px 90px rgba(0,0,0,0.45), 0 0 0 2px rgba(143,209,79,0.55)',
              display: 'flex',
              alignItems: 'center',
              gap: 26,
              transform: `translateY(${(1 - notifDrop) * -220}px) scale(${isPressed ? 0.96 : 1})`,
              opacity: notifDrop,
              position: 'relative',
            }}
          >
            <RealAvatar size={84} ring={false} />
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span
                  style={{
                    fontFamily: THEME.fontDisplay,
                    fontSize: 26,
                    fontWeight: 900,
                    color: THEME.forestDark,
                  }}
                >
                  FitLens · Smart Reminder
                </span>
                <span style={{ fontFamily: THEME.fontBody, fontSize: 18, color: THEME.muted, fontWeight: 600 }}>
                  now
                </span>
              </div>
              <div
                style={{
                  fontFamily: THEME.fontBody,
                  fontSize: 24,
                  color: THEME.ink,
                  lineHeight: 1.35,
                  fontWeight: 500,
                }}
              >
                Ready for a 15-min easy session? Your personalized plan is waiting — let’s move! 💪
              </div>
            </div>

            {/* Tap ripple ring */}
            {frame >= tapFrame && (
              <div
                style={{
                  position: 'absolute',
                  right: 110,
                  top: '50%',
                  width: 90 + tapRipple * 140,
                  height: 90 + tapRipple * 140,
                  borderRadius: '50%',
                  border: `5px solid ${THEME.lime}`,
                  transform: 'translate(50%, -50%)',
                  opacity: 1 - tapRipple,
                  pointerEvents: 'none',
                }}
              />
            )}

            {/* Animated Tap Pill */}
            {frame >= 55 && (
              <div
                style={{
                  position: 'absolute',
                  right: 48,
                  bottom: -24,
                  padding: '10px 22px',
                  borderRadius: 999,
                  backgroundColor: THEME.forest,
                  color: '#FFF',
                  fontFamily: THEME.fontDisplay,
                  fontSize: 18,
                  fontWeight: 800,
                  boxShadow: '0 10px 26px rgba(24,41,33,0.35)',
                  transform: `scale(${isPressed ? 0.9 : 1})`,
                }}
              >
                👆 Tap to start
              </div>
            )}
          </div>
        </AbsoluteFill>
      ) : (
        <AbsoluteFill
          style={{
            justifyContent: 'center',
            alignItems: 'center',
            gap: 20,
            opacity: brandP,
            transform: `scale(${0.88 + 0.12 * brandP})`,
          }}
        >
          <RealAvatar size={170} />
          <div
            style={{
              fontFamily: THEME.fontDisplay,
              fontSize: 124,
              fontWeight: 900,
              letterSpacing: '-0.045em',
              color: THEME.forestDark,
              lineHeight: 1,
            }}
          >
            FitLens
          </div>
          <div
            style={{
              padding: '12px 32px',
              borderRadius: 999,
              backgroundColor: THEME.forest,
              color: '#FFFDF7',
              fontFamily: THEME.fontDisplay,
              fontSize: 36,
              fontWeight: 800,
            }}
          >
            Fitness for Everyone.
          </div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};

// === SCENE 3: PERSONALIZATION, SAFETY & REAL AVATAR LEVEL ===
const SceneOnboardingBuddy: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const lvlBar = interpolate(frame, [25, 160], [20, 88], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const kneesOn = frame > 60;
  const noGearOn = frame > 95;

  return (
    <AbsoluteFill>
      <AmbientBackground variant="warm" />
      <AbsoluteFill
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 130px',
          gap: 70,
        }}
      >
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 24 }}>
          <SceneHeader
            eyebrow="01 · MADE AROUND YOU"
            title="Your goals. Your gear. Your joints."
            subtitle="Choose beginner to advanced, train with or without equipment, mark areas to avoid, and grow your FitLens buddy."
            delay={4}
          />
          <div style={{ display: 'flex', gap: 14 }}>
            <FeaturePill icon="🛡️" label="Areas to Avoid" sublabel="Knees · Back · Shoulders" delay={24} />
            <FeaturePill icon="🏆" label="Strength Lv. 1–6" sublabel="Real FitLens mascot" delay={36} />
          </div>
        </div>

        <PhoneFrame activeTab="Home" tiltY={-9} delay={4}>
          <div style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 14, fontFamily: THEME.fontBody }}>
            {/* Real FitLens Mascot Header */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: 14, borderRadius: 22, backgroundColor: THEME.card, border: `1px solid ${THEME.cardBorder}` }}>
              <RealAvatar size={64} ring={false} />
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 15, fontWeight: 800, color: THEME.forestDark }}>Strength · Level 6</span>
                  <span style={{ padding: '3px 9px', borderRadius: 999, backgroundColor: THEME.amberBg, color: THEME.amber, fontSize: 11, fontWeight: 800 }}>Lv 6</span>
                </div>
                <div style={{ marginTop: 8, height: 8, borderRadius: 4, backgroundColor: THEME.surface, overflow: 'hidden' }}>
                  <div style={{ width: `${lvlBar}%`, height: '100%', backgroundColor: THEME.amber }} />
                </div>
              </div>
            </div>

            {/* Equipment */}
            <div style={{ padding: 14, borderRadius: 20, backgroundColor: THEME.card, border: `1px solid ${THEME.cardBorder}`, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ fontSize: 11, fontWeight: 800, color: THEME.forest }}>EQUIPMENT</div>
              <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
                {['No equipment', 'Dumbbells', 'Bands', 'Mat'].map(item => {
                  const active = item === 'No equipment' && noGearOn;
                  return (
                    <span
                      key={item}
                      style={{
                        padding: '7px 12px',
                        borderRadius: 14,
                        backgroundColor: active ? THEME.forest : THEME.surface,
                        color: active ? '#FFF' : THEME.ink,
                        fontSize: 12,
                        fontWeight: 700,
                      }}
                    >
                      {active ? `✓ ${item}` : item}
                    </span>
                  );
                })}
              </div>
            </div>

            {/* Areas to avoid */}
            <div style={{ padding: 14, borderRadius: 20, backgroundColor: THEME.card, border: `1px solid ${THEME.cardBorder}`, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ fontSize: 11, fontWeight: 800, color: THEME.coral }}>AREAS TO AVOID (SAFETY)</div>
              <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
                {['Knees', 'Lower Back', 'Shoulders', 'Wrists', 'Ankles'].map(area => {
                  const active = area === 'Knees' && kneesOn;
                  return (
                    <span
                      key={area}
                      style={{
                        padding: '7px 12px',
                        borderRadius: 14,
                        backgroundColor: active ? THEME.coral : THEME.surface,
                        color: active ? '#FFF' : THEME.ink,
                        fontSize: 12,
                        fontWeight: 700,
                      }}
                    >
                      {active ? `⚠ ${area}` : area}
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

// === SCENE 4: AI WEEKLY PLAN + FRONT/BACK HEATMAP ===
const ScenePlannerHeatmap: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const glow = spring({ frame: frame - 45, fps, config: { damping: 14, stiffness: 100 } });

  const days = [
    { d: 'MON', title: 'Upper Body Push', meta: '30 min · 18:00', badge: 'Medium', c: THEME.amber, bg: THEME.amberBg, delay: 20 },
    { d: 'TUE', title: 'Protected Rest Day', meta: 'Recovery rule', badge: 'Rest', c: THEME.mint, bg: THEME.sageLight, delay: 42 },
    { d: 'WED', title: 'Core & Mobility', meta: '20 min · 18:00', badge: 'Easy', c: THEME.forest, bg: THEME.sageLight, delay: 64 },
    { d: 'FRI', title: 'Full Body Strength', meta: '35 min · 19:00', badge: 'Hard', c: THEME.coral, bg: THEME.coralBg, delay: 86 },
  ];

  return (
    <AbsoluteFill>
      <AmbientBackground variant="sage" />
      <AbsoluteFill
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 130px',
          gap: 70,
        }}
      >
        <PhoneFrame activeTab="Plan" tiltY={9} delay={4}>
          <div style={{ padding: '14px 18px', display: 'flex', flexDirection: 'column', gap: 11, fontFamily: THEME.fontBody }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: 11, fontWeight: 800, color: THEME.forest }}>BUILD MY WEEK</div>
                <div style={{ fontFamily: THEME.fontDisplay, fontSize: 22, fontWeight: 800, color: THEME.forestDark }}>
                  AI Weekly Plan
                </div>
              </div>
              <span style={{ padding: '5px 11px', borderRadius: 999, backgroundColor: THEME.forest, color: '#FFF', fontSize: 11, fontWeight: 700 }}>
                ✦ Gemini AI
              </span>
            </div>

            {/* Front & Back Heatmap Card */}
            <div style={{ padding: 12, borderRadius: 20, backgroundColor: THEME.card, border: `1px solid ${THEME.cardBorder}`, display: 'flex', alignItems: 'center', gap: 12 }}>
              <svg width="92" height="74" viewBox="0 0 110 86" fill="none">
                {/* Front */}
                <circle cx="28" cy="11" r="6" fill="#DCE3D4" />
                <rect x="16" y="20" width="24" height="18" rx="6" fill={THEME.coral} opacity={0.3 + 0.7 * glow} />
                <rect x="20" y="40" width="16" height="12" rx="4" fill={THEME.amber} opacity={0.3 + 0.7 * glow} />
                <rect x="17" y="54" width="9" height="22" rx="4" fill="#DCE3D4" />
                <rect x="30" y="54" width="9" height="22" rx="4" fill="#DCE3D4" />
                {/* Back */}
                <circle cx="80" cy="11" r="6" fill="#DCE3D4" />
                <rect x="68" y="20" width="24" height="20" rx="6" fill={THEME.coral} opacity={0.3 + 0.7 * glow} />
                <rect x="70" y="42" width="20" height="12" rx="5" fill={THEME.forest} opacity={0.3 + 0.7 * glow} />
                <rect x="69" y="56" width="9" height="20" rx="4" fill="#DCE3D4" />
                <rect x="82" y="56" width="9" height="20" rx="4" fill="#DCE3D4" />
              </svg>
              <div>
                <div style={{ fontSize: 13, fontWeight: 800, color: THEME.ink }}>Front & Back Heatmap</div>
                <div style={{ fontSize: 11, color: THEME.muted }}>Balanced sets · Copy next week · Overlap warnings</div>
              </div>
            </div>

            {days.map(s => {
              const p = spring({ frame: frame - s.delay, fps, config: { damping: 14, stiffness: 130 } });
              return (
                <div
                  key={s.d}
                  style={{
                    padding: '10px 13px',
                    borderRadius: 16,
                    backgroundColor: THEME.card,
                    border: `1px solid ${THEME.cardBorder}`,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    opacity: p,
                    transform: `translateX(${(1 - p) * 24}px)`,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ width: 38, textAlign: 'center', padding: '5px 0', borderRadius: 10, backgroundColor: THEME.surface, fontSize: 10, fontWeight: 800, color: THEME.forest }}>
                      {s.d}
                    </span>
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 700, color: THEME.ink }}>{s.title}</div>
                      <div style={{ fontSize: 10, color: THEME.muted }}>{s.meta}</div>
                    </div>
                  </div>
                  <span style={{ padding: '4px 9px', borderRadius: 999, backgroundColor: s.bg, color: s.c, fontSize: 10, fontWeight: 800 }}>
                    {s.badge}
                  </span>
                </div>
              );
            })}
          </div>
        </PhoneFrame>

        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 24 }}>
          <SceneHeader
            eyebrow="02 · AI FITNESS PLANNER"
            title="A smart week built in seconds."
            subtitle="Gemini AI plus built-in offline rules balance every muscle on your heatmap and always protect your rest days."
            delay={4}
          />
          <div style={{ display: 'flex', gap: 14 }}>
            <FeaturePill icon="🗓️" label="Copy & Reschedule" sublabel="Conflict alerts included" delay={24} />
            <FeaturePill icon="🧘" label="Protected Rest Days" sublabel="Zero overtraining" delay={36} />
          </div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// === SCENE 5: SMART WORKOUT LIBRARY ===
const SceneLibrary: React.FC = () => {
  const frame = useCurrentFrame();
  const safeOn = frame >= 75;
  const list = [
    { name: 'Wall Push-Up', meta: 'No gear · How to guide', level: 'Easy', c: THEME.forest, bg: THEME.sageLight, safe: true },
    { name: 'Dead Bug', meta: 'Core · Custom sets/reps', level: 'Medium', c: THEME.amber, bg: THEME.amberBg, safe: true },
    { name: 'Bench Press', meta: 'Upper · Gym or Home', level: 'Hard', c: THEME.coral, bg: THEME.coralBg, safe: true },
    { name: 'Goblet Squat', meta: '⚠ Loads knees', level: 'Medium', c: THEME.amber, bg: THEME.amberBg, safe: false },
  ].filter(e => (!safeOn ? true : e.safe));

  return (
    <AbsoluteFill>
      <AmbientBackground variant="warm" />
      <AbsoluteFill
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 130px',
          gap: 70,
        }}
      >
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 24 }}>
          <SceneHeader
            eyebrow="03 · WORKOUT LIBRARY"
            title="Filter. Customize. Jump right in."
            subtitle="Color-coded Easy, Medium & Hard levels, Safe for Me joint filter, Quick Exercise, and built-in How To guides."
            delay={4}
          />
          <div style={{ display: 'flex', gap: 14 }}>
            <FeaturePill icon="🛡️" label="Safe for Me Filter" delay={24} />
            <FeaturePill icon="⚡" label="Quick 1-Exercise" delay={36} />
          </div>
        </div>

        <PhoneFrame activeTab="Plan" tiltY={-9} delay={4}>
          <div style={{ padding: '14px 18px', display: 'flex', flexDirection: 'column', gap: 11, fontFamily: THEME.fontBody }}>
            <div>
              <div style={{ fontSize: 11, fontWeight: 800, color: THEME.forest }}>FITLENS / LIBRARY</div>
              <div style={{ fontFamily: THEME.fontDisplay, fontSize: 23, fontWeight: 800, color: THEME.forestDark }}>
                Find your next move.
              </div>
            </div>
            <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
              <span style={{ padding: '6px 12px', borderRadius: 999, backgroundColor: safeOn ? THEME.forest : THEME.card, color: safeOn ? '#FFF' : THEME.ink, border: `1.5px solid ${safeOn ? THEME.forest : THEME.cardBorder}`, fontSize: 11, fontWeight: 800 }}>
                🛡️ Safe for me {safeOn ? '✓' : ''}
              </span>
              <span style={{ padding: '6px 11px', borderRadius: 999, backgroundColor: THEME.sageLight, color: THEME.forest, fontSize: 11, fontWeight: 700 }}>Easy</span>
              <span style={{ padding: '6px 11px', borderRadius: 999, backgroundColor: THEME.amberBg, color: THEME.amber, fontSize: 11, fontWeight: 700 }}>Medium</span>
              <span style={{ padding: '6px 11px', borderRadius: 999, backgroundColor: THEME.coralBg, color: THEME.coral, fontSize: 11, fontWeight: 700 }}>Hard</span>
            </div>
            {list.map(ex => (
              <div key={ex.name} style={{ padding: '12px 14px', borderRadius: 17, backgroundColor: THEME.card, border: `1px solid ${ex.safe ? THEME.cardBorder : THEME.coral}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: THEME.ink }}>{ex.name}</div>
                  <div style={{ fontSize: 11, color: ex.safe ? THEME.muted : THEME.coral }}>{ex.meta}</div>
                </div>
                <span style={{ padding: '4px 10px', borderRadius: 999, backgroundColor: ex.bg, color: ex.c, fontSize: 11, fontWeight: 800 }}>{ex.level}</span>
              </div>
            ))}
          </div>
        </PhoneFrame>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// === SCENE 8: ADAPTIVE CHECK-IN, SHARE CARD, INSIGHTS & YEARLY RECAP ===
const SceneRecapFull: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const showRecap = frame >= 165;
  const adapted = spring({ frame: frame - 65, fps, config: { damping: 14, stiffness: 110 } });
  const recapIn = spring({ frame: frame - 165, fps, config: { damping: 14, stiffness: 105 } });

  return (
    <AbsoluteFill>
      <AmbientBackground variant="sage" />
      <AbsoluteFill
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 130px',
          gap: 70,
        }}
      >
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 24 }}>
          <SceneHeader
            eyebrow={showRecap ? '06 · INSIGHTS & YEARLY RECAP' : '06 · ADAPTIVE CHECK-IN'}
            title={showRecap ? 'Relive your whole year in motion.' : 'Listen to your body. Next week adapts.'}
            subtitle={
              showRecap
                ? 'Explore Ask FitLens, Training Guides, Rhythm Streaks, and flip through your Yearly Recap with offline music.'
                : 'Log RPE 1–10 and any pain after training. Next week eases load automatically — plus instant Share Cards!'
            }
            delay={4}
          />
          <div style={{ display: 'flex', gap: 14 }}>
            <FeaturePill icon="📸" label="Check-in Share Card" delay={24} />
            <FeaturePill icon="🎵" label="Yearly Recap + Ask FitLens" delay={36} />
          </div>
        </div>

        <PhoneFrame activeTab={showRecap ? 'Insights' : 'History'} tiltY={-9} delay={4}>
          {!showRecap ? (
            <div style={{ padding: '14px 18px', display: 'flex', flexDirection: 'column', gap: 12, fontFamily: THEME.fontBody }}>
              <div style={{ fontFamily: THEME.fontDisplay, fontSize: 22, fontWeight: 800, color: THEME.forestDark }}>
                Post-Workout Check-In
              </div>
              <div style={{ padding: 13, borderRadius: 18, backgroundColor: THEME.card, border: `1px solid ${THEME.cardBorder}` }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color: THEME.ink }}>Effort (RPE)</span>
                  <span style={{ fontSize: 13, fontWeight: 900, color: THEME.amber }}>8.5 / 10</span>
                </div>
                <div style={{ display: 'flex', gap: 4 }}>
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => (
                    <div key={n} style={{ flex: 1, height: 24, borderRadius: 6, backgroundColor: n <= 9 ? (n >= 8 ? THEME.amber : THEME.forest) : THEME.surface, color: n <= 9 ? '#FFF' : THEME.muted, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 800 }}>
                      {n}
                    </div>
                  ))}
                </div>
              </div>
              <div style={{ padding: 14, borderRadius: 18, backgroundColor: THEME.forestDark, color: '#F7FAF5', opacity: adapted, transform: `translateY(${(1 - adapted) * 16}px)` }}>
                <div style={{ fontSize: 10, fontWeight: 800, color: THEME.lime, letterSpacing: 1.2 }}>✦ NEXT WEEK AUTO-ADAPTED</div>
                <div style={{ fontSize: 13, fontWeight: 700, marginTop: 4 }}>Lighter load · Protected knees · Rhythm streak safe</div>
              </div>
              <div style={{ padding: 13, borderRadius: 18, backgroundColor: THEME.card, border: `1px solid ${THEME.cardBorder}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 800, color: THEME.ink }}>Share Check-in Card</div>
                  <div style={{ fontSize: 11, color: THEME.muted }}>Photo + stats ready for Facebook</div>
                </div>
                <span style={{ padding: '7px 12px', borderRadius: 12, backgroundColor: THEME.forest, color: '#FFF', fontSize: 11, fontWeight: 800 }}>Share ↗</span>
              </div>
            </div>
          ) : (
            <div style={{ padding: '14px 18px', display: 'flex', flexDirection: 'column', gap: 12, fontFamily: THEME.fontBody, opacity: recapIn, transform: `scale(${0.94 + 0.06 * recapIn})` }}>
              <div style={{ padding: '18px 16px', borderRadius: 24, background: `linear-gradient(145deg, #27224C 0%, ${THEME.forestDeep} 100%)`, color: '#FFFDF7', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, textAlign: 'center' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', fontSize: 10, opacity: 0.85 }}>
                  <span>ACTIVITY RECAP 26</span>
                  <span>🔊 Offline Music</span>
                </div>
                <RealAvatar size={74} ring={false} />
                <div style={{ fontFamily: THEME.fontDisplay, fontSize: 24, fontWeight: 900 }}>118 Workouts · 1.8M Steps</div>
                <div style={{ fontSize: 12, opacity: 0.82 }}>Interactive flipbook · 14-week streak</div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <div style={{ flex: 1, padding: 12, borderRadius: 16, backgroundColor: THEME.card, border: `1px solid ${THEME.cardBorder}`, textAlign: 'center' }}>
                  <div style={{ fontSize: 12, fontWeight: 800, color: THEME.forestDark }}>✦ Ask FitLens</div>
                </div>
                <div style={{ flex: 1, padding: 12, borderRadius: 16, backgroundColor: THEME.card, border: `1px solid ${THEME.cardBorder}`, textAlign: 'center' }}>
                  <div style={{ fontSize: 12, fontWeight: 800, color: THEME.forestDark }}>📖 Guides</div>
                </div>
              </div>
            </div>
          )}
        </PhoneFrame>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// === SCENE 9: ALL 3 PEOPLE UNITED FINALE ===
const SceneStoryOutro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const logoP = spring({ frame: frame - 22, fps, config: { damping: 12, stiffness: 110 } });
  const ctaP = spring({ frame: frame - 55, fps, config: { damping: 14, stiffness: 105 } });

  const united = [
    '✓ Minh · Back on Track',
    '✓ Linh · Loving Day 1',
    '✓ Alex · 14-Week Streak',
  ];

  return (
    <AbsoluteFill>
      <AmbientBackground variant="dark" />
      <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', gap: 20, padding: '0 100px' }}>
        <div style={{ display: 'flex', gap: 16 }}>
          {united.map((label, idx) => {
            const p = spring({ frame: frame - 6 - idx * 8, fps, config: { damping: 13, stiffness: 130 } });
            return (
              <div
                key={label}
                style={{
                  padding: '11px 22px',
                  borderRadius: 999,
                  backgroundColor: 'rgba(143,209,79,0.16)',
                  border: '1px solid rgba(143,209,79,0.45)',
                  color: THEME.lime,
                  fontFamily: THEME.fontBody,
                  fontSize: 19,
                  fontWeight: 800,
                  opacity: p,
                  transform: `translateY(${(1 - p) * 20}px)`,
                }}
              >
                {label}
              </div>
            );
          })}
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 14,
            opacity: logoP,
            transform: `scale(${0.88 + 0.12 * logoP})`,
          }}
        >
          <RealAvatar size={156} />
          <div
            style={{
              fontFamily: THEME.fontDisplay,
              fontSize: 132,
              fontWeight: 900,
              letterSpacing: '-0.045em',
              color: '#F7FAF5',
              lineHeight: 1,
            }}
          >
            FitLens
          </div>
          <div style={{ fontFamily: THEME.fontDisplay, fontSize: 52, fontWeight: 800, color: THEME.lime }}>
            Fitness for Everyone.
          </div>
        </div>

        <div
          style={{
            marginTop: 8,
            padding: '14px 34px',
            borderRadius: 999,
            backgroundColor: THEME.lime,
            color: THEME.forestDeep,
            fontFamily: THEME.fontDisplay,
            fontSize: 21,
            fontWeight: 800,
            opacity: ctaP,
            transform: `translateY(${(1 - ctaP) * 16}px)`,
            boxShadow: '0 16px 40px rgba(143,209,79,0.34)',
          }}
        >
          Local-First · Private · No Ads · Smart Reminders
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// === MAIN STORY EDITION COMPOSITION (~81 SECONDS) ===
export const FitLensStoryAd: React.FC = () => {
  const { durationInFrames } = useVideoConfig();
  const timing = linearTiming({ durationInFrames: T });

  const s1 = 0;
  const s2 = DUR.threePeople - T;
  const s3 = s2 + DUR.popup - T;
  const s4 = s3 + DUR.onboarding - T;
  const s5 = s4 + DUR.planner - T;
  const s6 = s5 + DUR.library - T;
  const s7 = s6 + DUR.camera - T;
  const s8 = s7 + DUR.outdoor - T;

  const vos = [
    { file: 'vo-story/st_01_three.mp3', from: s1 + 10 },
    { file: 'vo-story/st_02_popup.mp3', from: s2 + 12 },
    { file: 'vo-story/st_03_onboarding.mp3', from: s3 + 12 },
    { file: 'vo-story/st_04_planner.mp3', from: s4 + 12 },
    { file: 'vo-story/st_05_library.mp3', from: s5 + 12 },
    { file: 'vo-story/st_06_camera.mp3', from: s6 + 12 },
    { file: 'vo-story/st_07_outdoor.mp3', from: s7 + 12 },
    { file: 'vo-story/st_08_recap_outro.mp3', from: s8 + 15 },
  ];

  return (
    <AbsoluteFill>
      {/* Joyful high-energy EDM fitness music (Cloud Dancer) */}
      <Audio
        src={staticFile('bgm-upbeat.mp3')}
        loop
        volume={f =>
          interpolate(
            f,
            [0, 18, durationInFrames - 50, durationInFrames],
            [0, 0.25, 0.30, 0],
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
        <TransitionSeries.Sequence durationInFrames={DUR.threePeople}>
          <SceneThreePeople />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={fade()} timing={timing} />

        <TransitionSeries.Sequence durationInFrames={DUR.popup}>
          <ScenePopupTap />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={slide({ direction: 'from-bottom' })} timing={timing} />

        <TransitionSeries.Sequence durationInFrames={DUR.onboarding}>
          <SceneOnboardingBuddy />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={slide({ direction: 'from-right' })} timing={timing} />

        <TransitionSeries.Sequence durationInFrames={DUR.planner}>
          <ScenePlannerHeatmap />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={slide({ direction: 'from-left' })} timing={timing} />

        <TransitionSeries.Sequence durationInFrames={DUR.library}>
          <SceneLibrary />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={fade()} timing={timing} />

        <TransitionSeries.Sequence durationInFrames={DUR.camera}>
          <Scene4CameraWorkout />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={slide({ direction: 'from-bottom' })} timing={timing} />

        <TransitionSeries.Sequence durationInFrames={DUR.outdoor}>
          <Scene5RunSteps />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={slide({ direction: 'from-right' })} timing={timing} />

        <TransitionSeries.Sequence durationInFrames={DUR.recap}>
          <SceneRecapFull />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={fade()} timing={timing} />

        <TransitionSeries.Sequence durationInFrames={DUR.outro}>
          <SceneStoryOutro />
        </TransitionSeries.Sequence>
      </TransitionSeries>

      <ChapterBar totalFrames={durationInFrames} />
    </AbsoluteFill>
  );
};
