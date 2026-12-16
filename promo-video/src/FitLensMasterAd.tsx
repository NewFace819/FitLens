import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Easing,
  interpolate,
  Sequence,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { CinematicPhone, type MediaSlot } from './components/CinematicPhone';
import { ChapterBar } from './components/MotionPrimitives';
import { RealPhone } from './components/RealPhone';
import { THEME } from './theme';

export const MASTER_TOTAL_FRAMES = 5400; // Exact 03:00 (180 seconds) at 30fps

function ease(frame: number, inRange: number[], outRange: number[]): number {
  return interpolate(frame, inRange, outRange, {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });
}

function windowOpacity(frame: number, start: number, end: number, fade = 20): number {
  if (frame < start - fade || frame > end + fade) return 0;
  const a = interpolate(frame, [start - fade, start + fade * 0.5], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const b = interpolate(frame, [end - fade * 0.5, end + fade], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  return Math.min(a, b);
}

interface CopyBlock {
  start: number;
  end: number;
  side: 'left' | 'right';
  eyebrow: string;
  headline: string;
  sub: string;
  pills?: string[];
}

const COPY_BLOCKS: CopyBlock[] = [
  // Scene 02 — Made for You (00:18 - 00:43 -> 540 - 1290)
  {
    start: 560,
    end: 1275,
    side: 'left',
    eyebrow: '02 · MADE FOR YOU',
    headline: 'Your goals.\nYour limits.\nMade around you.',
    sub: 'Set your experience, equipment, and any joints that need extra care — your journey starts with you.',
    pills: ['No Equipment Ready', 'Areas to Avoid', 'Strength Lv. 1–6'],
  },
  // Scene 03A — AI Fitness Planner (00:43 - 01:00 -> 1290 - 1800)
  {
    start: 1310,
    end: 1790,
    side: 'right',
    eyebrow: '03 · AI FITNESS PLANNER',
    headline: 'Build my week.\nSmart & balanced.',
    sub: 'Gemini AI and built-in offline planning rules arrange your week, protect rest days, and map every muscle group.',
    pills: ['Gemini AI + Offline Rules', 'Front & Back Heatmap', 'Protected Rest Days'],
  },
  // Scene 03B — Smart Workout Library (01:00 - 01:15 -> 1800 - 2250)
  {
    start: 1805,
    end: 2235,
    side: 'right',
    eyebrow: '03 · SMART WORKOUT LIBRARY',
    headline: 'Filter.\nCustomize.\nTrain.',
    sub: 'Browse Easy, Medium, and Hard workouts, filter with Safe for me, or jump straight into a quick exercise.',
    pills: ['Easy · Medium · Hard', 'Safe for Me Filter', 'Quick Exercise'],
  },
  // Scene 04A — Train Smarter (01:15 - 01:29 -> 2250 - 2670)
  {
    start: 2270,
    end: 2660,
    side: 'left',
    eyebrow: '04 · TRAIN SMARTER',
    headline: 'Train with\nconfidence.',
    sub: 'Pick up right where you left off with Use last time, automatic rest timers, and one-tap pain protection.',
    pills: ['Use Last Time', 'Auto Rest Timer', 'I Feel Pain Safety'],
  },
  // Scene 04B — On-Device Pose AI (01:29 - 01:43 -> 2670 - 3090)
  {
    start: 2675,
    end: 3075,
    side: 'left',
    eyebrow: '04 · ON-DEVICE POSE AI',
    headline: 'Your movement.\nYour privacy.',
    sub: 'Count reps hands-free with real-time pose tracking. Video stays strictly in RAM — never saved or uploaded.',
    pills: ['100% On-Device', 'RAM-Only Processing', 'Zero Cloud Upload'],
  },
  // Scene 05 — Beyond the Gym (01:43 - 02:03 -> 3090 - 3690)
  {
    start: 3110,
    end: 3675,
    side: 'right',
    eyebrow: '05 · BEYOND THE GYM',
    headline: 'Every move\ncounts.',
    sub: 'Walk, run, or hike with GPS tracking, sync daily Health Connect steps, and explore your local history.',
    pills: ['Outdoor Walk · Run · Hike', 'Health Connect Steps', '90-Day Local History'],
  },
  // Scene 06A — History & Adaptive Check-in (02:03 - 02:20 -> 3690 - 4200)
  {
    start: 3710,
    end: 4190,
    side: 'left',
    eyebrow: '06 · YOUR PROGRESS',
    headline: 'Listen to\nyour body.',
    sub: 'Check in after every session. High effort or joint discomfort automatically adapts next week’s plan.',
    pills: ['RPE 1–10 Check-In', 'Adaptive Next Week', 'Share Card'],
  },
  // Scene 06B — Insights & Yearly Recap (02:20 - 02:37 -> 4200 - 4710)
  {
    start: 4205,
    end: 4695,
    side: 'left',
    eyebrow: '06 · YOUR STORY',
    headline: 'Your year.\nYour story.',
    sub: 'Explore Muscle Map, Training Guides, Ask FitLens, and relive every milestone in your Yearly Activity Recap.',
    pills: ['Ask FitLens', 'Activity Recap 26', 'Offline Soundtrack'],
  },
];

// Voice-over schedule matching exact PDF timecodes (pages 14–15)
const VO_TRACKS = [
  { file: 'vo/vo_01_problem.mp3', from: 75 },       // 00:02.5
  { file: 'vo/vo_02_made_for_you.mp3', from: 575 }, // 00:19.1
  { file: 'vo/vo_03_planner.mp3', from: 1320 },     // 00:44.0
  { file: 'vo/vo_04_train.mp3', from: 2280 },       // 01:16.0
  { file: 'vo/vo_05_outdoor.mp3', from: 3120 },     // 01:44.0
  { file: 'vo/vo_06_progress.mp3', from: 3720 },    // 02:04.0
  { file: 'vo/vo_07_promise.mp3', from: 4740 },     // 02:38.0
];

export const FitLensMasterAd: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  // Subtle ambient studio pulse (heartbeat in Scene 1, subtle 128 BPM groove afterwards)
  const heartbeat =
    frame < 300
      ? 1 + Math.pow(Math.max(0, Math.sin(frame * 0.14)), 6) * 0.08
      : 1 + Math.max(0, Math.sin((frame / 14.06) * Math.PI * 2)) * 0.015;

  const orbX = Math.sin(frame * 0.014) * 70;
  const orbY = Math.cos(frame * 0.011) * 50;

  // === CONTINUOUS 3D PHONE CHOREOGRAPHY ACROSS ALL 180 SECONDS ===
  // Scene 1 (300-440): Emerges center with rim light, then yields to logo (440-540)
  // Scene 2 (540-1290): Right (+440)
  // Scene 3 (1290-2250): Left (-440)
  // Scene 4 (2250-3090): Right (+440) with subtle push-in during Camera AI
  // Scene 5 (3090-3690): Left (-440)
  // Scene 6 (3690-4710): Right (+440)
  // Scene 7 (4710-5110): Center (0) pullback + 3-phone fan -> fades cleanly for final logo lockup
  const phoneX = ease(
    frame,
    [290, 355, 520, 585, 1265, 1335, 2225, 2295, 3065, 3135, 3665, 3735, 4685, 4760],
    [0, 0, 0, 440, 440, -440, -440, 440, 440, -440, -440, 440, 440, 0],
  );

  const phoneScale = ease(
    frame,
    [290, 365, 520, 585, 2640, 2710, 3050, 3120, 4685, 4760, 5055, 5110],
    [0.78, 0.94, 0.94, 0.98, 0.98, 1.04, 1.04, 0.98, 0.98, 0.84, 0.84, 0.72],
  );

  const phoneRotateY =
    ease(
      frame,
      [290, 365, 520, 585, 1265, 1335, 2225, 2295, 3065, 3135, 3665, 3735, 4685, 4760],
      [14, 0, 0, -10, -8, 10, 8, -10, -8, 10, 8, -10, -8, 0],
    ) + Math.sin(frame * 0.035) * 2;

  const phoneOpacity = Math.max(
    windowOpacity(frame, 305, 425, 24),
    interpolate(frame, [530, 575, 5060, 5105], [0, 1, 1, 0], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    }),
  );

  const phoneY = Math.sin(frame * 0.045) * 6;

  // === REAL SLOW-SCROLLING VIDEO CLIPS INSIDE THE 3D PHONE ===
  const slots: MediaSlot[] = [
    // Scene 1 emerge + Scene 2 (Home slow scroll)
    {
      id: 'home-intro',
      type: 'video',
      src: 'clips/clip_01_home.mp4',
      from: 295,
      duration: 1020,
      opacity: Math.max(
        windowOpacity(frame, 300, 435, 20),
        windowOpacity(frame, 535, 1295, 22),
      ),
      playbackRate: 0.72,
    },
    // Scene 3A (Plan Muscle Heatmap slow scroll)
    {
      id: 'plan-scroll',
      type: 'video',
      src: 'clips/clip_02_plan.mp4',
      from: 1280,
      duration: 540,
      opacity: windowOpacity(frame, 1295, 1800, 22),
      playbackRate: 0.75,
    },
    // Scene 3B (Workout Library slow scroll)
    {
      id: 'library-scroll',
      type: 'video',
      src: 'clips/clip_03_library.mp4',
      from: 1785,
      duration: 490,
      opacity: windowOpacity(frame, 1800, 2255, 22),
      playbackRate: 0.75,
    },
    // Scene 4A (Active Workout real screen with slow vertical pan)
    {
      id: 'workout-active',
      type: 'image',
      src: 'screens/08-workout.png',
      from: 2245,
      duration: 440,
      opacity: windowOpacity(frame, 2255, 2670, 22),
      scale: 1 + ease(frame, [2255, 2670], [0, 0.04]),
      translateY: ease(frame, [2255, 2670], [6, -12]),
    },
    // Scene 4B (Camera Practice real screen with slow push-in)
    {
      id: 'camera-practice',
      type: 'image',
      src: 'screens/10-camera.png',
      from: 2660,
      duration: 450,
      opacity: windowOpacity(frame, 2670, 3095, 22),
      scale: 1 + ease(frame, [2670, 3095], [0, 0.04]),
      translateY: ease(frame, [2670, 3095], [10, -14]),
    },
    // Scene 5A (Outdoor Walk / Run / Hiking slow scroll)
    {
      id: 'outdoor-scroll',
      type: 'video',
      src: 'clips/clip_05_outdoor.mp4',
      from: 3080,
      duration: 330,
      opacity: windowOpacity(frame, 3095, 3395, 22),
      playbackRate: 0.8,
    },
    // Scene 5B (Health Connect Steps slow scroll)
    {
      id: 'steps-scroll',
      type: 'video',
      src: 'clips/clip_05b_steps.mp4',
      from: 3380,
      duration: 330,
      opacity: windowOpacity(frame, 3395, 3695, 22),
      playbackRate: 0.8,
    },
    // Scene 6A (Workout History slow scroll)
    {
      id: 'history-scroll',
      type: 'video',
      src: 'clips/clip_06_history.mp4',
      from: 3680,
      duration: 540,
      opacity: windowOpacity(frame, 3695, 4200, 22),
      playbackRate: 0.72,
    },
    // Scene 6B (Insights + Activity Recap 26 slow scroll)
    {
      id: 'insights-scroll',
      type: 'video',
      src: 'clips/clip_06b_insights.mp4',
      from: 4185,
      duration: 545,
      opacity: windowOpacity(frame, 4200, 4715, 22),
      playbackRate: 0.72,
    },
    // Scene 7 (Home hero pullback)
    {
      id: 'home-finale',
      type: 'video',
      src: 'clips/clip_01_home.mp4',
      from: 4700,
      duration: 420,
      opacity: windowOpacity(frame, 4715, 5110, 22),
      playbackRate: 0.75,
    },
  ];

  // Scene 1 kinetic opening phrases (0 - 300)
  const s1HeadlineOp = windowOpacity(frame, 90, 178, 16);
  const s1SubPhrases = [
    { text: 'No time.', start: 180, end: 222 },
    { text: 'No equipment.', start: 220, end: 262 },
    { text: 'No idea where to start?', start: 260, end: 304 },
  ];

  // Scene 1 Logo Reveal (425 - 540)
  const s1LogoIn = spring({ frame: frame - 428, fps, config: { damping: 14, stiffness: 90 } });
  const s1LogoOut = interpolate(frame, [515, 545], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Scene 7 3-phone fan + 4 core values (4740 - 5095)
  const fanP = spring({ frame: frame - 4775, fps, config: { damping: 15, stiffness: 85 } });
  const fanOut = interpolate(frame, [5055, 5105], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const fanOp = fanP * fanOut;

  // Final Brand Lockup (5100 - 5400)
  const finalIn = spring({ frame: frame - 5105, fps, config: { damping: 14, stiffness: 85 } });
  const finalSub = spring({ frame: frame - 5145, fps, config: { damping: 15, stiffness: 90 } });
  const lightSweepX = ease(frame, [5120, 5230], [-700, 700]);

  return (
    <AbsoluteFill
      style={{
        background: 'linear-gradient(145deg, #090D0B 0%, #111A15 52%, #0A0F0D 100%)',
        overflow: 'hidden',
      }}
    >
      {/* Upbeat electronic soundtrack ducked cleanly beneath the voice-over */}
      <Audio
        src={staticFile('bgm-fitness.mp3')}
        loop
        volume={f =>
          interpolate(
            f,
            [0, 60, 420, 540, 4710, 5100, durationInFrames - 90, durationInFrames],
            [0.04, 0.14, 0.22, 0.14, 0.14, 0.26, 0.24, 0],
            { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
          )
        }
      />

      {/* 7 English Voice-Over Tracks (exact PDF script, pages 14–15) */}
      {VO_TRACKS.map(vo => (
        <Sequence key={vo.file} from={vo.from} layout="none">
          <Audio src={staticFile(vo.file)} volume={1.0} />
        </Sequence>
      ))}

      {/* Restrained FitLens green studio rim lights */}
      <div
        style={{
          position: 'absolute',
          width: 980,
          height: 980,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(143, 209, 79, 0.12) 0%, transparent 66%)',
          top: -280 + orbY,
          right: -180 + orbX,
          transform: `scale(${heartbeat})`,
        }}
      />
      <div
        style={{
          position: 'absolute',
          width: 900,
          height: 900,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(54, 91, 72, 0.24) 0%, transparent 68%)',
          bottom: -300 - orbY,
          left: -180 - orbX,
          transform: `scale(${heartbeat})`,
        }}
      />
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: 'radial-gradient(rgba(255,255,255,0.035) 1.5px, transparent 1.5px)',
          backgroundSize: '42px 42px',
        }}
      />

      {/* === SCENE 01: THE PROBLEM (00:00 - 00:18) === */}
      {frame < 95 && (
        <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center' }}>
          <div
            style={{
              width: 140,
              height: 140,
              borderRadius: '50%',
              background: 'radial-gradient(circle, rgba(143,209,79,0.28) 0%, transparent 70%)',
              transform: `scale(${heartbeat * 1.4})`,
              opacity: interpolate(frame, [0, 30, 80, 95], [0, 0.9, 0.7, 0], {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
              }),
            }}
          />
        </AbsoluteFill>
      )}

      {s1HeadlineOp > 0.01 && (
        <AbsoluteFill
          style={{
            justifyContent: 'center',
            alignItems: 'center',
            opacity: s1HeadlineOp,
          }}
        >
          <div
            style={{
              fontFamily: THEME.fontDisplay,
              fontSize: 94,
              fontWeight: 800,
              letterSpacing: `${ease(frame, [90, 160], [0.06, -0.03])}em`,
              color: '#F5F9F4',
            }}
          >
            Getting fit is hard.
          </div>
        </AbsoluteFill>
      )}

      {s1SubPhrases.map((p, idx) => {
        const op = windowOpacity(frame, p.start, p.end, 10);
        if (op <= 0.01) return null;
        const sc = ease(frame, [p.start - 6, p.end], [0.94, 1.03]);
        return (
          <AbsoluteFill
            key={idx}
            style={{
              justifyContent: 'center',
              alignItems: 'center',
              opacity: op,
              transform: `scale(${sc})`,
            }}
          >
            <div
              style={{
                fontFamily: THEME.fontDisplay,
                fontSize: 88,
                fontWeight: 800,
                letterSpacing: '-0.03em',
                color: idx === 2 ? THEME.lime : '#F5F9F4',
              }}
            >
              {p.text}
            </div>
          </AbsoluteFill>
        );
      })}

      {frame >= 420 && frame <= 550 && (
        <AbsoluteFill
          style={{
            justifyContent: 'center',
            alignItems: 'center',
            gap: 20,
            opacity: s1LogoIn * s1LogoOut,
            transform: `scale(${0.92 + 0.08 * s1LogoIn})`,
          }}
        >
          <div
            style={{
              fontFamily: THEME.fontBody,
              fontSize: 18,
              fontWeight: 800,
              letterSpacing: 3.2,
              color: THEME.lime,
            }}
          >
            GETTING FIT SHOULDN’T BE COMPLICATED.
          </div>
          <div
            style={{
              fontFamily: THEME.fontDisplay,
              fontSize: 126,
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
              fontSize: 38,
              fontWeight: 600,
              color: 'rgba(234, 242, 236, 0.8)',
            }}
          >
            Fitness for Everyone.
          </div>
        </AbsoluteFill>
      )}

      {/* === SCENES 02 – 06: EDITORIAL COPY BLOCKS === */}
      {COPY_BLOCKS.map((b, idx) => {
        if (frame < b.start - 20 || frame > b.end + 20) return null;
        const enter = spring({ frame: frame - b.start, fps, config: { damping: 16, stiffness: 100 } });
        const exit = interpolate(frame, [b.end - 18, b.end + 4], [1, 0], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        });
        const op = enter * exit;
        const shiftX = (1 - enter) * (b.side === 'left' ? -36 : 36);

        return (
          <div
            key={idx}
            style={{
              position: 'absolute',
              top: '50%',
              left: b.side === 'left' ? 135 : undefined,
              right: b.side === 'right' ? 135 : undefined,
              width: 740,
              transform: `translateY(-50%) translateX(${shiftX}px)`,
              opacity: op,
              display: 'flex',
              flexDirection: 'column',
              gap: 22,
              zIndex: 15,
            }}
          >
            <div
              style={{
                alignSelf: 'flex-start',
                padding: '8px 18px',
                borderRadius: 999,
                backgroundColor: 'rgba(143, 209, 79, 0.14)',
                border: '1px solid rgba(143, 209, 79, 0.34)',
                color: THEME.lime,
                fontFamily: THEME.fontBody,
                fontSize: 14,
                fontWeight: 800,
                letterSpacing: 2.2,
              }}
            >
              {b.eyebrow}
            </div>

            <div
              style={{
                fontFamily: THEME.fontDisplay,
                fontSize: 76,
                fontWeight: 900,
                lineHeight: 1.04,
                letterSpacing: '-0.035em',
                color: '#F7FAF5',
                whiteSpace: 'pre-line',
              }}
            >
              {b.headline}
            </div>

            <div
              style={{
                fontFamily: THEME.fontBody,
                fontSize: 26,
                fontWeight: 400,
                lineHeight: 1.48,
                color: 'rgba(232, 240, 234, 0.76)',
                maxWidth: 650,
              }}
            >
              {b.sub}
            </div>

            {b.pills && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 6 }}>
                {b.pills.map(pill => (
                  <span
                    key={pill}
                    style={{
                      padding: '10px 18px',
                      borderRadius: 999,
                      backgroundColor: 'rgba(255, 255, 255, 0.06)',
                      border: '1px solid rgba(255, 255, 255, 0.14)',
                      color: '#E6F0E8',
                      fontFamily: THEME.fontBody,
                      fontSize: 16,
                      fontWeight: 700,
                    }}
                  >
                    {pill}
                  </span>
                ))}
              </div>
            )}
          </div>
        );
      })}

      {/* === SCENE 07A: FLANKING PHONES + 4 PROMISE VALUES (4740 - 5105) === */}
      {fanOp > 0.01 && (
        <>
          <RealPhone
            layers={[{ src: 'screens/03-plan.png', opacity: 1 }]}
            x={-450 * fanP}
            y={30}
            scale={0.72}
            rotateY={16}
            rotateX={3}
            rotateZ={-4}
            opacity={fanOp * 0.9}
            darkBezelGlow
          />
          <RealPhone
            layers={[{ src: 'screens/06-insights.png', opacity: 1 }]}
            x={450 * fanP}
            y={30}
            scale={0.72}
            rotateY={-16}
            rotateX={3}
            rotateZ={4}
            opacity={fanOp * 0.9}
            darkBezelGlow
          />
          {/* 4 minimal values along top */}
          <div
            style={{
              position: 'absolute',
              top: 56,
              left: 0,
              right: 0,
              display: 'flex',
              justifyContent: 'center',
              gap: 18,
              opacity: fanOp,
              zIndex: 25,
            }}
          >
            {['PRIVATE', 'LOCAL-FIRST', 'NO ADS', 'NO FORCED PAYWALL'].map((v, i) => {
              const vp = spring({ frame: frame - 4800 - i * 16, fps, config: { damping: 16, stiffness: 120 } });
              return (
                <div
                  key={v}
                  style={{
                    padding: '10px 22px',
                    borderRadius: 999,
                    backgroundColor: 'rgba(143, 209, 79, 0.14)',
                    border: '1px solid rgba(143, 209, 79, 0.36)',
                    color: THEME.lime,
                    fontFamily: THEME.fontBody,
                    fontSize: 15,
                    fontWeight: 800,
                    letterSpacing: 1.8,
                    opacity: vp,
                    transform: `translateY(${(1 - vp) * 14}px)`,
                  }}
                >
                  {v}
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* === THE CONTINUOUS HERO 3D PHONE WITH REAL SLOW-SCROLLING CLIPS === */}
      <CinematicPhone
        slots={slots}
        x={phoneX}
        y={phoneY}
        scale={phoneScale}
        rotateY={phoneRotateY}
        rotateX={2}
        opacity={phoneOpacity}
        rimIntensity={1}
      />

      {/* === SCENE 07B: FINAL LOGO LOCKUP WITH CONTROLLED LIGHT SWEEP (5100 - 5400) === */}
      {frame >= 5095 && (
        <AbsoluteFill
          style={{
            justifyContent: 'center',
            alignItems: 'center',
            gap: 20,
            opacity: finalIn,
            transform: `scale(${0.92 + 0.08 * finalIn})`,
            zIndex: 30,
          }}
        >
          {/* Subtle green light sweep */}
          <div
            style={{
              position: 'absolute',
              width: 320,
              height: 520,
              background: 'linear-gradient(90deg, transparent, rgba(143,209,79,0.22), transparent)',
              transform: `translateX(${lightSweepX}px) skewX(-18deg)`,
              filter: 'blur(24px)',
              pointerEvents: 'none',
            }}
          />
          <div
            style={{
              fontFamily: THEME.fontDisplay,
              fontSize: 142,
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
              fontSize: 54,
              fontWeight: 800,
              letterSpacing: '-0.02em',
              color: THEME.lime,
              opacity: finalSub,
              transform: `translateY(${(1 - finalSub) * 18}px)`,
            }}
          >
            Fitness for Everyone.
          </div>
          <div
            style={{
              marginTop: 8,
              fontFamily: THEME.fontBody,
              fontSize: 24,
              fontWeight: 500,
              letterSpacing: 3.5,
              color: 'rgba(234, 242, 236, 0.72)',
              opacity: finalSub,
            }}
          >
            YOUR FITNESS · YOUR PACE · YOUR WAY
          </div>
        </AbsoluteFill>
      )}

      <ChapterBar totalFrames={durationInFrames} />
    </AbsoluteFill>
  );
};
