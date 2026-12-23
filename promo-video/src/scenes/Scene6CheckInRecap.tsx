import React from 'react';
import { AbsoluteFill, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { AmbientBackground } from '../components/AmbientBackground';
import { Mascot } from '../components/Mascot';
import { FeaturePill, SceneHeader } from '../components/MotionPrimitives';
import { PhoneFrame } from '../components/PhoneFrame';
import { THEME } from '../theme';

export const Scene6CheckInRecap: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // 0-255: Post-workout Check-in (RPE 9 + Knee pain -> auto-adapts next week)
  // 255-495: Yearly Recap Flipbook + Branded Share Card
  const showRecap = frame >= 255;
  const kneeTapped = frame >= 95;
  const adaptedBanner = spring({ frame: frame - 130, fps, config: { damping: 14, stiffness: 100 } });
  const recapEnter = spring({ frame: frame - 255, fps, config: { damping: 15, stiffness: 95 } });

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
        {/* Left copy */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 30 }}>
          <SceneHeader
            eyebrow="05 · Adaptive Check-in & Yearly Recap"
            title={showRecap ? 'Celebrate your whole year in motion.' : 'Listen to your body. Your plan adapts.'}
            subtitle={
              showRecap
                ? 'Flip through your Yearly Recap with offline music, and share a crisp FitLens check-in card with one tap.'
                : 'Log effort (RPE) and any discomfort after a session. FitLens automatically eases next week’s load and protects sore joints.'
            }
            delay={4}
          />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 560 }}>
            <FeaturePill
              icon="🩺"
              label="Pain-Aware Next Week"
              sublabel="High RPE or joint pain trims load & updates areas to avoid"
              delay={25}
            />
            <FeaturePill
              icon="🎵"
              label="Yearly Recap & Share Cards"
              sublabel="Interactive flipbook with soundtrack + instant social sharing"
              delay={42}
            />
          </div>
        </div>

        {/* Right Phone */}
        <PhoneFrame activeTab={showRecap ? 'Insights' : 'History'} tiltY={-9} delay={6}>
          {!showRecap ? (
            <div
              style={{
                padding: '16px 18px',
                display: 'flex',
                flexDirection: 'column',
                gap: 14,
                fontFamily: THEME.fontBody,
              }}
            >
              <div>
                <div style={{ fontSize: 11, fontWeight: 800, color: THEME.forest, letterSpacing: 1.2 }}>
                  POST-WORKOUT CHECK-IN
                </div>
                <div style={{ fontFamily: THEME.fontDisplay, fontSize: 24, fontWeight: 800, color: THEME.forestDark }}>
                  How did that feel?
                </div>
              </div>

              {/* RPE meter */}
              <div
                style={{
                  padding: 14,
                  borderRadius: 20,
                  backgroundColor: THEME.card,
                  border: `1px solid ${THEME.cardBorder}`,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: 13, fontWeight: 700, color: THEME.ink }}>Effort (RPE)</span>
                  <span style={{ fontSize: 14, fontWeight: 900, color: THEME.amber }}>8.5 / 10 · Hard</span>
                </div>
                <div style={{ display: 'flex', gap: 5 }}>
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => (
                    <div
                      key={n}
                      style={{
                        flex: 1,
                        height: 28,
                        borderRadius: 8,
                        backgroundColor: n <= 9 ? (n >= 8 ? THEME.amber : THEME.forest) : THEME.surface,
                        color: n <= 9 ? '#FFF' : THEME.muted,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 11,
                        fontWeight: 800,
                      }}
                    >
                      {n}
                    </div>
                  ))}
                </div>
              </div>

              {/* Discomfort chips */}
              <div
                style={{
                  padding: 14,
                  borderRadius: 20,
                  backgroundColor: THEME.card,
                  border: `1px solid ${THEME.cardBorder}`,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                <div style={{ fontSize: 13, fontWeight: 700, color: THEME.ink }}>Any joint discomfort?</div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {['None', 'Knees', 'Back', 'Shoulders', 'Wrists'].map(area => {
                    const active = area === 'Knees' && kneeTapped;
                    return (
                      <span
                        key={area}
                        style={{
                          padding: '7px 13px',
                          borderRadius: 999,
                          backgroundColor: active ? THEME.coral : THEME.surface,
                          color: active ? '#FFF' : THEME.ink,
                          fontSize: 12,
                          fontWeight: 700,
                        }}
                      >
                        {active ? '⚠ Knees' : area}
                      </span>
                    );
                  })}
                </div>
              </div>

              {/* Auto-adapted next week card */}
              <div
                style={{
                  padding: 15,
                  borderRadius: 20,
                  backgroundColor: THEME.forestDark,
                  color: '#F7F9F5',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                  opacity: adaptedBanner,
                  transform: `translateY(${(1 - adaptedBanner) * 20}px)`,
                }}
              >
                <div style={{ fontSize: 11, fontWeight: 800, color: THEME.lime, letterSpacing: 1.2 }}>
                  ✦ NEXT WEEK AUTO-ADJUSTED
                </div>
                <div style={{ fontSize: 14, fontWeight: 700, lineHeight: 1.35 }}>
                  1 session fewer · Shorter workouts · Knee-loading exercises locked out.
                </div>
              </div>
            </div>
          ) : (
            <div
              style={{
                padding: '16px 18px',
                display: 'flex',
                flexDirection: 'column',
                gap: 14,
                fontFamily: THEME.fontBody,
                opacity: recapEnter,
                transform: `scale(${0.94 + 0.06 * recapEnter})`,
              }}
            >
              {/* Yearly Recap Flipbook Hero */}
              <div
                style={{
                  padding: '20px 18px',
                  borderRadius: 26,
                  background: `linear-gradient(145deg, ${THEME.forest} 0%, ${THEME.forestDeep} 100%)`,
                  color: '#FFFDF7',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 10,
                  textAlign: 'center',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', fontSize: 11, opacity: 0.85 }}>
                  <span>2026 YEARLY RECAP</span>
                  <span>🔊 Soundtrack On</span>
                </div>
                <Mascot size={90} mood="celebrate" />
                <div style={{ fontFamily: THEME.fontDisplay, fontSize: 28, fontWeight: 900, lineHeight: 1.1 }}>
                  118 Workouts Completed
                </div>
                <div style={{ fontSize: 13, color: 'rgba(255,253,247,0.8)' }}>
                  42.6 hours moved · 1.8M steps · 14-week streak
                </div>
              </div>

              {/* Share Card preview */}
              <div
                style={{
                  padding: 14,
                  borderRadius: 20,
                  backgroundColor: THEME.card,
                  border: `1px solid ${THEME.cardBorder}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <div>
                  <div style={{ fontSize: 14, fontWeight: 800, color: THEME.ink }}>Check-in Share Card</div>
                  <div style={{ fontSize: 11, color: THEME.muted }}>Branded 1080×1350 card ready for Facebook</div>
                </div>
                <div
                  style={{
                    padding: '8px 14px',
                    borderRadius: 14,
                    backgroundColor: THEME.forest,
                    color: '#FFF',
                    fontSize: 12,
                    fontWeight: 800,
                  }}
                >
                  Share ↗
                </div>
              </div>
            </div>
          )}
        </PhoneFrame>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
