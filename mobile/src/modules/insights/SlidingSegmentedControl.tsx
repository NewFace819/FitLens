import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { Canvas, Fill, Shader, Skia } from '@shopify/react-native-skia';
import Animated, {
  Easing,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { insightsRounded } from './insights-fonts';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
}

const TRACK_HEIGHT = 31;
const TRACK_PADDING = 2;
const CONTROL_HEIGHT = 44;
const THUMB_HEIGHT = TRACK_HEIGHT - TRACK_PADDING * 2;
const TRACK_COLOR = '#F0F0F3';
const TRACK_BORDER = '#C8C8D0';
const LINE_WIDTH = StyleSheet.hairlineWidth;
const RIM_OVERFLOW = 14;
const SLIDE_EASE = Easing.bezier(0.22, 0.18, 0.33, 1);
const SOFTEN = Easing.inOut(Easing.ease);

const rimShader = Skia.RuntimeEffect?.Make(`
  uniform float2 trackCenter;
  uniform float2 trackHalfSize;
  uniform float2 pillCenter;
  uniform float2 pillHalfSize;
  uniform float glassOpacity;
  uniform float lineWidth;
  uniform float3 trackColor;
  uniform float3 trackBorder;

  float capsule(float2 p, float2 halfSize) {
    float radius = min(halfSize.x, halfSize.y);
    float x = p.x - clamp(p.x, radius - halfSize.x, halfSize.x - radius);
    return length(float2(x, p.y)) - radius;
  }

  half4 main(float2 point) {
    float2 local = point - pillCenter;
    float depth = -capsule(local, pillHalfSize);
    // Keep the interior transparent so it shows the actual view beneath it.
    float alpha = glassOpacity * smoothstep(-0.5, 0.5, depth)
      * (1.0 - smoothstep(3.0, 6.0, depth));
    if (alpha <= 0.0) return half4(0.0);

    float straight = max(0.0, pillHalfSize.x - pillHalfSize.y);
    float2 outward = float2(local.x - clamp(local.x, -straight, straight), local.y);
    float2 normal = outward / max(length(outward), 0.001);
    float bend = sin(clamp(depth / 6.0, 0.0, 1.0) * 3.14159);
    float2 samplePoint = point - normal * (4.8 * bend);
    float trackDistance = capsule(samplePoint - trackCenter, trackHalfSize);
    float3 track = mix(trackColor, trackBorder,
      smoothstep(-lineWidth - 0.35, -lineWidth + 0.35, trackDistance));
    float3 color = mix(track, float3(1.0), smoothstep(-0.35, 0.35, trackDistance));
    // Keep the curved ends visible over the flat track, with a light outer rim
    // and a soft inner bevel. Both fade before reaching the clear center.
    float bevel = smoothstep(0.6, 2.1, depth) * (1.0 - smoothstep(2.8, 5.4, depth));
    color *= 1.0 - bevel * (0.048 + normal.y * 0.018);
    float highlight = (1.0 - smoothstep(0.5, 2.1, depth)) * (0.45 - normal.y * 0.18);
    color = mix(color, float3(1.0), highlight);
    return half4(color * alpha, alpha);
  }
`);
const rimShaderAvailable = Boolean(rimShader);

function animatePillEdge(segmentWidth: number, isLeading: boolean, sign: number) {
  const stretch = Math.min(segmentWidth * (isLeading ? 0.14 : 0.10), isLeading ? 16 : 12);
  const stretchDuration = isLeading ? 105 : 145;
  return withSequence(
    withTiming(sign * stretch, { duration: stretchDuration, easing: SLIDE_EASE }),
    withTiming(sign * segmentWidth * 0.056, { duration: 267 - stretchDuration, easing: SOFTEN }),
    withTiming(-sign * segmentWidth * 0.045, { duration: 166, easing: SOFTEN }),
    withTiming(0, { duration: 345, easing: SOFTEN }),
  );
}

