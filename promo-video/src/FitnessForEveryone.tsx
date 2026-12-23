import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Easing,
  interpolate,
  interpolateColors,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { ChapterBar } from './components/MotionPrimitives';
import { RealPhone, screenWeight, type ScreenLayer } from './components/RealPhone';
import { THEME } from './theme';

export const V2_TOTAL_FRAMES = 3060; // 102 seconds (1m 42s) at 30fps

// Smooth helper with cubic easing
function ease(frame: number, inRange: number[], outRange: number[]): number {
  return interpolate(frame, inRange, outRange, {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });
}

interface StoryBeat {
  start: number;
  end: number;
  side: 'left' | 'right';
  tag: string;
  headline: string;
  sub: string;
  dark?: boolean;
}

const STORY_BEATS: StoryBeat[] = [
  {
    start: 455,
    end: 895,
    side: 'left',
    tag: 'FOR FIRST-TIMERS',
    headline: 'Start where\nyou are.',
    sub: 'No gym required. No guesswork. Just a calm daily rhythm shaped around your real life.',
  },
  {
    start: 915,
    end: 1375,
    side: 'right',
    tag: 'FOR EVERY PACE & BODY',
    headline: 'Move safely,\nat your own pace.',
    sub: 'Balanced weekly plans and workouts that adapt to your energy — and protect the joints you care about.',
  },
  {
    start: 1395,
    end: 1855,
    side: 'left',
    tag: 'FOR HOME MOVERS',
    headline: 'A coach right\nin your pocket.',
    sub: 'Press start, move freely, and let on-device AI count your reps — with complete privacy.',
    dark: true,
  },
  {
    start: 1875,
    end: 2305,
    side: 'right',
    tag: 'FOR WALKERS & RUNNERS',
    headline: 'Every step\ncounts.',
    sub: 'From a quiet neighborhood walk to a morning run — every movement adds up automatically.',
  },
  {
    start: 2325,
    end: 2675,
    side: 'left',
    tag: 'FOR THE LONG RUN',
    headline: 'Progress that\nfeels human.',
    sub: 'Rest when you need to. Learn as you go. Celebrate every milestone of your own journey.',
  },
];

const HOOK_LINES = [
  { text: 'For the first-timers.', start: 12, end: 95 },
  { text: 'For busy days.', start: 85, end: 168 },
  { text: 'For sore knees.', start: 158, end: 242 },
  { text: 'For everyday movers.', start: 232, end: 315 },
];

