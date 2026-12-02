import React, { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import { Canvas, Fill, Shader, Skia } from '@shopify/react-native-skia';
import {
  cancelAnimation,
  Easing,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

const CYCLE_MS = 3500;
const GLOW_HEIGHT = 136;

const composerShader = Skia.RuntimeEffect?.Make(`
  uniform float width;
  uniform float height;
  uniform float seconds;
  uniform float keyboardAmount;
  uniform float motionEnabled;

  float glow(float2 point, float2 center, float2 spread) {
    float2 distance = (point - center) / spread;
    return exp(-dot(distance, distance));
  }

  float3 pulseColor(float t) {
    float3 coral = float3(0.96, 0.47, 0.33);
    float3 pink = float3(0.89, 0.37, 0.63);
    float3 violet = float3(0.63, 0.42, 0.87);
    float3 blue = float3(0.37, 0.49, 0.93);
    float3 color = mix(coral, pink, smoothstep(0.28, 0.51, t));
    color = mix(color, violet, smoothstep(0.47, 0.70, t));
    return mix(color, blue, smoothstep(0.64, 1.01, t));
  }

  half4 main(float2 point) {
    float2 p = float2(point.x / max(width, 1.0), height - point.y);
    float topTime = seconds - 0.10 - 0.06 * p.x;
    float bandTime = seconds + 0.10;
    float lift = 7.0 * smoothstep(0.12, 0.66, topTime);

    // The two peaks sit behind the shoulders of the input, with a dip in the middle.
    float shoulders = max(
      glow(p, float2(0.26, 63.0 + lift), float2(0.22, 26.0)),
      0.88 * glow(p, float2(0.71, 61.0 + lift), float2(0.21, 24.0))
    );
    float lowerBand = glow(p, float2(0.52, 8.0), float2(0.46, 12.0));
    float ambience = glow(p, float2(0.5, 14.0), float2(0.57, 43.0));
    float edge = smoothstep(0.0, 0.045, p.x) * (1.0 - smoothstep(0.955, 1.0, p.x));
    float3 base = float3(0.47, 0.57, 0.89);
    float baseAlpha = ambience * mix(0.046, 0.10, keyboardAmount);

    // A diagonal dot grid, with the texture receding before the blue light underneath.
    float2 grid = float2(point.x + point.y, point.y - point.x) * 0.70710678;
    float2 cell = fract(grid / 4.4) - 0.5;
    float dots = 1.0 - smoothstep(0.12, 0.26, length(cell));
    float upperPulse = smoothstep(0.0, 0.46, topTime);
    float lowerPulse = smoothstep(0.12, 0.57, bandTime);
    float upperGrain = 1.0 - smoothstep(0.91, 1.46, topTime);
    float lowerGrain = 1.0 - smoothstep(0.99, 1.68, bandTime);
    float upperTail = 1.0 - smoothstep(0.96, 2.30, topTime);
    float lowerTail = 1.0 - smoothstep(0.91, 2.53, bandTime);
    float active = keyboardAmount * motionEnabled;
    float upperAlpha = active * shoulders * upperPulse * (0.115 * upperTail + 0.30 * dots * upperGrain);
    float lowerAlpha = active * lowerBand * lowerPulse * (0.17 * lowerTail + 0.26 * dots * lowerGrain);

    float3 pigment = base * baseAlpha;
    pigment = mix(pigment, pulseColor(topTime), upperAlpha);
    pigment = mix(pigment, pulseColor(bandTime), lowerAlpha);
    float alpha = 1.0 - (1.0 - baseAlpha) * (1.0 - upperAlpha) * (1.0 - lowerAlpha);
    return half4(pigment * edge, alpha * edge);
  }
`);

export function ComposerGlow({ keyboardOpen }: { keyboardOpen: boolean }) {
  const size = useSharedValue({ width: 0, height: GLOW_HEIGHT });
  const reducedMotion = useReducedMotion();
  const seconds = useSharedValue(0);
  const keyboardAmount = useSharedValue(0);

  useEffect(() => {
    keyboardAmount.value = withTiming(keyboardOpen ? 1 : 0, { duration: 150 });
    if (!keyboardOpen || reducedMotion) return;

    seconds.value = 0;
    seconds.value = withRepeat(
      withTiming(CYCLE_MS / 1000, { duration: CYCLE_MS, easing: Easing.linear }),
      -1,
    );
    return () => cancelAnimation(seconds);
  }, [keyboardAmount, keyboardOpen, reducedMotion, seconds]);

  const uniforms = useDerivedValue(() => ({
    width: size.value.width,
    height: GLOW_HEIGHT,
    seconds: seconds.value,
    keyboardAmount: keyboardAmount.value,
    motionEnabled: reducedMotion ? 0 : 1,
  }));

  if (!composerShader) return null;
  return (
    <Canvas
      pointerEvents="none"
      accessible={false}
      style={styles.glow}
      onSize={size}
    >
      <Fill>
        <Shader source={composerShader} uniforms={uniforms} />
      </Fill>
    </Canvas>
  );
}

const styles = StyleSheet.create({
  glow: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: GLOW_HEIGHT,
  },
});
