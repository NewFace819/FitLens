import React, { useCallback, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { AnatomyFigureSvg } from './AnatomyFigureSvg';
import { ANATOMY_MODELS, type BodyGender, type BodySide } from './anatomy-paths';
import { insightsText } from './insights-fonts';
import {
  FOCUS_CORAL_PALETTE,
  type BodyZone,
  type MuscleGroupId,
  type MuscleSummary,
} from './training-focus-model';
import { RECAP_EASE_OUT } from './useCountUp';

const DOUBLE_TAP_WINDOW_MS = 280;
const MAX_ZOOM = 2.6;
const DOUBLE_TAP_ZOOM = 1.7;
const SMOOTH_SETTLE = { duration: 220, easing: RECAP_EASE_OUT };
const HAS_GESTURE_PINCH = typeof Gesture.Pinch === 'function';
const SIDES = ['front', 'back'] as const;

function clampPan(offset: number, extent: number, scale: number) {
  'worklet';
  const limit = extent * (scale - 1) / 2;
  return Math.max(-limit, Math.min(limit, offset));
}

export function BodyHeatmapCard({
  gender,
  muscles,
  selectedMuscle,
  activeZone,
  onSelectMuscle,
  onClearSelection,
}: {
  gender: BodyGender;
  muscles: Record<MuscleGroupId, MuscleSummary>;
  selectedMuscle: MuscleGroupId | null;
  activeZone: BodyZone | null;
  onSelectMuscle: (id: MuscleGroupId) => void;
  onClearSelection: () => void;
}) {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const { front, back } = ANATOMY_MODELS[gender];
  const widestFigureRatio = Math.max(
    front.bounds.width / front.bounds.height,
    back.bounds.width / back.bounds.height,
  );
  const figureHeight = Math.min(windowWidth / (2 * widestFigureRatio), windowHeight * 0.72);
  const [isZoomed, setIsZoomed] = useState(false);
  const lastTap = useRef<{ side: BodySide; target: MuscleGroupId | 'silhouette'; at: number } | null>(null);
  const viewportSize = useSharedValue({ width: 0, height: 0 });
  const scale = useSharedValue(1);
  const panX = useSharedValue(0);
  const panY = useSharedValue(0);
  const pinching = useSharedValue(false);
  const pinchStart = useSharedValue({ scale: 1, x: 0, y: 0 });
  const panStart = useSharedValue({ x: 0, y: 0, interrupted: false });

  const resetView = useCallback(() => {
    lastTap.current = null;
    scale.value = withTiming(1, SMOOTH_SETTLE);
    panX.value = withTiming(0, SMOOTH_SETTLE);
    panY.value = withTiming(0, SMOOTH_SETTLE);
    setIsZoomed(false);
  }, [panX, panY, scale]);

  const handleTap = (side: BodySide, target: MuscleGroupId | 'silhouette') => {
    const now = Date.now();
    const previous = lastTap.current;
    if (previous?.side === side && previous.target === target && now - previous.at < DOUBLE_TAP_WINDOW_MS) {
      lastTap.current = null;
      if (isZoomed) {
        resetView();
      } else {
        const { width } = viewportSize.value;
        const sideOffset = (side === 'front' ? -1 : 1) * width / 4;
        scale.value = withTiming(DOUBLE_TAP_ZOOM, SMOOTH_SETTLE);
        panX.value = withTiming(clampPan(-sideOffset * DOUBLE_TAP_ZOOM, width, DOUBLE_TAP_ZOOM), SMOOTH_SETTLE);
        panY.value = withTiming(0, SMOOTH_SETTLE);
        setIsZoomed(true);
      }
      return;
    }

    lastTap.current = { side, target, at: now };
    if (target === 'silhouette') {
      if (selectedMuscle !== null) onClearSelection();
    } else {
      onSelectMuscle(target);
    }
  };

  const transform = useAnimatedStyle(() => ({
    transform: [{ translateX: panX.value }, { translateY: panY.value }, { scale: scale.value }],
  }));

  const stage = (
    <View
      collapsable={false}
      style={styles.viewport}
      onLayout={({ nativeEvent: { layout: { width, height } } }) => {
        viewportSize.value = { width, height };
      }}
    >
      <Animated.View style={[styles.dualStage, transform]}>
        {SIDES.map((side) => (
          <View key={side} style={styles.figureCol}>
            <AnatomyFigureSvg
              gender={gender}
              side={side}
              muscles={muscles}
              selectedMuscle={selectedMuscle}
              activeZone={activeZone}
              width="100%"
              height={figureHeight}
              onSelectMuscle={(id, hitSide) => handleTap(hitSide, id)}
              onPressSilhouette={(hitSide) => handleTap(hitSide, 'silhouette')}
            />
            <Text style={styles.sideCaption}>{side === 'front' ? 'Front' : 'Back'}</Text>
          </View>
        ))}
      </Animated.View>
    </View>
  );

  const pinch = HAS_GESTURE_PINCH ? Gesture.Pinch()
    .onStart(({ focalX, focalY }) => {
      cancelAnimation(scale);
      cancelAnimation(panX);
      cancelAnimation(panY);
      pinching.value = true;
      panStart.value = { ...panStart.value, interrupted: true };
      const { width, height } = viewportSize.value;
      pinchStart.value = {
        scale: scale.value,
        x: (focalX - width / 2 - panX.value) / scale.value,
        y: (focalY - height / 2 - panY.value) / scale.value,
      };
    })
    .onUpdate(({ scale: factor, focalX, focalY, numberOfPointers }) => {
      // Android moves the focus to the remaining finger when the other lifts.
      // Keep the last two-finger transform instead of following that new focus.
      if (numberOfPointers !== 2) return;
      const { width, height } = viewportSize.value;
      const start = pinchStart.value;
      const nextScale = Math.max(1, Math.min(MAX_ZOOM, start.scale * factor));
      panX.value = clampPan(focalX - width / 2 - start.x * nextScale, width, nextScale);
      panY.value = clampPan(focalY - height / 2 - start.y * nextScale, height, nextScale);
      scale.value = nextScale;
    })
    .onFinalize(() => {
      if (!pinching.value) return;
      pinching.value = false;
      runOnJS(setIsZoomed)(scale.value > 1);
    }) : null;

  const pan = pinch && isZoomed ? Gesture.Pan()
    .maxPointers(1)
    .minDistance(5)
    .onStart(() => {
      cancelAnimation(panX);
      cancelAnimation(panY);
      panStart.value = { x: panX.value, y: panY.value, interrupted: pinching.value };
    })
    .onUpdate(({ translationX, translationY, numberOfPointers }) => {
      if (pinching.value || panStart.value.interrupted || numberOfPointers !== 1) return;
      const { width, height } = viewportSize.value;
      panX.value = clampPan(panStart.value.x + translationX, width, scale.value);
      panY.value = clampPan(panStart.value.y + translationY, height, scale.value);
    }) : null;

  return (
    <View style={styles.section}>
      <Text style={styles.categoryLabel}>BODY HEATMAP</Text>
      <View style={styles.header}>
        <Text style={styles.subtitle}>
          {isZoomed ? 'Drag to explore' : 'Pinch or double-tap to zoom'}
        </Text>
        {isZoomed ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Reset heatmap view"
            onPress={resetView}
            hitSlop={8}
            style={({ pressed }) => [styles.resetButton, pressed && styles.pressed]}
          >
            <Text style={styles.resetLabel}>Reset view</Text>
          </Pressable>
        ) : null}
      </View>

      {pinch ? (
        <GestureDetector gesture={pan ? Gesture.Simultaneous(pinch, pan) : pinch}>
          {stage}
        </GestureDetector>
      ) : stage}

      <View style={styles.legendRow} accessible accessibilityLabel="Heat intensity from rest to peak">
        <Text style={styles.legendLabel}>Rest</Text>
        <View style={styles.legendDots}>
          {FOCUS_CORAL_PALETTE.map((color, idx) => (
            <View
              key={color}
              style={[styles.legendDot, { backgroundColor: color }, idx === 0 && styles.legendDotRest]}
            />
          ))}
        </View>
        <Text style={styles.legendLabel}>Peak</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    backgroundColor: '#FFFFFF',
    paddingTop: 22,
    paddingBottom: 24,
  },
  categoryLabel: {
    ...insightsText('regular'),
    fontSize: 13,
    letterSpacing: 0.4,
    color: '#88888A',
    includeFontPadding: false,
    marginHorizontal: 20,
    marginBottom: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 30,
    marginHorizontal: 20,
    gap: 8,
  },
  subtitle: {
    ...insightsText('regular'),
    flexShrink: 1,
    fontSize: 17.5,
    color: '#000000',
    includeFontPadding: false,
  },
  resetButton: {
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  resetLabel: {
    ...insightsText('semibold'),
    fontSize: 12,
    color: '#000000',
  },
  pressed: {
    opacity: 0.7,
  },
  viewport: {
    width: '100%',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
  },
  dualStage: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
  },
  figureCol: {
    alignItems: 'center',
    flex: 1,
  },
  sideCaption: {
    ...insightsText('regular'),
    fontSize: 13,
    color: '#8E8E93',
    marginTop: 6,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginHorizontal: 20,
    marginTop: 16,
    gap: 8,
  },
  legendDots: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendDotRest: {
    borderWidth: 1,
    borderColor: '#D1D6CC',
  },
  legendLabel: {
    ...insightsText('regular'),
    fontSize: 12,
    color: '#8E8E93',
  },
});