export const FitnessForEveryone: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  // Subtle rhythmic beat pulse synced to 128 BPM (~14.06 frames per beat at 30fps)
  const beatPhase = Math.sin((frame / 14.06) * Math.PI * 2);
  const beatPulse = 1 + Math.max(0, beatPhase) * 0.014;

  // Continuous background color morph: Dark intro -> Warm paper -> Dark coach scene -> Warm paper -> Dark finale
  const bgTop = interpolateColors(
    frame,
    [0, 300, 345, 1360, 1410, 1840, 1890, 2655, 2710, 3060],
    [
      '#15241D',
      '#15241D',
      THEME.paper,
      THEME.paper,
      '#16261E',
      '#16261E',
      THEME.paper,
      THEME.paper,
      '#15241D',
      '#15241D',
    ],
  );
  const bgBottom = interpolateColors(
    frame,
    [0, 300, 345, 1360, 1410, 1840, 1890, 2655, 2710, 3060],
    [
      '#1D3328',
      '#1D3328',
      '#EAECE0',
      '#EAECE0',
      '#213A2E',
      '#213A2E',
      '#EAECE0',
      '#EAECE0',
      '#1E362A',
      '#1E362A',
    ],
  );

  const isDarkBg = frame < 325 || (frame >= 1385 && frame < 1865) || frame >= 2685;

  // Ambient floating orbs
  const orbX = Math.sin(frame * 0.018) * 65;
  const orbY = Math.cos(frame * 0.014) * 45;

  // === CONTINUOUS 3D PHONE CHOREOGRAPHY ===
  // Single hero phone glides smoothly across the entire video without abrupt cuts!
  // Beat 1 (450-900): Right (+440)
  // Beat 2 (900-1380): Left (-440)
  // Beat 3 (1380-1860): Right (+440)
  // Beat 4 (1860-2310): Left (-440)
  // Beat 5 (2310-2680): Right (+440)
  // Finale (2680-2850): Center (0) fan-out, then fades out cleanly for final brand lockup
  const phoneX = ease(
    frame,
    [430, 485, 880, 945, 1360, 1425, 1840, 1905, 2290, 2355, 2665, 2720],
    [980, 440, 440, -440, -440, 440, 440, -440, -440, 440, 440, 0],
  );

  const phoneRotateY = ease(
    frame,
    [430, 485, 880, 945, 1360, 1425, 1840, 1905, 2290, 2355, 2665, 2720],
    [-26, -10, -8, 10, 8, -10, -8, 10, 8, -10, -8, 0],
  ) + Math.sin(frame * 0.04) * 2.2;

  const phoneScale = ease(
    frame,
    [430, 485, 2665, 2720, 2815, 2860],
    [0.86, 1.0, 1.0, 0.84, 0.84, 0.72],
  );

  const phoneOpacity = interpolate(
    frame,
    [430, 470, 2815, 2855],
    [0, 1, 1, 0],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
  );

  const phoneY = Math.sin(frame * 0.05) * 7;

  // Flanking phones for the 3-phone finale fan (frames 2690 - 2855)
  const fanP = spring({ frame: frame - 2705, fps, config: { damping: 15, stiffness: 90 } });
  const fanFadeOut = interpolate(frame, [2815, 2855], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const fanOpacity = fanP * fanFadeOut;

  // Real FitLens screenshots layered inside the continuous phone with smooth crossfade + gentle slide
  const screenLayers: ScreenLayer[] = [
    {
      src: 'screens/01-home.png',
      opacity: Math.max(
        screenWeight(frame, 445, 900, 24),
        screenWeight(frame, 2685, 2860, 22),
      ),
      scale: 1 + ease(frame, [455, 895], [0, 0.03]),
    },
    {
      src: 'screens/03-plan.png',
      opacity: screenWeight(frame, 910, 1145, 22),
      translateY: ease(frame, [910, 1145], [8, -10]),
    },
    {
      src: 'screens/04-library.png',
      opacity: screenWeight(frame, 1145, 1380, 22),
      translateY: ease(frame, [1145, 1380], [10, -8]),
    },
    {
      src: 'screens/08-workout.png',
      opacity: screenWeight(frame, 1390, 1625, 22),
      scale: 1 + ease(frame, [1390, 1625], [0, 0.025]),
    },
    {
      src: 'screens/10-camera.png',
      opacity: screenWeight(frame, 1625, 1860, 22),
      translateY: ease(frame, [1625, 1860], [12, -8]),
    },
    {
      src: 'screens/07-outdoor.png',
      opacity: screenWeight(frame, 1870, 2095, 22),
      scale: 1 + ease(frame, [1870, 2095], [0, 0.025]),
    },
    {
      src: 'screens/02-steps.png',
      opacity: screenWeight(frame, 2095, 2310, 22),
      translateY: ease(frame, [2095, 2310], [10, -6]),
    },
    {
      src: 'screens/06-insights.png',
      opacity: screenWeight(frame, 2320, 2685, 24),
      scale: 1 + ease(frame, [2320, 2685], [0, 0.03]),
    },
  ];

  // Brand Intro Title (frames 315 - 455)
  const introIn = spring({ frame: frame - 320, fps, config: { damping: 14, stiffness: 95 } });
  const introOut = interpolate(frame, [422, 455], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Final Outro Lockup (frames 2845 - 3060)
  const outroIn = spring({ frame: frame - 2850, fps, config: { damping: 14, stiffness: 90 } });
  const outroSub = spring({ frame: frame - 2882, fps, config: { damping: 15, stiffness: 95 } });

  return (
    <AbsoluteFill
      style={{
        background: `linear-gradient(135deg, ${bgTop} 0%, ${bgBottom} 100%)`,
        overflow: 'hidden',
      }}
    >
      {/* Upbeat 128 BPM Fitness Soundtrack (Nonstop — Kevin MacLeod, CC BY 4.0) */}
      <Audio
        src={staticFile('bgm-fitness.mp3')}
        loop
        volume={f =>
          interpolate(
            f,
            [0, 35, durationInFrames - 75, durationInFrames],
            [0, 0.34, 0.34, 0],
            { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
          )
        }
      />

      {/* Ambient drifting orbs with subtle music beat pulse */}
      <div
        style={{
          position: 'absolute',
          width: 960,
          height: 960,
          borderRadius: '50%',
          background: isDarkBg
            ? 'radial-gradient(circle, rgba(143, 209, 79, 0.18) 0%, transparent 68%)'
            : 'radial-gradient(circle, rgba(143, 209, 79, 0.18) 0%, transparent 68%)',
          top: -260 + orbY,
          right: -180 + orbX,
          transform: `scale(${beatPulse})`,
        }}
      />
      <div
        style={{
          position: 'absolute',
          width: 880,
          height: 880,
          borderRadius: '50%',
          background: isDarkBg
            ? 'radial-gradient(circle, rgba(92, 169, 120, 0.22) 0%, transparent 68%)'
            : 'radial-gradient(circle, rgba(54, 91, 72, 0.10) 0%, transparent 68%)',
          bottom: -280 - orbY,
          left: -180 - orbX,
          transform: `scale(${beatPulse})`,
        }}
      />

      {/* Subtle architectural dot grid */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: isDarkBg
            ? 'radial-gradient(rgba(255,255,255,0.05) 1.5px, transparent 1.5px)'
            : 'radial-gradient(rgba(36,59,48,0.055) 1.5px, transparent 1.5px)',
          backgroundSize: '38px 38px',
        }}
      />

      {/* === ACT 1A: KINETIC OPENING HOOK (0 - 320) === */}
      {HOOK_LINES.map((line, i) => {
        if (frame < line.start - 5 || frame > line.end + 5) return null;
        const enter = spring({
          frame: frame - line.start,
          fps,
          config: { damping: 16, stiffness: 130 },
        });
        const exit = interpolate(frame, [line.end - 16, line.end], [1, 0], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        });
        return (
          <AbsoluteFill
            key={i}
            style={{
              justifyContent: 'center',
              alignItems: 'center',
              padding: '0 140px',
              opacity: enter * exit,
              transform: `translateY(${(1 - enter) * 44}px) scale(${0.95 + 0.05 * enter})`,
            }}
          >
            <div
              style={{
                fontFamily: THEME.fontDisplay,
                fontSize: 92,
                fontWeight: 900,
                letterSpacing: '-0.035em',
                color: '#F6FAF4',
                textAlign: 'center',
              }}
            >
              {line.text}
            </div>
            <div
              style={{
                marginTop: 26,
                width: 110 * enter,
                height: 6,
                borderRadius: 3,
                backgroundColor: THEME.lime,
              }}
            />
          </AbsoluteFill>
        );
      })}

      {/* === ACT 1B: SLOGAN REVEAL — FITLENS: FITNESS FOR EVERYONE (315 - 455) === */}
      {frame >= 315 && frame <= 460 && (
        <AbsoluteFill
          style={{
            justifyContent: 'center',
            alignItems: 'center',
            gap: 20,
            opacity: introIn * introOut,
            transform: `scale(${0.92 + 0.08 * introIn})`,
          }}
        >
          <div
            style={{
              padding: '10px 24px',
              borderRadius: 999,
              backgroundColor: THEME.sageLight,
              border: `1px solid ${THEME.sageBorder}`,
              fontFamily: THEME.fontBody,
              fontSize: 18,
              fontWeight: 800,
              letterSpacing: 2.2,
              color: THEME.forest,
              textTransform: 'uppercase',
            }}
          >
            INTRODUCING FITLENS
          </div>
          <div
            style={{
              fontFamily: THEME.fontDisplay,
              fontSize: 116,
              fontWeight: 900,
              letterSpacing: '-0.04em',
              color: THEME.forestDark,
              textAlign: 'center',
              lineHeight: 1.02,
            }}
          >
            Fitness for Everyone.
          </div>
        </AbsoluteFill>
      )}

      {/* === STORY BEATS COPY (ACTS 2 - 6) === */}
      {STORY_BEATS.map((beat, idx) => {
        if (frame < beat.start - 20 || frame > beat.end + 25) return null;
        const enter = spring({
          frame: frame - beat.start,
          fps,
          config: { damping: 17, stiffness: 105 },
        });
        const exit = interpolate(frame, [beat.end - 22, beat.end + 4], [1, 0], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        });
        const opacity = enter * exit;
        const shiftX = (1 - enter) * (beat.side === 'left' ? -40 : 40);

        return (
          <div
            key={idx}
            style={{
              position: 'absolute',
              top: '50%',
              left: beat.side === 'left' ? 140 : undefined,
              right: beat.side === 'right' ? 140 : undefined,
              width: 720,
              transform: `translateY(-50%) translateX(${shiftX}px)`,
              opacity,
              display: 'flex',
              flexDirection: 'column',
              gap: 22,
              zIndex: 15,
            }}
          >
            <div
              style={{
                alignSelf: 'flex-start',
                padding: '9px 20px',
                borderRadius: 999,
                backgroundColor: beat.dark ? 'rgba(143, 209, 79, 0.16)' : THEME.sageLight,
                border: `1px solid ${beat.dark ? 'rgba(143, 209, 79, 0.36)' : THEME.sageBorder}`,
                color: beat.dark ? THEME.lime : THEME.forest,
                fontFamily: THEME.fontBody,
                fontSize: 15,
                fontWeight: 800,
                letterSpacing: 2,
              }}
            >
              {beat.tag}
            </div>

            <div
              style={{
                fontFamily: THEME.fontDisplay,
                fontSize: 82,
                fontWeight: 900,
                lineHeight: 1.04,
                letterSpacing: '-0.035em',
                color: beat.dark ? '#F7FAF5' : THEME.forestDark,
                whiteSpace: 'pre-line',
              }}
            >
              {beat.headline}
            </div>

            <div
              style={{
                fontFamily: THEME.fontBody,
                fontSize: 28,
                fontWeight: 400,
                lineHeight: 1.45,
                color: beat.dark ? 'rgba(234, 242, 236, 0.80)' : THEME.muted,
                maxWidth: 640,
              }}
            >
              {beat.sub}
            </div>
          </div>
        );
      })}

      {/* === FLANKING 3D PHONES FOR FINALE FAN (2690 - 2855) === */}
      {fanOpacity > 0.01 && (
        <>
          <RealPhone
            layers={[{ src: 'screens/03-plan.png', opacity: 1 }]}
            x={-420 * fanP}
            y={28}
            scale={0.74}
            rotateY={16}
            rotateX={3}
            rotateZ={-4}
            opacity={fanOpacity * 0.92}
            darkBezelGlow
          />
          <RealPhone
            layers={[{ src: 'screens/06-insights.png', opacity: 1 }]}
            x={420 * fanP}
            y={28}
            scale={0.74}
            rotateY={-16}
            rotateX={3}
            rotateZ={4}
            opacity={fanOpacity * 0.92}
            darkBezelGlow
          />
        </>
      )}

      {/* === THE CONTINUOUS HERO 3D PHONE (100% REAL FITLENS UI) === */}
      <RealPhone
        layers={screenLayers}
        x={phoneX}
        y={phoneY}
        scale={phoneScale}
        rotateY={phoneRotateY}
        rotateX={2}
        opacity={phoneOpacity}
        darkBezelGlow={isDarkBg}
      />

      {/* === ACT 7: FINAL SLOGAN LOCKUP (2845 - 3060) === */}
      {frame >= 2845 && (
        <AbsoluteFill
          style={{
            justifyContent: 'center',
            alignItems: 'center',
            gap: 22,
            opacity: outroIn,
            transform: `scale(${0.92 + 0.08 * outroIn})`,
            zIndex: 30,
          }}
        >
          <div
            style={{
              fontFamily: THEME.fontDisplay,
              fontSize: 124,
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
              letterSpacing: '-0.025em',
              color: THEME.lime,
              opacity: outroSub,
              transform: `translateY(${(1 - outroSub) * 18}px)`,
            }}
          >
            Fitness for Everyone.
          </div>
          <div
            style={{
              marginTop: 14,
              display: 'flex',
              gap: 14,
              opacity: outroSub,
            }}
          >
            {['Every Level', 'Every Body', 'Every Day'].map(pill => (
              <span
                key={pill}
                style={{
                  padding: '12px 26px',
                  borderRadius: 999,
                  backgroundColor: 'rgba(255,255,255,0.09)',
                  border: '1px solid rgba(143, 209, 79, 0.35)',
                  color: '#EAF2EC',
                  fontFamily: THEME.fontBody,
                  fontSize: 20,
                  fontWeight: 700,
                }}
              >
                {pill}
              </span>
            ))}
          </div>
        </AbsoluteFill>
      )}

      <ChapterBar totalFrames={durationInFrames} />
    </AbsoluteFill>
  );
};
