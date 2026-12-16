import React from 'react';
import { spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { THEME } from '../theme';

type Tab = 'Home' | 'Plan' | 'History' | 'Insights' | 'none';

export const PhoneFrame: React.FC<{
  children: React.ReactNode;
  activeTab?: Tab;
  tiltY?: number;
  tiltX?: number;
  scale?: number;
  delay?: number;
  darkScreen?: boolean;
}> = ({
  children,
  activeTab = 'Home',
  tiltY = -8,
  tiltX = 2,
  scale = 1,
  delay = 0,
  darkScreen = false,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enter = spring({
    frame: frame - delay,
    fps,
    config: { damping: 16, stiffness: 90, mass: 0.9 },
  });

  const floatY = Math.sin((frame - delay) * 0.05) * 6;
  const dynamicTiltY = tiltY + Math.sin((frame - delay) * 0.035) * 2.5;

  const tabs: { key: Tab; label: string; glyph: string }[] = [
    { key: 'Home', label: 'Home', glyph: '⌂' },
    { key: 'Plan', label: 'Plan', glyph: '◫' },
    { key: 'History', label: 'History', glyph: '◷' },
    { key: 'Insights', label: 'Insights', glyph: '✦' },
  ];

  return (
    <div
      style={{
        perspective: 1400,
        transform: `translateY(${(1 - enter) * 60 + floatY}px) scale(${scale * (0.92 + 0.08 * enter)})`,
        opacity: enter,
      }}
    >
      <div
        style={{
          width: 400,
          height: 820,
          borderRadius: 54,
          padding: 13,
          background: 'linear-gradient(145deg, #2C3A33 0%, #17211C 50%, #26342D 100%)',
          boxShadow:
            '0 40px 90px rgba(18, 32, 24, 0.30), 0 12px 28px rgba(18, 32, 24, 0.18), inset 0 1px 2px rgba(255,255,255,0.22)',
          transform: `rotateY(${dynamicTiltY}deg) rotateX(${tiltX}deg)`,
          position: 'relative',
        }}
      >
        {/* Screen */}
        <div
          style={{
            width: '100%',
            height: '100%',
            borderRadius: 42,
            backgroundColor: darkScreen ? '#101814' : THEME.paper,
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            position: 'relative',
          }}
        >
          {/* Status bar */}
          <div
            style={{
              height: 44,
              padding: '0 26px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontFamily: THEME.fontBody,
              fontSize: 13,
              fontWeight: 700,
              color: darkScreen ? '#EAF2EC' : THEME.ink,
              zIndex: 10,
            }}
          >
            <span>9:41</span>
            {/* Camera punch-hole */}
            <div
              style={{
                width: 84,
                height: 22,
                borderRadius: 12,
                backgroundColor: '#111915',
              }}
            />
            <span style={{ fontSize: 11, letterSpacing: 1 }}>5G ▮▮▮</span>
          </div>

          {/* Screen content */}
          <div style={{ flex: 1, position: 'relative', overflow: 'hidden' }}>
            {children}
          </div>

          {/* Bottom Dock */}
          {activeTab !== 'none' && (
            <div
              style={{
                margin: '0 14px 14px',
                padding: '6px 6px',
                borderRadius: 26,
                backgroundColor: '#EFF2E9',
                border: '1px solid rgba(255,255,255,0.85)',
                boxShadow: '0 6px 18px rgba(36,59,48,0.08)',
                display: 'flex',
                gap: 4,
              }}
            >
              {tabs.map(t => {
                const selected = t.key === activeTab;
                return (
                  <div
                    key={t.key}
                    style={{
                      flex: 1,
                      padding: '8px 0',
                      borderRadius: 20,
                      backgroundColor: selected ? '#DFE8D5' : 'transparent',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: 2,
                      fontFamily: THEME.fontBody,
                    }}
                  >
                    <span
                      style={{
                        fontSize: 14,
                        color: selected ? THEME.forest : THEME.muted,
                      }}
                    >
                      {t.glyph}
                    </span>
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: selected ? 700 : 500,
                        color: selected ? THEME.forestDark : THEME.muted,
                      }}
                    >
                      {t.label}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