export function SlidingSegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (next: T) => void;
}) {
  const [trackWidth, setTrackWidth] = useState(0);
  const selectedIndex = Math.max(
    0,
    options.findIndex((opt) => opt.value === value),
  );
  const segWidth =
    trackWidth > TRACK_PADDING * 2 && options.length > 0
      ? (trackWidth - TRACK_PADDING * 2) / options.length
      : 0;

  const previous = useRef({ width: 0, index: selectedIndex });
  const position = useSharedValue(0);
  const leftOffset = useSharedValue(0);
  const rightOffset = useSharedValue(0);
  const lift = useSharedValue(0);
  const glass = useSharedValue(0);

  useEffect(() => {
    if (segWidth <= 0) return;
    const destination = selectedIndex * segWidth;
    const last = previous.current;
    previous.current = { width: segWidth, index: selectedIndex };
    if (last.width !== segWidth) {
      position.value = destination;
      leftOffset.value = 0;
      rightOffset.value = 0;
      lift.value = 0;
      glass.value = 0;
      return;
    }
    if (last.index === selectedIndex) return;

    const movingRight = selectedIndex > last.index;
    const extraSegments = Math.abs(selectedIndex - last.index) - 1;
    position.value = withTiming(destination, {
      duration: 345 + Math.min(extraSegments, 2) * 55,
      easing: SLIDE_EASE,
    });
    // Match the measured wide-to-narrow profile after the glass reaches the target.
    leftOffset.value = animatePillEdge(segWidth, !movingRight, -1);
    rightOffset.value = animatePillEdge(segWidth, movingRight, 1);
    lift.value = withSequence(
      withTiming(1, { duration: 115, easing: SLIDE_EASE }),
      withTiming(0.22, { duration: 152, easing: SOFTEN }),
      withTiming(-0.24, { duration: 138, easing: SOFTEN }),
      withTiming(0, { duration: 305, easing: SOFTEN }),
    );
    glass.value = withSequence(
      withTiming(1, { duration: 60, easing: SLIDE_EASE }),
      withDelay(120, withTiming(0, { duration: 100, easing: SOFTEN })),
    );
  }, [selectedIndex, segWidth, position, leftOffset, rightOffset, lift, glass]);

  const bounds = useDerivedValue(() => ({
    left: TRACK_PADDING + position.value + leftOffset.value,
    width: Math.max(1, segWidth + rightOffset.value - leftOffset.value),
    height: THUMB_HEIGHT + 9 * lift.value,
  }));
  const solidStyle = useAnimatedStyle(() => {
    const { left, width, height } = bounds.value;
    return {
      left,
      width,
      height,
      marginTop: -height / 2,
      borderRadius: Math.min(width, height) / 2,
      opacity: rimShaderAvailable ? 1 - glass.value : 1,
    };
  });
  const uniforms = useDerivedValue(() => {
    const { left, width, height } = bounds.value;
    return {
      trackCenter: [RIM_OVERFLOW + trackWidth / 2, CONTROL_HEIGHT / 2],
      trackHalfSize: [trackWidth / 2, TRACK_HEIGHT / 2],
      pillCenter: [RIM_OVERFLOW + left + width / 2, CONTROL_HEIGHT / 2],
      pillHalfSize: [width / 2, height / 2],
      glassOpacity: glass.value,
      lineWidth: LINE_WIDTH,
      trackColor: [240 / 255, 240 / 255, 243 / 255],
      trackBorder: [200 / 255, 200 / 255, 208 / 255],
    };
  });

  const handleLayout = (e: LayoutChangeEvent) => {
    setTrackWidth(e.nativeEvent.layout.width);
  };

  return (
    <View
      style={styles.track}
      onLayout={handleLayout}
      accessibilityRole="tablist"
    >
      <View pointerEvents="none" style={styles.trackSurface} />
      {segWidth > 0 && rimShader ? (
        <Canvas pointerEvents="none" style={styles.rimCanvas}>
          <Fill>
            <Shader source={rimShader} uniforms={uniforms} />
          </Fill>
        </Canvas>
      ) : null}
      {segWidth > 0 ? (
        <Animated.View pointerEvents="none" style={[styles.thumb, solidStyle]} />
      ) : null}

      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={opt.label}
            onPress={() => {
              if (!active) onChange(opt.value);
            }}
            style={styles.option}
          >
            <Text style={[styles.label, active && styles.labelActive]}>
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  rimCanvas: {
    ...StyleSheet.absoluteFill,
    left: -RIM_OVERFLOW,
    right: -RIM_OVERFLOW,
  },
  track: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: TRACK_PADDING,
    position: 'relative',
    height: CONTROL_HEIGHT,
  },
  trackSurface: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: (CONTROL_HEIGHT - TRACK_HEIGHT) / 2,
    height: TRACK_HEIGHT,
    backgroundColor: TRACK_COLOR,
    borderWidth: LINE_WIDTH,
    borderColor: TRACK_BORDER,
    borderRadius: TRACK_HEIGHT / 2,
  },
  thumb: {
    position: 'absolute',
    top: '50%',
    backgroundColor: '#FFFFFF',
    borderWidth: LINE_WIDTH,
    borderColor: '#DDDDE3',
  },
  option: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  label: {
    ...insightsRounded('semibold'),
    fontSize: 14,
    color: '#5B685B',
    includeFontPadding: false,
  },
  labelActive: {
    ...insightsRounded('bold'),
    color: '#1C231E',
  },
});
