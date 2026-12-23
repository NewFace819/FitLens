import React from 'react';
import { AbsoluteFill, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { AmbientBackground } from '../components/AmbientBackground';
import { FeaturePill, SceneHeader } from '../components/MotionPrimitives';
import { PhoneFrame } from '../components/PhoneFrame';
import { THEME } from '../theme';

const SESSIONS = [
  { day: 'MON', title: 'Upper Body Push', level: 'Medium', color: THEME.amber, bg: THEME.amberBg, muscles: ['Chest', 'Shoulders'], delay: 45 },
  { day: 'TUE', title: 'Rest & Mobility', level: 'Recovery', color: THEME.mint, bg: THEME.sageLight, muscles: ['Active rest'], delay: 70 },
  { day: 'WED', title: 'Core Foundations', level: 'Easy', color: THEME.forest, bg: THEME.sageLight, muscles: ['Core', 'Glutes'], delay: 95 },
  { day: 'FRI', title: 'Full Body Strength', level: 'Hard', color: THEME.coral, bg: THEME.coralBg, muscles: ['Back', 'Arms'], delay: 120 },
];

const LIBRARY_EXERCISES = [
  { name: 'Wall Push-Up', level: 'Easy', color: THEME.forest, bg: THEME.sageLight, safe: true },
  { name: 'Dead Bug', level: 'Medium', color: THEME.amber, bg: THEME.amberBg, safe: true },
  { name: 'Bench Press', level: 'Hard', color: THEME.coral, bg: THEME.coralBg, safe: true },
  { name: 'Goblet Squat', level: 'Medium', color: THEME.amber, bg: THEME.amberBg, safe: false },
];

export const Scene3PlanLibrary: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // 0-300: Weekly Plan + AI badge + Muscle Heatmap
  // 300-570: Workout Library + Level filters + "Safe for me" toggle
  const showLibrary = frame >= 300;
  const safeFilterOn = frame >= 410;
  const levelFilterOn = frame >= 485;

  const heatmapGlow = spring({ frame: frame - 135, fps, config: { damping: 14, stiffness: 80 } });
  const libEnter = spring({ frame: frame - 300, fps, config: { damping: 16, stiffness: 100 } });

  const filteredLib = LIBRARY_EXERCISES.filter(ex => {
    if (safeFilterOn && !ex.safe) return false;
    if (levelFilterOn && ex.level !== 'Easy') return false;
    return true;
  });

  return (
    <AbsoluteFill>
      <AmbientBackground variant="sage" />
      <AbsoluteFill
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 130px',
          gap: 80,
        }}
      >
        {/* Left Phone (alternate side for visual rhythm!) */}
        <PhoneFrame activeTab="Plan" tiltY={9} delay={5}>
          {!showLibrary ? (
            <div
              style={{
                padding: '14px 18px',
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
                fontFamily: THEME.fontBody,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: 11, fontWeight: 800, color: THEME.forest, letterSpacing: 1.2 }}>
                    THIS WEEK
                  </div>
                  <div style={{ fontFamily: THEME.fontDisplay, fontSize: 24, fontWeight: 800, color: THEME.forestDark }}>
                    Your AI Plan
                  </div>
                </div>
                <div
                  style={{
                    padding: '6px 12px',
                    borderRadius: 999,
                    backgroundColor: THEME.forest,
                    color: '#FFF',
                    fontSize: 11,
                    fontWeight: 700,
                  }}
                >
                  ✦ Gemini AI
                </div>
              </div>

              {/* Mini Muscle Heatmap card */}
              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: 20,
                  backgroundColor: THEME.card,
                  border: `1px solid ${THEME.cardBorder}`,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 14,
                }}
              >
                <svg width="64" height="86" viewBox="0 0 64 86" fill="none">
                  {/* Minimalist torso/body heatmap */}
                  <circle cx="32" cy="11" r="7" fill="#DCE3D4" />
                  <rect
                    x="18"
                    y="21"
                    width="28"
                    height="22"
                    rx="8"
                    fill={THEME.forest}
                    opacity={0.3 + 0.7 * heatmapGlow}
                  />
                  <rect
                    x="22"
                    y="45"
                    width="20"
                    height="14"
                    rx="5"
                    fill={THEME.mint}
                    opacity={0.25 + 0.75 * heatmapGlow}
                  />
                  <rect x="10" y="23" width="6" height="24" rx="3" fill={THEME.lime} opacity={0.4 + 0.6 * heatmapGlow} />
                  <rect x="48" y="23" width="6" height="24" rx="3" fill={THEME.lime} opacity={0.4 + 0.6 * heatmapGlow} />
                  <rect x="21" y="61" width="9" height="22" rx="4" fill="#DCE3D4" />
                  <rect x="34" y="61" width="9" height="22" rx="4" fill="#DCE3D4" />
                </svg>
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 5 }}>
                  <div style={{ fontSize: 13, fontWeight: 800, color: THEME.ink }}>
                    Weekly Muscle Balance
                  </div>
                  <div style={{ fontSize: 11, color: THEME.muted, lineHeight: 1.35 }}>
                    3 training days · Rest days protected · Knee-friendly
                  </div>
                  <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                    {['Chest', 'Core', 'Back'].map(m => (
                      <span
                        key={m}
                        style={{
                          fontSize: 10,
                          fontWeight: 700,
                          padding: '3px 8px',
                          borderRadius: 999,
                          backgroundColor: THEME.sageLight,
                          color: THEME.forest,
                        }}
                      >
                        {m}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Session cards */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                {SESSIONS.map(s => {
                  const p = spring({ frame: frame - s.delay, fps, config: { damping: 16, stiffness: 120 } });
                  return (
                    <div
                      key={s.day}
                      style={{
                        padding: '12px 14px',
                        borderRadius: 18,
                        backgroundColor: THEME.card,
                        border: `1px solid ${THEME.cardBorder}`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        opacity: p,
                        transform: `translateX(${(1 - p) * 28}px)`,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
                        <div
                          style={{
                            width: 40,
                            padding: '6px 0',
                            borderRadius: 12,
                            backgroundColor: THEME.surface,
                            textAlign: 'center',
                            fontSize: 10,
                            fontWeight: 800,
                            color: THEME.forest,
                          }}
                        >
                          {s.day}
                        </div>
                        <div>
                          <div style={{ fontSize: 14, fontWeight: 700, color: THEME.ink }}>{s.title}</div>
                          <div style={{ fontSize: 11, color: THEME.muted }}>{s.muscles.join(' · ')}</div>
                        </div>
                      </div>
                      <span
                        style={{
                          padding: '4px 9px',
                          borderRadius: 999,
                          backgroundColor: s.bg,
                          color: s.color,
                          fontSize: 10,
                          fontWeight: 800,
                        }}
                      >
                        {s.level}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div
              style={{
                padding: '14px 18px',
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
                fontFamily: THEME.fontBody,
                opacity: libEnter,
                transform: `translateY(${(1 - libEnter) * 24}px)`,
              }}
            >
              <div>
                <div style={{ fontSize: 11, fontWeight: 800, color: THEME.forest, letterSpacing: 1.2 }}>
                  WORKOUT LIBRARY
                </div>
                <div style={{ fontFamily: THEME.fontDisplay, fontSize: 24, fontWeight: 800, color: THEME.forestDark }}>
                  Smart Exercise Filters
                </div>
              </div>

              {/* Filter chips */}
              <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
                <span
                  style={{
                    padding: '6px 12px',
                    borderRadius: 999,
                    backgroundColor: safeFilterOn ? THEME.forest : THEME.card,
                    color: safeFilterOn ? '#FFF' : THEME.ink,
                    border: `1.5px solid ${safeFilterOn ? THEME.forest : THEME.cardBorder}`,
                    fontSize: 12,
                    fontWeight: 700,
                  }}
                >
                  🛡️ Safe for me
                </span>
                <span
                  style={{
                    padding: '6px 12px',
                    borderRadius: 999,
                    backgroundColor: levelFilterOn ? THEME.forest : THEME.card,
                    color: levelFilterOn ? '#FFF' : THEME.ink,
                    border: `1.5px solid ${levelFilterOn ? THEME.forest : THEME.cardBorder}`,
                    fontSize: 12,
                    fontWeight: 700,
                  }}
                >
                  Easy
                </span>
                <span
                  style={{
                    padding: '6px 12px',
                    borderRadius: 999,
                    backgroundColor: THEME.card,
                    color: THEME.muted,
                    border: `1px solid ${THEME.cardBorder}`,
                    fontSize: 12,
                    fontWeight: 600,
                  }}
                >
                  Medium
                </span>
                <span
                  style={{
                    padding: '6px 12px',
                    borderRadius: 999,
                    backgroundColor: THEME.card,
                    color: THEME.muted,
                    border: `1px solid ${THEME.cardBorder}`,
                    fontSize: 12,
                    fontWeight: 600,
                  }}
                >
                  Hard
                </span>
              </div>

              {/* Filtered list */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 4 }}>
                {filteredLib.map(ex => (
                  <div
                    key={ex.name}
                    style={{
                      padding: '14px 16px',
                      borderRadius: 18,
                      backgroundColor: THEME.card,
                      border: `1px solid ${THEME.cardBorder}`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 15, fontWeight: 700, color: THEME.ink }}>{ex.name}</div>
                      <div style={{ fontSize: 11, color: ex.safe ? THEME.muted : THEME.coral }}>
                        {ex.safe ? 'Matches your equipment' : '⚠ Loads knees (avoided)'}
                      </div>
                    </div>
                    <span
                      style={{
                        padding: '4px 10px',
                        borderRadius: 999,
                        backgroundColor: ex.bg,
                        color: ex.color,
                        fontSize: 11,
                        fontWeight: 800,
                      }}
                    >
                      {ex.level}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </PhoneFrame>

        {/* Right Copy */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 30 }}>
          <SceneHeader
            eyebrow="02 · AI Weekly Plan & Library"
            title={showLibrary ? 'Filter by difficulty & safety in one tap.' : 'A smart week built in seconds.'}
            subtitle={
              showLibrary
                ? 'Color-coded Easy, Medium, and Hard badges plus a one-tap "Safe for me" filter that hides joint-loading moves.'
                : 'Gemini AI balances your muscle groups, protects recovery days, and visualizes your weekly heatmap.'
            }
            delay={4}
          />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 560 }}>
            <FeaturePill
              icon="✨"
              label="Gemini AI + On-Device Rules"
              sublabel="Always keeps rest days & works offline too"
              delay={25}
            />
            <FeaturePill
              icon="🎯"
              label="Difficulty Badges & Safe Filter"
              sublabel="Build custom combos or add a quick 1-exercise session"
              delay={42}
            />
          </div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
