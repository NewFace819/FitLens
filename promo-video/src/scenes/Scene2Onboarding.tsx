import React from 'react';
import { AbsoluteFill, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { AmbientBackground } from '../components/AmbientBackground';
import { Mascot } from '../components/Mascot';
import { FeaturePill, SceneHeader } from '../components/MotionPrimitives';
import { PhoneFrame } from '../components/PhoneFrame';
import { THEME } from '../theme';

export const Scene2Onboarding: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Animated step progression inside phone:
  // 0-120: Welcome + Name ("Alex")
  // 120-240: Health Connect + Reminders
  // 240-390: Profile & Areas to Avoid (Knees, Lower Back)
  const step = frame < 125 ? 0 : frame < 235 ? 1 : 2;
  const typedName = 'Alex'.slice(0, Math.max(0, Math.floor((frame - 35) / 10)));
  const kneesSelected = frame > 270;
  const backSelected = frame > 305;

  const cardPop = spring({
    frame: frame - (step === 0 ? 10 : step === 1 ? 125 : 235),
    fps,
    config: { damping: 16, stiffness: 120 },
  });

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
        {/* Left copy */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 34 }}>
          <SceneHeader
            eyebrow="01 · Gentle Onboarding"
            title="Built around your body, from day one."
            subtitle="Tell FitLens your goals, schedule, equipment, and any joints to protect — in under a minute."
            delay={4}
          />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 560 }}>
            <FeaturePill
              icon="🛡️"
              label="Joint-safe by default"
              sublabel="Mark knees, back, wrists, or shoulders to avoid"
              delay={28}
            />
            <FeaturePill
              icon="💚"
              label="Health Connect & gentle reminders"
              sublabel="Optional permissions, zero spam, full control"
              delay={44}
            />
          </div>
        </div>

        {/* Right 3D Phone */}
        <PhoneFrame activeTab="none" tiltY={-9} delay={6}>
          <div
            style={{
              padding: '22px 22px',
              display: 'flex',
              flexDirection: 'column',
              height: '100%',
              gap: 16,
              fontFamily: THEME.fontBody,
            }}
          >
            {/* Progress dots */}
            <div style={{ display: 'flex', gap: 6, justifyContent: 'center' }}>
              {[0, 1, 2].map(i => (
                <div
                  key={i}
                  style={{
                    width: i === step ? 34 : 10,
                    height: 8,
                    borderRadius: 4,
                    backgroundColor: i <= step ? THEME.forest : THEME.sageBorder,
                  }}
                />
              ))}
            </div>

            {step === 0 && (
              <div
                style={{
                  flex: 1,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 18,
                  opacity: cardPop,
                  transform: `translateY(${(1 - cardPop) * 20}px)`,
                }}
              >
                <Mascot size={115} mood="happy" />
                <div
                  style={{
                    fontFamily: THEME.fontDisplay,
                    fontSize: 28,
                    fontWeight: 800,
                    color: THEME.forestDark,
                    textAlign: 'center',
                  }}
                >
                  What should we call you?
                </div>
                <div
                  style={{
                    width: '100%',
                    padding: '16px 18px',
                    borderRadius: 18,
                    backgroundColor: THEME.card,
                    border: `2px solid ${THEME.forest}`,
                    fontSize: 22,
                    fontWeight: 700,
                    color: THEME.ink,
                  }}
                >
                  {typedName}
                  <span style={{ opacity: frame % 20 < 10 ? 1 : 0, color: THEME.forest }}>|</span>
                </div>
                <div
                  style={{
                    width: '100%',
                    padding: '15px 0',
                    borderRadius: 18,
                    backgroundColor: THEME.forest,
                    color: '#FFF',
                    textAlign: 'center',
                    fontSize: 16,
                    fontWeight: 700,
                  }}
                >
                  Continue →
                </div>
              </div>
            )}

            {step === 1 && (
              <div
                style={{
                  flex: 1,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  gap: 16,
                  opacity: cardPop,
                  transform: `translateY(${(1 - cardPop) * 20}px)`,
                }}
              >
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 800,
                    letterSpacing: 1.4,
                    color: THEME.forest,
                  }}
                >
                  CONNECT YOUR RHYTHM
                </div>
                <div
                  style={{
                    fontFamily: THEME.fontDisplay,
                    fontSize: 28,
                    fontWeight: 800,
                    color: THEME.forestDark,
                    lineHeight: 1.15,
                  }}
                >
                  Steps & gentle training nudges
                </div>
                {[
                  {
                    icon: '👟',
                    title: 'Health Connect',
                    desc: 'Sync daily & past-day steps automatically',
                    on: frame > 155,
                  },
                  {
                    icon: '🔔',
                    title: 'Smart Reminders',
                    desc: 'Only on days you actually plan to train',
                    on: frame > 185,
                  },
                ].map((row, idx) => (
                  <div
                    key={idx}
                    style={{
                      padding: 16,
                      borderRadius: 20,
                      backgroundColor: THEME.card,
                      border: `1.5px solid ${row.on ? THEME.forest : THEME.cardBorder}`,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 12,
                    }}
                  >
                    <span style={{ fontSize: 24 }}>{row.icon}</span>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 15, fontWeight: 700, color: THEME.ink }}>
                        {row.title}
                      </div>
                      <div style={{ fontSize: 12, color: THEME.muted }}>{row.desc}</div>
                    </div>
                    <div
                      style={{
                        padding: '5px 11px',
                        borderRadius: 999,
                        backgroundColor: row.on ? THEME.sageLight : THEME.surface,
                        color: row.on ? THEME.forest : THEME.muted,
                        fontSize: 11,
                        fontWeight: 800,
                      }}
                    >
                      {row.on ? 'Enabled ✓' : 'Off'}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {step === 2 && (
              <div
                style={{
                  flex: 1,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  gap: 14,
                  opacity: cardPop,
                  transform: `translateY(${(1 - cardPop) * 20}px)`,
                }}
              >
                <div
                  style={{
                    fontFamily: THEME.fontDisplay,
                    fontSize: 25,
                    fontWeight: 800,
                    color: THEME.forestDark,
                  }}
                >
                  Any areas to protect?
                </div>
                <div style={{ fontSize: 13, color: THEME.muted, lineHeight: 1.4 }}>
                  FitLens flags & filters exercises that load these joints.
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {[
                    { name: 'Knees', active: kneesSelected },
                    { name: 'Lower Back', active: backSelected },
                    { name: 'Shoulders', active: false },
                    { name: 'Wrists', active: false },
                    { name: 'Ankles', active: false },
                    { name: 'Hips', active: false },
                  ].map(area => (
                    <div
                      key={area.name}
                      style={{
                        padding: '10px 16px',
                        borderRadius: 16,
                        backgroundColor: area.active ? THEME.forest : THEME.card,
                        color: area.active ? '#FFF' : THEME.ink,
                        border: `1.5px solid ${area.active ? THEME.forest : THEME.cardBorder}`,
                        fontSize: 14,
                        fontWeight: 700,
                      }}
                    >
                      {area.active ? `✓ ${area.name}` : area.name}
                    </div>
                  ))}
                </div>
                <div
                  style={{
                    marginTop: 10,
                    padding: 14,
                    borderRadius: 16,
                    backgroundColor: THEME.sageLight,
                    fontSize: 12,
                    fontWeight: 600,
                    color: THEME.forestDark,
                  }}
                >
                  ✦ Profile saved · Ready to build your week
                </div>
              </div>
            )}
          </div>
        </PhoneFrame>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
