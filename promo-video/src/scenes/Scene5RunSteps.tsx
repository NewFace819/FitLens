import React from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { AmbientBackground } from '../components/AmbientBackground';
import { FeaturePill, SceneHeader } from '../components/MotionPrimitives';
import { PhoneFrame } from '../components/PhoneFrame';
import { THEME } from '../theme';

const WEEK_STEPS = [
  { day: 'M', steps: 6400 },
  { day: 'T', steps: 8200 },
  { day: 'W', steps: 5100 },
  { day: 'T', steps: 9400 },
  { day: 'F', steps: 7850 },
  { day: 'S', steps: 10200 },
  { day: 'S', steps: 8420 },
];

export const Scene5RunSteps: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Animated GPS route draw + live distance & steps counter
  const routeProgress = interpolate(frame, [20, 260], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const km = (routeProgress * 5.24).toFixed(2);
  const stepsToday = Math.round(interpolate(frame, [20, 260], [2100, 8420], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  }));

  const routeDashLen = 460;
  const dashOffset = routeDashLen * (1 - routeProgress);

  return (
    <AbsoluteFill>
      <AmbientBackground variant="warm" />
      <AbsoluteFill
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 130px',
          gap: 80,
        }}
      >
        {/* Left Phone: Outdoor Run Map + Health Connect Steps */}
        <PhoneFrame activeTab="Home" tiltY={8} delay={5}>
          <div
            style={{
              padding: '14px 18px',
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
              fontFamily: THEME.fontBody,
            }}
          >
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: 11, fontWeight: 800, color: THEME.forest, letterSpacing: 1.2 }}>
                  OUTDOOR RUN · LIVE
                </div>
                <div style={{ fontFamily: THEME.fontDisplay, fontSize: 23, fontWeight: 800, color: THEME.forestDark }}>
                  Morning Lake Loop
                </div>
              </div>
              <span
                style={{
                  padding: '5px 11px',
                  borderRadius: 999,
                  backgroundColor: THEME.sageLight,
                  color: THEME.forest,
                  fontSize: 11,
                  fontWeight: 800,
                }}
              >
                GPS + Steps
              </span>
            </div>

            {/* Stylized MapLibre Route Card */}
            <div
              style={{
                height: 220,
                borderRadius: 22,
                backgroundColor: '#E8EFE2',
                border: `1px solid ${THEME.sageBorder}`,
                position: 'relative',
                overflow: 'hidden',
              }}
            >
              <svg width="338" height="220" viewBox="0 0 338 220" fill="none">
                {/* Soft park & lake background */}
                <path d="M0 160 Q90 120 170 155 T338 135 V220 H0 Z" fill="#D4E6E8" />
                <circle cx="85" cy="70" r="46" fill="#DCE8D1" />
                <circle cx="260" cy="60" r="54" fill="#DCE8D1" />
                {/* Subtle street grid */}
                <path d="M0 55 H338 M0 110 H338 M110 0 V220 M230 0 V220" stroke="rgba(255,255,255,0.6)" strokeWidth="2" />
                {/* Animated GPS Route */}
                <path
                  d="M44 172 C55 110, 95 62, 152 68 C210 74, 224 128, 274 114 C306 105, 304 58, 266 44"
                  stroke={THEME.forest}
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={routeDashLen}
                  strokeDashoffset={dashOffset}
                />
                {/* Start pin */}
                <circle cx="44" cy="172" r="7" fill={THEME.forest} stroke="#FFF" strokeWidth="3" />
                {/* Glowing live runner dot */}
                {routeProgress > 0.95 && (
                  <circle cx="266" cy="44" r="9" fill={THEME.lime} stroke={THEME.forestDeep} strokeWidth="3" />
                )}
              </svg>

              {/* Floating metrics bar */}
              <div
                style={{
                  position: 'absolute',
                  bottom: 10,
                  left: 10,
                  right: 10,
                  padding: '10px 14px',
                  borderRadius: 16,
                  backgroundColor: 'rgba(255, 253, 247, 0.94)',
                  display: 'flex',
                  justifyContent: 'space-between',
                }}
              >
                <div>
                  <div style={{ fontSize: 10, fontWeight: 700, color: THEME.muted }}>DISTANCE</div>
                  <div style={{ fontSize: 20, fontWeight: 900, color: THEME.forestDark, fontVariantNumeric: 'tabular-nums' }}>
                    {km} km
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 10, fontWeight: 700, color: THEME.muted }}>PACE</div>
                  <div style={{ fontSize: 20, fontWeight: 900, color: THEME.forestDark }}>5:38 /km</div>
                </div>
                <div>
                  <div style={{ fontSize: 10, fontWeight: 700, color: THEME.muted }}>TIME</div>
                  <div style={{ fontSize: 20, fontWeight: 900, color: THEME.forestDark }}>29:32</div>
                </div>
              </div>
            </div>

            {/* Health Connect Steps 7-day History Card */}
            <div
              style={{
                padding: '14px 16px',
                borderRadius: 22,
                backgroundColor: THEME.card,
                border: `1px solid ${THEME.cardBorder}`,
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <div>
                  <div style={{ fontSize: 10, fontWeight: 800, color: THEME.forest, letterSpacing: 1.2 }}>
                    HEALTH CONNECT STEPS
                  </div>
                  <div
                    style={{
                      fontFamily: THEME.fontDisplay,
                      fontSize: 28,
                      fontWeight: 900,
                      color: THEME.forestDark,
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {stepsToday.toLocaleString('en')}
                    <span style={{ fontSize: 13, fontWeight: 600, color: THEME.muted }}> / 8,000 goal</span>
                  </div>
                </div>
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 800,
                    color: THEME.forest,
                    backgroundColor: THEME.sageLight,
                    padding: '4px 9px',
                    borderRadius: 999,
                  }}
                >
                  90-day cache
                </span>
              </div>

              {/* 7-day animated bar chart */}
              <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, height: 96, paddingTop: 6 }}>
                {WEEK_STEPS.map((item, idx) => {
                  const barP = spring({
                    frame: frame - 80 - idx * 8,
                    fps,
                    config: { damping: 14, stiffness: 100 },
                  });
                  const h = Math.round((item.steps / 11000) * 74 * barP);
                  const isToday = idx === 6;
                  return (
                    <div
                      key={idx}
                      style={{
                        flex: 1,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: 5,
                      }}
                    >
                      <div
                        style={{
                          width: '100%',
                          height: Math.max(6, h),
                          borderRadius: 8,
                          backgroundColor: isToday ? THEME.forest : item.steps >= 8000 ? THEME.mint : THEME.sageBorder,
                        }}
                      />
                      <span
                        style={{
                          fontSize: 10,
                          fontWeight: isToday ? 800 : 600,
                          color: isToday ? THEME.forestDark : THEME.muted,
                        }}
                      >
                        {item.day}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </PhoneFrame>

        {/* Right copy */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 30 }}>
          <SceneHeader
            eyebrow="04 · Outdoor Runs & Health Connect"
            title="Every step and kilometer, synced automatically."
            subtitle="Track live GPS routes on crisp offline-ready maps, browse past-day Health Connect steps, and convert steps into running distance in one tap."
            delay={4}
          />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 560 }}>
            <FeaturePill
              icon="🗺️"
              label="Live GPS Route & Goals"
              sublabel="Set distance, time, or calorie targets with real-time splits"
              delay={25}
            />
            <FeaturePill
              icon="👟"
              label="Past-Day Steps History"
              sublabel="Synced via Android Health Connect & persisted 90 days locally"
              delay={42}
            />
          </div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
