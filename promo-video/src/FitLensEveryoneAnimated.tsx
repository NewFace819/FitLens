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
import { Mascot } from './components/Mascot';
import { ChapterBar, FeaturePill, SceneHeader } from './components/MotionPrimitives';
import { PhoneFrame } from './components/PhoneFrame';
import { Scene4CameraWorkout } from './scenes/Scene4CameraWorkout';
import { Scene5RunSteps } from './scenes/Scene5RunSteps';
import { Scene6CheckInRecap } from './scenes/Scene6CheckInRecap';
import { THEME } from './theme';

// Snappy 7-scene durations (30fps): ~76 seconds total (zero dragging!)
const T = 12; // 0.4s crisp transitions
const DUR = {
  hook: 260,      // 8.6s
  beginner: 330,  // 11.0s
  safe: 330,      // 11.0s
  camera: 350,    // 11.6s
  outdoor: 330,   // 11.0s
  recap: 370,     // 12.3s
  outro: 310,     // 10.3s
};

export const EVERYONE_ANIMATED_FRAMES =
  DUR.hook + DUR.beginner + DUR.safe + DUR.camera + DUR.outdoor + DUR.recap + DUR.outro - T * 6;

const PersonaBadge: React.FC<{
  emoji: string;
  name: string;
  role: string;
  dark?: boolean;
  delay?: number;
}> = ({ emoji, name, role, dark = false, delay = 0 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({ frame: frame - delay, fps, config: { damping: 14, stiffness: 130 } });

  return (
    <div
      style={{
        alignSelf: 'flex-start',
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: '10px 20px 10px 12px',
        borderRadius: 999,
        backgroundColor: dark ? 'rgba(143,209,79,0.16)' : THEME.card,
        border: `1.5px solid ${dark ? 'rgba(143,209,79,0.45)' : THEME.sageBorder}`,
        boxShadow: dark ? 'none' : '0 8px 24px rgba(36,59,48,0.08)',
        opacity: p,
        transform: `translateY(${(1 - p) * 16}px) scale(${0.92 + 0.08 * p})`,
      }}
    >
      <div
        style={{
          width: 40,
          height: 40,
          borderRadius: '50%',
          backgroundColor: dark ? 'rgba(255,255,255,0.12)' : THEME.sageLight,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 22,
        }}
      >
        {emoji}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <span
          style={{
            fontFamily: THEME.fontDisplay,
            fontSize: 16,
            fontWeight: 800,
            color: dark ? THEME.lime : THEME.forestDark,
          }}
        >
          {name}
        </span>
        <span
          style={{
            fontFamily: THEME.fontBody,
            fontSize: 13,
            fontWeight: 600,
            color: dark ? 'rgba(234,242,236,0.78)' : THEME.muted,
          }}
        >
          {role}
        </span>
      </div>
    </div>
  );
};

// === SCENE 1: SNAPPY HOOK + ALL 4 PERSONAS ===
const HookEveryone: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const phase2 = frame >= 105;
  const p1 = spring({ frame: frame - 8, fps, config: { damping: 14, stiffness: 140 } });
  const p2 = spring({ frame: frame - 108, fps, config: { damping: 13, stiffness: 110 } });

  const personas = [
    { emoji: '🌱', name: 'Maya', role: 'First-Timer · No Gear' },
    { emoji: '🛡️', name: 'David', role: 'Busy · Sore Knees' },
    { emoji: '💪', name: 'Alex', role: 'Home Athlete' },
    { emoji: '🏃', name: 'Linh', role: 'Daily Walker & Runner' },
  ];

  return (
    <AbsoluteFill>
      <AmbientBackground variant={phase2 ? 'warm' : 'dark'} />
      {!phase2 ? (
        <AbsoluteFill
          style={{
            justifyContent: 'center',
            alignItems: 'center',
            gap: 28,
            padding: '0 140px',
            opacity: p1,
            transform: `scale(${0.92 + 0.08 * p1})`,
          }}
        >
          <div
            style={{
              fontFamily: THEME.fontDisplay,
              fontSize: 96,
              fontWeight: 900,
              color: '#F7FAF5',
              letterSpacing: '-0.035em',
              textAlign: 'center',
              lineHeight: 1.06,
            }}
          >
            Fitness isn’t just
            <br />
            <span style={{ color: THEME.lime }}>for athletes.</span>
          </div>
          <div style={{ display: 'flex', gap: 16, marginTop: 10 }}>
            {personas.map((per, idx) => {
              const cp = spring({ frame: frame - 26 - idx * 10, fps, config: { damping: 13, stiffness: 140 } });
              return (
                <div
                  key={per.name}
                  style={{
                    padding: '12px 22px',
                    borderRadius: 999,
                    backgroundColor: 'rgba(255,255,255,0.09)',
                    border: '1px solid rgba(143,209,79,0.35)',
                    color: '#F7FAF5',
                    fontFamily: THEME.fontBody,
                    fontSize: 19,
                    fontWeight: 700,
                    opacity: cp,
                    transform: `translateY(${(1 - cp) * 24}px)`,
                  }}
                >
                  {per.emoji} {per.role}
                </div>
              );
            })}
          </div>
        </AbsoluteFill>
      ) : (
        <AbsoluteFill
          style={{
            justifyContent: 'center',
            alignItems: 'center',
            gap: 18,
            opacity: p2,
            transform: `scale(${0.9 + 0.1 * p2})`,
          }}
        >
          <Mascot size={165} mood="celebrate" />
          <div
            style={{
              fontFamily: THEME.fontDisplay,
              fontSize: 120,
              fontWeight: 900,
              letterSpacing: '-0.04em',
              color: THEME.forestDark,
              lineHeight: 1,
            }}
          >
            FitLens
          </div>
          <div
            style={{
              padding: '10px 28px',
              borderRadius: 999,
              backgroundColor: THEME.forest,
              color: '#FFFDF7',
              fontFamily: THEME.fontDisplay,
              fontSize: 34,
              fontWeight: 800,
              letterSpacing: '-0.01em',
            }}
          >
            Fitness for Everyone.
          </div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};

// === SCENE 2: PERSONA 1 — MAYA (BEGINNER, NO EQUIPMENT, AI PLAN) ===
const PersonaBeginner: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const heatmapGlow = spring({ frame: frame - 60, fps, config: { damping: 14, stiffness: 100 } });

  const sessions = [
    { day: 'MON', title: 'Bodyweight Basics', tag: 'Easy', delay: 30 },
    { day: 'TUE', title: 'Rest & Recharge', tag: 'Rest', delay: 50 },
    { day: 'WED', title: 'Core & Mobility', tag: 'Easy', delay: 70 },
    { day: 'FRI', title: 'Full Body Flow', tag: 'Easy', delay: 90 },
  ];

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
          <PersonaBadge emoji="🌱" name="Maya · Total Beginner" role="First workout ever · No equipment" delay={4} />
          <SceneHeader
            eyebrow="START EASY"
            title="No gym. No gear. No guesswork."
            subtitle="Pick your goal and get a calm, balanced weekly plan with built-in rest days — in seconds."
            delay={10}
          />
          <div style={{ display: 'flex', gap: 14 }}>
            <FeaturePill icon="✨" label="Gemini AI Plan" delay={30} />
            <FeaturePill icon="🛋️" label="No Equipment Mode" delay={42} />
          </div>
        </div>

        <PhoneFrame activeTab="Plan" tiltY={-9} delay={4}>
          <div style={{ padding: '14px 18px', display: 'flex', flexDirection: 'column', gap: 12, fontFamily: THEME.fontBody }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: 11, fontWeight: 800, color: THEME.forest }}>MAYA’S FIRST WEEK</div>
                <div style={{ fontFamily: THEME.fontDisplay, fontSize: 23, fontWeight: 800, color: THEME.forestDark }}>
                  AI Balanced Plan
                </div>
              </div>
              <span style={{ padding: '5px 11px', borderRadius: 999, backgroundColor: THEME.forest, color: '#FFF', fontSize: 11, fontWeight: 700 }}>
                No gear ✓
              </span>
            </div>

            {/* Muscle heatmap card */}
            <div style={{ padding: 12, borderRadius: 20, backgroundColor: THEME.card, border: `1px solid ${THEME.cardBorder}`, display: 'flex', alignItems: 'center', gap: 12 }}>
              <svg width="58" height="78" viewBox="0 0 64 86" fill="none">
                <circle cx="32" cy="11" r="7" fill="#DCE3D4" />
                <rect x="18" y="21" width="28" height="22" rx="8" fill={THEME.forest} opacity={0.3 + 0.7 * heatmapGlow} />
                <rect x="22" y="45" width="20" height="14" rx="5" fill={THEME.mint} opacity={0.25 + 0.75 * heatmapGlow} />
                <rect x="10" y="23" width="6" height="24" rx="3" fill={THEME.lime} opacity={0.4 + 0.6 * heatmapGlow} />
                <rect x="48" y="23" width="6" height="24" rx="3" fill={THEME.lime} opacity={0.4 + 0.6 * heatmapGlow} />
                <rect x="21" y="61" width="9" height="22" rx="4" fill={THEME.mint} opacity={0.35 + 0.65 * heatmapGlow} />
                <rect x="34" y="61" width="9" height="22" rx="4" fill={THEME.mint} opacity={0.35 + 0.65 * heatmapGlow} />
              </svg>
              <div>
                <div style={{ fontSize: 13, fontWeight: 800, color: THEME.ink }}>Beginner-Friendly Pace</div>
                <div style={{ fontSize: 11, color: THEME.muted }}>Max 2 training days in a row · Rest days locked</div>
              </div>
            </div>

            {sessions.map(s => {
              const p = spring({ frame: frame - s.delay, fps, config: { damping: 14, stiffness: 130 } });
              return (
                <div
                  key={s.day}
                  style={{
                    padding: '11px 14px',
                    borderRadius: 16,
                    backgroundColor: THEME.card,
                    border: `1px solid ${THEME.cardBorder}`,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    opacity: p,
                    transform: `translateX(${(1 - p) * 28}px)`,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ width: 38, textAlign: 'center', padding: '5px 0', borderRadius: 10, backgroundColor: THEME.surface, fontSize: 10, fontWeight: 800, color: THEME.forest }}>
                      {s.day}
                    </span>
                    <span style={{ fontSize: 14, fontWeight: 700, color: THEME.ink }}>{s.title}</span>
                  </div>
                  <span style={{ padding: '4px 10px', borderRadius: 999, backgroundColor: THEME.sageLight, color: THEME.forest, fontSize: 11, fontWeight: 800 }}>
                    {s.tag}
                  </span>
                </div>
              );
            })}
          </div>
        </PhoneFrame>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// === SCENE 3: PERSONA 2 — DAVID (BUSY WORKER, SORE KNEES, SAFE FOR ME) ===
const PersonaSafe: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const safeOn = frame >= 95;
  const chipPop = spring({ frame: frame - 95, fps, config: { damping: 12, stiffness: 160 } });

  const exercises = [
    { name: 'Wall Push-Up', level: 'Easy', color: THEME.forest, bg: THEME.sageLight, safe: true },
    { name: 'Dead Bug', level: 'Medium', color: THEME.amber, bg: THEME.amberBg, safe: true },
    { name: 'Biceps Curl', level: 'Easy', color: THEME.forest, bg: THEME.sageLight, safe: true },
    { name: 'Goblet Squat', level: 'Hard', color: THEME.coral, bg: THEME.coralBg, safe: false },
  ];

  const list = safeOn ? exercises.filter(e => e.safe) : exercises;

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
          <div style={{ padding: '14px 18px', display: 'flex', flexDirection: 'column', gap: 12, fontFamily: THEME.fontBody }}>
            <div>
              <div style={{ fontSize: 11, fontWeight: 800, color: THEME.forest }}>WORKOUT LIBRARY</div>
              <div style={{ fontFamily: THEME.fontDisplay, fontSize: 23, fontWeight: 800, color: THEME.forestDark }}>
                Tailored to Your Joints
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <span
                style={{
                  padding: '7px 14px',
                  borderRadius: 999,
                  backgroundColor: safeOn ? THEME.forest : THEME.card,
                  color: safeOn ? '#FFF' : THEME.ink,
                  border: `1.5px solid ${safeOn ? THEME.forest : THEME.cardBorder}`,
                  fontSize: 12,
                  fontWeight: 800,
                  transform: `scale(${safeOn ? 0.95 + 0.08 * chipPop : 1})`,
                }}
              >
                🛡️ Safe for me {safeOn ? '✓' : ''}
              </span>
              <span style={{ padding: '7px 12px', borderRadius: 999, backgroundColor: THEME.sageLight, color: THEME.forest, fontSize: 12, fontWeight: 700 }}>
                15 min
              </span>
              <span style={{ padding: '7px 12px', borderRadius: 999, backgroundColor: THEME.coralBg, color: THEME.coral, fontSize: 12, fontWeight: 700 }}>
                Avoid: Knees
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 4 }}>
              {list.map(ex => (
                <div
                  key={ex.name}
                  style={{
                    padding: '13px 15px',
                    borderRadius: 18,
                    backgroundColor: THEME.card,
                    border: `1px solid ${ex.safe ? THEME.cardBorder : THEME.coral}`,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <div>
                    <div style={{ fontSize: 15, fontWeight: 700, color: THEME.ink }}>{ex.name}</div>
                    <div style={{ fontSize: 11, color: ex.safe ? THEME.muted : THEME.coral, fontWeight: 600 }}>
                      {ex.safe ? '✓ Knee-friendly · Ready' : '⚠ Loads knees (filtered out)'}
                    </div>
                  </div>
                  <span style={{ padding: '4px 10px', borderRadius: 999, backgroundColor: ex.bg, color: ex.color, fontSize: 11, fontWeight: 800 }}>
                    {ex.level}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </PhoneFrame>

        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 24 }}>
          <PersonaBadge emoji="🛡️" name="David · Busy Office Worker" role="15 min/day · Protecting sore knees" delay={4} />
          <SceneHeader
            eyebrow="SAFE FOR YOUR BODY"
            title="Sore knees? One tap keeps you safe."
            subtitle="Mark areas to avoid and tap Safe for Me — FitLens instantly filters out joint-straining moves."
            delay={10}
          />
          <div style={{ display: 'flex', gap: 14 }}>
            <FeaturePill icon="🎯" label="Easy · Med · Hard" delay={30} />
            <FeaturePill icon="⚡" label="Quick 1-Exercise" delay={42} />
          </div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// === SCENE 7: ENERGETIC OUTRO — FITNESS FOR EVERYONE ===
const OutroEveryone: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const logoP = spring({ frame: frame - 18, fps, config: { damping: 12, stiffness: 110 } });
  const ctaP = spring({ frame: frame - 55, fps, config: { damping: 14, stiffness: 105 } });
  const pills = ['🌱 Beginners', '🛡️ Joint-Safe', '💪 Home Lifters', '🏃 Walkers & Runners'];

  return (
    <AbsoluteFill>
      <AmbientBackground variant="dark" />
      <AbsoluteFill
        style={{
          justifyContent: 'center',
          alignItems: 'center',
          gap: 22,
          padding: '0 120px',
        }}
      >
        <div style={{ display: 'flex', gap: 14 }}>
          {pills.map((label, idx) => {
            const p = spring({ frame: frame - 8 - idx * 8, fps, config: { damping: 13, stiffness: 130 } });
            return (
              <div
                key={label}
                style={{
                  padding: '10px 22px',
                  borderRadius: 999,
                  backgroundColor: 'rgba(255,255,255,0.09)',
                  border: '1px solid rgba(143,209,79,0.4)',
                  color: '#F7FAF5',
                  fontFamily: THEME.fontBody,
                  fontSize: 19,
                  fontWeight: 700,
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
            gap: 12,
            opacity: logoP,
            transform: `scale(${0.88 + 0.12 * logoP})`,
          }}
        >
          <Mascot size={155} mood="celebrate" />
          <div
            style={{
              fontFamily: THEME.fontDisplay,
              fontSize: 128,
              fontWeight: 900,
              letterSpacing: '-0.045em',
              color: '#F7FAF5',
              lineHeight: 1,
            }}
          >
            FitLens
          </div>
          <div
            style={{
              fontFamily: THEME.fontDisplay,
              fontSize: 52,
              fontWeight: 800,
              color: THEME.lime,
            }}
          >
            Fitness for Everyone.
          </div>
        </div>

        <div
          style={{
            marginTop: 6,
            padding: '15px 36px',
            borderRadius: 999,
            backgroundColor: THEME.lime,
            color: THEME.forestDeep,
            fontFamily: THEME.fontDisplay,
            fontSize: 23,
            fontWeight: 800,
            opacity: ctaP,
            transform: `translateY(${(1 - ctaP) * 16}px)`,
            boxShadow: '0 16px 40px rgba(143,209,79,0.34)',
          }}
        >
          Every Body · Every Pace · Every Day
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// === MAIN SNAPPY 76-SECOND COMPOSITION ===
export const FitLensEveryoneAnimated: React.FC = () => {
  const { durationInFrames } = useVideoConfig();
  const timing = linearTiming({ durationInFrames: T });

  // Exact start frames of each scene (accounting for 12f transitions)
  const s1 = 0;
  const s2 = DUR.hook - T;
  const s3 = s2 + DUR.beginner - T;
  const s4 = s3 + DUR.safe - T;
  const s5 = s4 + DUR.camera - T;
  const s6 = s5 + DUR.outdoor - T;
  const s7 = s6 + DUR.recap - T;

  const vos = [
    { file: 'vo-upbeat/up_01_hook.mp3', from: s1 + 15 },
    { file: 'vo-upbeat/up_02_beginner.mp3', from: s2 + 18 },
    { file: 'vo-upbeat/up_03_safe.mp3', from: s3 + 18 },
    { file: 'vo-upbeat/up_04_camera.mp3', from: s4 + 18 },
    { file: 'vo-upbeat/up_05_outdoor.mp3', from: s5 + 18 },
    { file: 'vo-upbeat/up_06_recap.mp3', from: s6 + 18 },
    { file: 'vo-upbeat/up_07_outro.mp3', from: s7 + 15 },
  ];

  return (
    <AbsoluteFill>
      {/* Joyful, energetic EDM fitness music (Cloud Dancer — Kevin MacLeod, CC BY 4.0) */}
      <Audio
        src={staticFile('bgm-upbeat.mp3')}
        loop
        volume={f =>
          interpolate(
            f,
            [0, 20, durationInFrames - 60, durationInFrames],
            [0, 0.24, 0.28, 0],
            { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
          )
        }
      />

      {/* Lively, upbeat short English Voice-Over */}
      {vos.map(v => (
        <Sequence key={v.file} from={v.from} layout="none">
          <Audio src={staticFile(v.file)} volume={1.0} />
        </Sequence>
      ))}

      <TransitionSeries>
        <TransitionSeries.Sequence durationInFrames={DUR.hook}>
          <HookEveryone />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={fade()} timing={timing} />

        <TransitionSeries.Sequence durationInFrames={DUR.beginner}>
          <PersonaBeginner />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={slide({ direction: 'from-right' })} timing={timing} />

        <TransitionSeries.Sequence durationInFrames={DUR.safe}>
          <PersonaSafe />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={slide({ direction: 'from-left' })} timing={timing} />

        <TransitionSeries.Sequence durationInFrames={DUR.camera}>
          <Scene4CameraWorkout />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={slide({ direction: 'from-bottom' })} timing={timing} />

        <TransitionSeries.Sequence durationInFrames={DUR.outdoor}>
          <Scene5RunSteps />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={slide({ direction: 'from-right' })} timing={timing} />

        <TransitionSeries.Sequence durationInFrames={DUR.recap}>
          <Scene6CheckInRecap />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={fade()} timing={timing} />

        <TransitionSeries.Sequence durationInFrames={DUR.outro}>
          <OutroEveryone />
        </TransitionSeries.Sequence>
      </TransitionSeries>

      <ChapterBar totalFrames={durationInFrames} />
    </AbsoluteFill>
  );
};
