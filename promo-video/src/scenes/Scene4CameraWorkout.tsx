import React from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { AmbientBackground } from '../components/AmbientBackground';
import { FeaturePill, SceneHeader } from '../components/MotionPrimitives';
import { PhoneFrame } from '../components/PhoneFrame';
import { THEME } from '../theme';

export const Scene4CameraWorkout: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Animate squats: each rep cycle is 55 frames (~1.83s), counting from 1 to 10
  const repCycle = 52;
  const repCount = Math.min(10, Math.floor((frame + 10) / repCycle) + 1);
  const phase = ((frame + 10) % repCycle) / repCycle; // 0 -> 1
  // Squat depth curve: 0 = standing, 1 = bottom of squat
  const depth = Math.sin(phase * Math.PI);

  // Skeleton joint coordinates animated by squat depth
  const hipY = 235 + depth * 55;
  const kneeXOffset = 22 + depth * 28;
  const kneeY = 310 + depth * 12;
  const shoulderY = 155 + depth * 48;
  const headY = 112 + depth * 46;

  const repPop = spring({
    frame: (frame + 10) % repCycle,
    fps,
    config: { damping: 12, stiffness: 180 },
  });

  const formGood = depth > 0.65;
  const progressPct = interpolate(repCount, [0, 10], [0, 100], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <AbsoluteFill>
      <AmbientBackground variant="dark" />
      <AbsoluteFill
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 130px',
          gap: 80,
        }}
      >
        {/* Left copy */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 30 }}>
          <SceneHeader
            eyebrow="03 · On-Device Camera AI"
            title="Hands-free rep counting. Zero video saved."
            subtitle="FitLens tracks your pose locally on your phone with MediaPipe — counting every rep in real time while keeping your video strictly in RAM."
            dark
            delay={4}
          />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 580 }}>
            <FeaturePill
              icon="🔒"
              label="100% On-Device Privacy"
              sublabel="Frames stay in RAM — never recorded, never uploaded"
              dark
              delay={26}
            />
            <FeaturePill
              icon="⚡"
              label="Auto-fills your active set"
              sublabel="Counts flow straight into your workout log & rest timer"
              dark
              delay={44}
            />
          </div>
        </div>

        {/* Right Phone: Live Camera UI */}
        <PhoneFrame activeTab="none" tiltY={-8} delay={6} darkScreen>
          <div
            style={{
              width: '100%',
              height: '100%',
              position: 'relative',
              background: 'radial-gradient(circle at 50% 40%, #1F3229 0%, #0D1511 100%)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              padding: 18,
              fontFamily: THEME.fontBody,
            }}
          >
            {/* Top camera HUD */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', zIndex: 5 }}>
              <div
                style={{
                  padding: '6px 12px',
                  borderRadius: 999,
                  backgroundColor: 'rgba(143, 209, 79, 0.18)',
                  border: '1px solid rgba(143, 209, 79, 0.45)',
                  color: THEME.lime,
                  fontSize: 11,
                  fontWeight: 800,
                }}
              >
                ● ON-DEVICE · RAM ONLY
              </div>
              <div
                style={{
                  padding: '6px 11px',
                  borderRadius: 999,
                  backgroundColor: 'rgba(255,255,255,0.1)',
                  color: '#FFF',
                  fontSize: 12,
                  fontWeight: 700,
                }}
              >
                Squat
              </div>
            </div>

            {/* Animated Pose Skeleton */}
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative' }}>
              {/* Subtle framing brackets */}
              <svg width="320" height="440" viewBox="0 0 320 440" fill="none">
                {/* Corner guides */}
                <path d="M24 60 V24 H60" stroke="rgba(255,255,255,0.28)" strokeWidth="3" strokeLinecap="round" />
                <path d="M260 24 H296 V60" stroke="rgba(255,255,255,0.28)" strokeWidth="3" strokeLinecap="round" />
                <path d="M24 380 V416 H60" stroke="rgba(255,255,255,0.28)" strokeWidth="3" strokeLinecap="round" />
                <path d="M260 416 H296 V380" stroke="rgba(255,255,255,0.28)" strokeWidth="3" strokeLinecap="round" />

                {/* Pose bones */}
                <g stroke={formGood ? THEME.lime : '#7FD8A8'} strokeWidth="5" strokeLinecap="round">
                  {/* Torso */}
                  <line x1="160" y1={shoulderY} x2="160" y2={hipY} />
                  {/* Shoulders */}
                  <line x1="122" y1={shoulderY + 6} x2="198" y2={shoulderY + 6} />
                  {/* Arms forward for balance */}
                  <line x1="122" y1={shoulderY + 6} x2={96 - depth * 10} y2={shoulderY + 42 - depth * 12} />
                  <line x1="198" y1={shoulderY + 6} x2={224 + depth * 10} y2={shoulderY + 42 - depth * 12} />
                  {/* Thighs */}
                  <line x1="145" y1={hipY} x2={160 - kneeXOffset} y2={kneeY} />
                  <line x1="175" y1={hipY} x2={160 + kneeXOffset} y2={kneeY} />
                  {/* Shins */}
                  <line x1={160 - kneeXOffset} y1={kneeY} x2="134" y2="390" />
                  <line x1={160 + kneeXOffset} y1={kneeY} x2="186" y2="390" />
                </g>

                {/* Head */}
                <circle cx="160" cy={headY} r="22" stroke={THEME.lime} strokeWidth="4" fill="rgba(143,209,79,0.14)" />

                {/* Keypoint dots */}
                {[
                  [122, shoulderY + 6],
                  [198, shoulderY + 6],
                  [145, hipY],
                  [175, hipY],
                  [160 - kneeXOffset, kneeY],
                  [160 + kneeXOffset, kneeY],
                  [134, 390],
                  [186, 390],
                ].map(([cx, cy], idx) => (
                  <circle key={idx} cx={cx} cy={cy} r="6.5" fill="#FFF" stroke={THEME.forest} strokeWidth="2.5" />
                ))}
              </svg>

              {/* Form cue pill */}
              <div
                style={{
                  position: 'absolute',
                  bottom: 12,
                  padding: '7px 16px',
                  borderRadius: 999,
                  backgroundColor: formGood ? 'rgba(143, 209, 79, 0.25)' : 'rgba(255,255,255,0.12)',
                  border: `1px solid ${formGood ? THEME.lime : 'rgba(255,255,255,0.2)'}`,
                  color: formGood ? THEME.lime : '#EAF2EC',
                  fontSize: 13,
                  fontWeight: 700,
                }}
              >
                {formGood ? '✓ Good depth — stand tall!' : 'Lower with control…'}
              </div>
            </div>

            {/* Bottom Rep Counter Card */}
            <div
              style={{
                padding: '16px 20px',
                borderRadius: 24,
                backgroundColor: 'rgba(255, 253, 247, 0.10)',
                border: '1px solid rgba(255,255,255,0.15)',
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: 'rgba(255,255,255,0.65)', letterSpacing: 1 }}>
                    REPS COUNTED
                  </div>
                  <div
                    style={{
                      fontFamily: THEME.fontDisplay,
                      fontSize: 52,
                      fontWeight: 900,
                      color: '#FFF',
                      fontVariantNumeric: 'tabular-nums',
                      transform: `scale(${0.92 + 0.14 * repPop})`,
                      transformOrigin: 'left center',
                    }}
                  >
                    {repCount}
                    <span style={{ fontSize: 22, color: 'rgba(255,255,255,0.5)', fontWeight: 600 }}> / 10</span>
                  </div>
                </div>
                <div
                  style={{
                    padding: '10px 18px',
                    borderRadius: 16,
                    backgroundColor: THEME.lime,
                    color: THEME.forestDeep,
                    fontSize: 14,
                    fontWeight: 800,
                  }}
                >
                  Save reps
                </div>
              </div>
              {/* Progress bar */}
              <div style={{ height: 7, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.14)', overflow: 'hidden' }}>
                <div style={{ width: `${progressPct}%`, height: '100%', backgroundColor: THEME.lime }} />
              </div>
            </div>
          </div>
        </PhoneFrame>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
