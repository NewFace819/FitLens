import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  BlurMask,
  Canvas,
  Group,
  Path,
  Shader,
  Skia,
} from '@shopify/react-native-skia';
import {
  cancelAnimation,
  Easing,
  ReduceMotion,
  useDerivedValue,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { squirclePath } from './WorkoutCards';

const overscan = 4;
const inset = 1.15;
const corner = 25;
const animationEnd = 1.18;
const sweepDuration = 900;
const fadeDuration = 150;
const sweepEasing = Easing.bezier(0.28, 0.12, 0.27, 0.94);

const borderShader = Skia.RuntimeEffect?.Make(`
  uniform float width;
  uniform float height;
  uniform float radius;
  uniform float elapsed;
  uniform float head;
  uniform float reduced;

  // Express the position along the rim as an arc length, starting at the camera end.
  float rimPosition(float2 p) {
    const float pi = 3.14159265;
    float w = width;
    float h = height;
    float r = radius;
    float horizontal = w - 2.0 * r;
    float vertical = h - 2.0 * r;
    float quarter = 0.5 * pi * r;
    float rightBottom = vertical * 0.5;
    float bottom = rightBottom + quarter;
    float bottomLeft = bottom + horizontal;
    float left = bottomLeft + quarter;
    float topLeft = left + vertical;
    float top = topLeft + quarter;
    float topRight = top + horizontal;
    float right = topRight + quarter;
    float perimeter = right + rightBottom;
    float distance;

    if (p.x >= r && p.x <= w - r) {
      distance = p.y >= h * 0.5 ? bottom + w - r - p.x : top + p.x - r;
    } else if (p.y >= r && p.y <= h - r) {
      distance = p.x < r ? left + h - r - p.y : p.y - h * 0.5;
    } else {
      float2 center = clamp(p, float2(r), float2(w - r, h - r));
      float2 d = p - center;
      float angle = atan(d.y, d.x);
      if (p.x < r) {
        distance = p.y > h * 0.5
          ? bottomLeft + (angle - pi * 0.5) * r
          : topLeft + (angle + pi) * r;
      } else {
        distance = p.y > h * 0.5
          ? rightBottom + angle * r
          : topRight + (angle + pi * 0.5) * r;
      }
    }
    return fract(distance / perimeter + 1.0);
  }

  half4 main(float2 p) {
    float arc = rimPosition(p);
    float tail = fract(head - arc + 1.0);
    float wake = smoothstep(0.0, 0.014, tail)
      * (1.0 - smoothstep(0.025, 0.22, tail));
    float core = 1.0 - smoothstep(0.0, 0.038, abs(tail - 0.022));
    // Interpolate hue to keep the blue-to-coral transition saturated.
    float hue = mix(0.618, 1.030, smoothstep(0.018, 0.14, tail));
    float3 channels = clamp(
      abs(fract(hue + float3(0.0, 0.666667, 0.333333)) * 6.0 - 3.0) - 1.0,
      0.0, 1.0
    );
    float3 tint = mix(float3(1.0), channels, 0.81);
    tint = mix(tint, float3(0.78, 0.86, 1.0), core * 0.12);

    float envelope = smoothstep(0.0, 0.10, elapsed)
      * (1.0 - smoothstep(mix(0.74, 0.92, reduced), 1.18, elapsed));
    float alpha = envelope * wake * 0.93;
    if (reduced > 0.5) {
      tint = float3(0.48, 0.54, 0.78);
      alpha = envelope * 0.34;
    }
    return half4(tint * alpha, alpha);
  }
`);

export function WorkoutCheckInBorder({
  reduced,
  onStart,
}: {
  reduced: boolean;
  onStart: () => void;
}) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [finished, setFinished] = useState(false);
  const clock = useSharedValue(0);
  const head = useSharedValue(0);
  const width = size.width - overscan * 2 - inset * 2;
  const height = size.height - overscan * 2 - inset * 2;
  const radius = Math.min(corner - inset, width / 2, height / 2);
  const ready = Boolean(borderShader && radius > 0);

  useEffect(() => {
    if (!ready) return;

    const wait = setTimeout(() => {
      onStart();
      if (!reduced) {
        head.value = withTiming(1, {
          duration: sweepDuration,
          easing: sweepEasing,
          reduceMotion: ReduceMotion.Never,
        });
      }
      clock.value = withTiming(
        animationEnd,
        {
          duration: reduced ? 560 : sweepDuration + fadeDuration,
          easing: Easing.linear,
          reduceMotion: ReduceMotion.Never,
        },
        done => {
          if (done) scheduleOnRN(setFinished, true);
        },
      );
    }, 280);
    return () => {
      clearTimeout(wait);
      cancelAnimation(clock);
      cancelAnimation(head);
    };
  }, [clock, head, onStart, ready, reduced]);

  const uniforms = useDerivedValue(() => ({
    width,
    height,
    radius,
    elapsed: clock.value,
    head: head.value,
    reduced: reduced ? 1 : 0,
  }));

  if (!borderShader || finished) return null;
  const path = ready ? squirclePath(width, height, radius, 'target') : '';
  return (
    <View
      pointerEvents="none"
      accessible={false}
      style={styles.border}
      onLayout={({ nativeEvent: { layout } }) => {
        setSize(previous =>
          previous.width === layout.width && previous.height === layout.height
            ? previous
            : { width: layout.width, height: layout.height },
        );
      }}
    >
      {ready && (
        <Canvas pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Group
            transform={[
              { translateX: overscan + inset },
              { translateY: overscan + inset },
            ]}
          >
            {!reduced && (
              <Group opacity={0.38}>
                <Path path={path} style="stroke" strokeWidth={5.5}>
                  <Shader source={borderShader} uniforms={uniforms} />
                  <BlurMask blur={2.15} style="normal" />
                </Path>
              </Group>
            )}
            <Path path={path} style="stroke" strokeWidth={1.55}>
              <Shader source={borderShader} uniforms={uniforms} />
            </Path>
          </Group>
        </Canvas>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  border: {
    position: 'absolute',
    top: -overscan,
    right: -overscan,
    bottom: -overscan,
    left: -overscan,
  },
});
