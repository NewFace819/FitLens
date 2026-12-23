import React from 'react';
import { Img, OffthreadVideo, Sequence, staticFile } from 'remotion';
import { THEME } from '../theme';

export interface MediaSlot {
  id: string;
  type: 'video' | 'image';
  src: string;
  from: number;
  duration: number;
  opacity: number;
  playbackRate?: number;
  translateY?: number;
  scale?: number;
}

/**
 * Dark-studio cinematic 3D smartphone displaying real slow-scrolling FitLens screen recordings
 * (via <OffthreadVideo>) and crisp real screenshots with soft FitLens green rim lighting.
 */
export const CinematicPhone: React.FC<{
  slots: MediaSlot[];
  x: number;
  y: number;
  scale: number;
  rotateY: number;
  rotateX: number;
  rotateZ?: number;
  opacity?: number;
  rimIntensity?: number;
}> = ({
  slots,
  x,
  y,
  scale,
  rotateY,
  rotateX,
  rotateZ = 0,
  opacity = 1,
  rimIntensity = 1,
}) => {
  if (opacity <= 0.005) return null;

  return (
    <div
      style={{
        position: 'absolute',
        left: '50%',
        top: '50%',
        transform: `translate(-50%, -50%) translate3d(${x}px, ${y}px, 0) scale(${scale})`,
        perspective: 1700,
        opacity,
        zIndex: 20,
      }}
    >
      {/* Subtle studio floor glow */}
      <div
        style={{
          position: 'absolute',
          left: '50%',
          bottom: -55,
          width: 440,
          height: 90,
          transform: 'translateX(-50%)',
          borderRadius: '50%',
          background: `radial-gradient(ellipse, rgba(143, 209, 79, ${0.22 * rimIntensity}) 0%, transparent 72%)`,
          filter: 'blur(18px)',
          pointerEvents: 'none',
        }}
      />

      <div
        style={{
          width: 396,
          height: 832,
          borderRadius: 56,
          padding: 12,
          background:
            'linear-gradient(145deg, #3A4D43 0%, #141C18 46%, #24332C 100%)',
          boxShadow: `0 50px 120px rgba(0, 0, 0, 0.72), 0 0 ${75 * rimIntensity}px rgba(143, 209, 79, ${0.18 * rimIntensity}), inset 0 1px 2px rgba(255,255,255,0.28)`,
          transform: `rotateY(${rotateY}deg) rotateX(${rotateX}deg) rotateZ(${rotateZ}deg)`,
          position: 'relative',
        }}
      >
        {/* Screen Viewport */}
        <div
          style={{
            width: '100%',
            height: '100%',
            borderRadius: 45,
            backgroundColor: THEME.paper,
            overflow: 'hidden',
            position: 'relative',
          }}
        >
          {slots.map(slot => {
            if (slot.opacity <= 0.005) return null;
            return (
              <div
                key={slot.id}
                style={{
                  position: 'absolute',
                  inset: 0,
                  opacity: slot.opacity,
                  transform: `translateY(${slot.translateY ?? 0}px) scale(${slot.scale ?? 1})`,
                  overflow: 'hidden',
                }}
              >
                {slot.type === 'video' ? (
                  <Sequence from={slot.from} durationInFrames={slot.duration} layout="none">
                    <OffthreadVideo
                      src={staticFile(slot.src)}
                      muted
                      playbackRate={slot.playbackRate ?? 0.85}
                      style={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'cover',
                        objectPosition: 'center top',
                      }}
                    />
                  </Sequence>
                ) : (
                  <Img
                    src={staticFile(slot.src)}
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                      objectPosition: 'center top',
                    }}
                  />
                )}
              </div>
            );
          })}

          {/* Crisp minimal status bar cover (replaces OS notifications cleanly) */}
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              height: 40,
              backgroundColor: 'rgba(247, 245, 240, 0.97)',
              padding: '0 26px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontFamily: THEME.fontBody,
              fontSize: 13,
              fontWeight: 700,
              color: THEME.ink,
              zIndex: 15,
            }}
          >
            <span>9:41</span>
            <div
              style={{
                width: 82,
                height: 22,
                borderRadius: 12,
                backgroundColor: '#111815',
              }}
            />
            <span style={{ fontSize: 11, letterSpacing: 1 }}>5G ▮▮▮</span>
          </div>

          {/* Soft glass diagonal reflection */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background:
                'linear-gradient(125deg, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0) 34%, rgba(255,255,255,0) 100%)',
              pointerEvents: 'none',
              zIndex: 16,
            }}
          />
        </div>
      </div>
    </div>
  );
};
