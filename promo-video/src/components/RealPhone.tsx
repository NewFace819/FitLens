import React from 'react';
import { Img, interpolate, staticFile } from 'remotion';
import { THEME } from '../theme';

export interface ScreenLayer {
  src: string;
  opacity: number;
  translateY?: number;
  scale?: number;
}

/**
 * Sleek 3D Phone Frame displaying 100% REAL FitLens screenshots.
 * Crops out the Android system notification bar cleanly and renders a crisp uniform status bar.
 */
export const RealPhone: React.FC<{
  layers: ScreenLayer[];
  x: number;
  y: number;
  scale: number;
  rotateY: number;
  rotateX: number;
  rotateZ?: number;
  opacity?: number;
  darkBezelGlow?: boolean;
}> = ({
  layers,
  x,
  y,
  scale,
  rotateY,
  rotateX,
  rotateZ = 0,
  opacity = 1,
  darkBezelGlow = false,
}) => {
  if (opacity <= 0.005) return null;

  return (
    <div
      style={{
        position: 'absolute',
        left: '50%',
        top: '50%',
        transform: `translate(-50%, -50%) translate3d(${x}px, ${y}px, 0) scale(${scale})`,
        perspective: 1600,
        opacity,
        zIndex: 20,
      }}
    >
      <div
        style={{
          width: 392,
          height: 824,
          borderRadius: 56,
          padding: 12,
          background: 'linear-gradient(145deg, #2E3D36 0%, #151F1A 48%, #28362F 100%)',
          boxShadow: darkBezelGlow
            ? '0 45px 110px rgba(0, 0, 0, 0.55), 0 0 80px rgba(143, 209, 79, 0.16), inset 0 1px 2px rgba(255,255,255,0.24)'
            : '0 42px 95px rgba(22, 38, 30, 0.28), 0 12px 28px rgba(22, 38, 30, 0.14), inset 0 1px 2px rgba(255,255,255,0.24)',
          transform: `rotateY(${rotateY}deg) rotateX(${rotateX}deg) rotateZ(${rotateZ}deg)`,
          position: 'relative',
        }}
      >
        {/* Inner screen viewport */}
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
          {/* Real FitLens screenshot layers with silky crossfade & subtle slide */}
          {layers.map(layer => {
            if (layer.opacity <= 0.005) return null;
            return (
              <div
                key={layer.src}
                style={{
                  position: 'absolute',
                  inset: 0,
                  opacity: layer.opacity,
                  transform: `translateY(${layer.translateY ?? 0}px) scale(${layer.scale ?? 1})`,
                  overflow: 'hidden',
                }}
              >
                <Img
                  src={staticFile(layer.src)}
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    objectPosition: 'center top',
                  }}
                />
              </div>
            );
          })}

          {/* Clean top status bar cover (hides OS notification icons cleanly while matching FitLens paper bg) */}
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              height: 40,
              backgroundColor: 'rgba(247, 245, 240, 0.96)',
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
                backgroundColor: '#121915',
              }}
            />
            <span style={{ fontSize: 11, letterSpacing: 1 }}>5G ▮▮▮</span>
          </div>

          {/* Subtle screen glass sheen */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background:
                'linear-gradient(125deg, rgba(255,255,255,0.14) 0%, rgba(255,255,255,0) 36%, rgba(255,255,255,0) 100%)',
              pointerEvents: 'none',
              zIndex: 16,
            }}
          />
        </div>
      </div>
    </div>
  );
};

/** Helper to compute smooth overlapping cross-fade opacity for a screenshot window */
export function screenWeight(frame: number, start: number, end: number, fade = 22): number {
  if (frame < start - fade || frame > end + fade) return 0;
  const fadeIn = interpolate(frame, [start - fade, start + fade * 0.5], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const fadeOut = interpolate(frame, [end - fade * 0.5, end + fade], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  return Math.min(fadeIn, fadeOut);
}
