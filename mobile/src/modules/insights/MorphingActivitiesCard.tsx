/**
 * MorphingActivitiesCard — Locket Calendar Grid <-> Gentler Streak Activities.
 *
 * Performance Architecture:
 * - Single Skia <Canvas> draws all 28-31 cells (rest circles + morphing superellipse active cells
 *   + clipped photo thumbnails) without resizing the drawing surface during the morph.
 * - Precomputed UNIT_CIRCLE_PATH <-> UNIT_SQUIRCLE_PATH performs 1 C++ interpolate() per frame.
 * - Single composed Gesture.Exclusive(pan, tap) handles both horizontal morph scrubbing and cell taps.
 */
import React, { type ComponentRef, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type ImageSourcePropType,
  type LayoutChangeEvent,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  Easing,
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import {
  Canvas,
  Circle,
  Group,
  Image as SkiaImage,
  Path as SkiaPath,
  type SkImage,
  type SkPath,
} from '@shopify/react-native-skia';
import { DurationActivityIcon } from './DurationActivityIcon';
import { insightsRounded, insightsText } from './insights-fonts';
import { MomentGlassModal, type MomentOriginState } from './MomentGlassModal';
import {
  ACTIVITY_KIND_COLORS,
  type CalendarDay,
  type MonthlyRecapData,
} from './monthly-recap-model';
import { resolveDayMoment, type ResolvedDayMoment } from './sample-moments';
import {
  getPhotoSourceKey,
  SkiaPhotoPreloader,
  UNIT_CIRCLE_PATH,
  UNIT_SQUIRCLE_PATH,
} from './squircle-geometry';
import { CountUpText, IS_JEST_ENV } from './useCountUp';

const SPRING_CONFIG = {
  damping: 22,
  stiffness: 240,
  mass: 0.8,
} as const;

const LOCKET_CELL_SIZE = 36;
const LOCKET_REST_SIZE = 9;
const LOCKET_ROW_H = 46;

const GENTLER_CELL_SIZE = 25;
const GENTLER_ROW_H = 31;

type CellDescriptor = {
  key: string;
  row: number;
  col: number;
  day: CalendarDay;
  moment: ResolvedDayMoment | null;
  photoKey: string | null;
  revealDelay: number;
};

function computeGridBounds(
  containerWidth: number,
  weekCount: number,
  legendCount: number,
) {
  const safeW = Math.max(240, containerWidth);
  const gridW1 = safeW * 0.63;
  const colStep0 = (safeW - LOCKET_CELL_SIZE) / 6;
  const colStep1 = (gridW1 - GENTLER_CELL_SIZE) / 6;
  const height0 = Math.max(LOCKET_ROW_H, weekCount * LOCKET_ROW_H);
  const legendMinH = Math.max(120, legendCount * 28);
  const height1 = Math.max(weekCount * GENTLER_ROW_H, legendMinH);

  return { safeW, gridW1, colStep0, colStep1, height0, height1 };
}

function SkiaRestDot({
  row,
  col,
  revealDelay,
  progress,
  revealProgress,
  colStep0,
  colStep1,
}: {
  row: number;
  col: number;
  revealDelay: number;
  progress: SharedValue<number>;
  revealProgress: SharedValue<number>;
  colStep0: number;
  colStep1: number;
}) {
  const x0 = LOCKET_CELL_SIZE / 2 + col * colStep0;
  const y0 = LOCKET_ROW_H / 2 + row * LOCKET_ROW_H;
  const x1 = GENTLER_CELL_SIZE / 2 + col * colStep1;
  const y1 = GENTLER_ROW_H / 2 + row * GENTLER_ROW_H;

  const cx = useDerivedValue(() => x0 + (x1 - x0) * progress.value);
  const cy = useDerivedValue(() => y0 + (y1 - y0) * progress.value);
  const r = useDerivedValue(() => {
    const baseR =
      LOCKET_REST_SIZE / 2 + (GENTLER_CELL_SIZE / 2 - LOCKET_REST_SIZE / 2) * progress.value;
    const rawT = Math.max(0, Math.min(1, (revealProgress.value - revealDelay) / 0.34));
    const pop = rawT < 1 ? 1 - Math.pow(1 - rawT, 3) : 1;
    return baseR * pop;
  });

  return <Circle cx={cx} cy={cy} r={r} color="#EAEAEF" />;
}

function SkiaActiveCell({
  cell,
  progress,
  revealProgress,
  unitMorphedPath,
  colStep0,
  colStep1,
  photoImage,
  photoOpacity,
}: {
  cell: CellDescriptor;
  progress: SharedValue<number>;
  revealProgress: SharedValue<number>;
  unitMorphedPath: SharedValue<SkPath>;
  colStep0: number;
  colStep1: number;
  photoImage: SkImage | null;
  photoOpacity: SharedValue<number>;
}) {
  const x0 = LOCKET_CELL_SIZE / 2 + cell.col * colStep0;
  const y0 = LOCKET_ROW_H / 2 + cell.row * LOCKET_ROW_H;
  const x1 = GENTLER_CELL_SIZE / 2 + cell.col * colStep1;
  const y1 = GENTLER_ROW_H / 2 + cell.row * GENTLER_ROW_H;

  const transform = useDerivedValue(() => {
    const p = progress.value;
    const cx = x0 + (x1 - x0) * p;
    const cy = y0 + (y1 - y0) * p;
    const baseScale =
      LOCKET_CELL_SIZE / 2 + (GENTLER_CELL_SIZE / 2 - LOCKET_CELL_SIZE / 2) * p;
    const rawT = Math.max(
      0,
      Math.min(1, (revealProgress.value - cell.revealDelay) / 0.36),
    );
    const bounce =
      rawT >= 1
        ? 1
        : rawT <= 0
          ? 0.001
          : 1 - Math.pow(1 - rawT, 3) + Math.sin(rawT * Math.PI) * 0.14;
    return [{ translateX: cx }, { translateY: cy }, { scale: baseScale * bounce }];
  });

  const fillColor = cell.day.primaryColor ?? ACTIVITY_KIND_COLORS.other;

  return (
    <Group transform={transform}>
      <SkiaPath path={unitMorphedPath} color={fillColor} style="fill" />
      {photoImage ? (
        <Group opacity={photoOpacity} clip={unitMorphedPath}>
          <SkiaImage image={photoImage} x={-1} y={-1} width={2} height={2} fit="cover" />
          <SkiaPath
            path={unitMorphedPath}
            color="rgba(0,0,0,0.08)"
            style="stroke"
            strokeWidth={0.055}
          />
        </Group>
      ) : null}
    </Group>
  );
}

export function MorphingActivitiesCard({
  recap,
  visible = true,
  allowSampleMoments = false,
  onSelectDay,
  onOpenWorkoutRecap,
  onOpenMoment,
  photoHighlightCount = 0,
  samplePhotoHighlights = false,
  onOpenPhotoHighlights,
}: {
  recap: MonthlyRecapData;
  visible?: boolean;
  allowSampleMoments?: boolean;
  onSelectDay?: (day: number) => void;
  onOpenWorkoutRecap?: (historyId: string) => void;
  onOpenMoment?: (moment: MomentOriginState) => void;
  photoHighlightCount?: number;
  samplePhotoHighlights?: boolean;
  onOpenPhotoHighlights?: () => void;
}) {
  const stageRef = useRef<ComponentRef<typeof View>>(null);
  const [containerWidth, setContainerWidth] = useState(295);
  const [selectedMoment, setSelectedMoment] = useState<MomentOriginState | null>(null);
  const [activeMode, setActiveMode] = useState<'locket' | 'gentler'>('locket');
  const [loadedImages, setLoadedImages] = useState<Record<string, SkImage>>({});

  const progress = useSharedValue(0);
  const startProgress = useSharedValue(0);
  const startTranslationX = useSharedValue(0);
  const targetMode = useSharedValue<0 | 1>(0);
  const revealProgress = useSharedValue(IS_JEST_ENV ? 1 : 0);
  const hasRevealedRef = useRef<boolean>(IS_JEST_ENV);

  useEffect(() => {
    if (visible && !hasRevealedRef.current) {
      hasRevealedRef.current = true;
      revealProgress.value = withDelay(
        180,
        withTiming(1, {
          duration: 1550,
          easing: Easing.linear,
        }),
      );
    }
  }, [visible, revealProgress]);

  const handleImageReady = useCallback((key: string, img: SkImage) => {
    setLoadedImages((prev) => (prev[key] === img ? prev : { ...prev, [key]: img }));
  }, []);

  const cells = useMemo<CellDescriptor[]>(() => {
    const raw: Omit<CellDescriptor, 'revealDelay'>[] = [];
    recap.calendarWeeks.forEach((week, row) => {
      week.forEach((day, col) => {
        if (!day) return;
        const moment = resolveDayMoment(day, allowSampleMoments);
        raw.push({
          key: day.dateKey,
          row,
          col,
          day,
          moment,
          photoKey: getPhotoSourceKey(moment?.photoSource),
        });
      });
    });

    // Randomize reveal slots across active/rest cells once per mount/month
    const order = raw.map((_, idx) => idx);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = order[i];
      order[i] = order[j];
      order[j] = tmp;
    }
    const maxSlot = Math.max(1, raw.length - 1);
    return raw.map((item, idx) => ({
      ...item,
      revealDelay: (order[idx] / maxSlot) * 0.58,
    }));
  }, [recap.calendarWeeks, allowSampleMoments]);

  const uniquePhotoEntries = useMemo(() => {
    const map = new Map<string, ImageSourcePropType>();
    for (const c of cells) {
      if (c.photoKey && c.moment?.photoSource && !map.has(c.photoKey)) {
        map.set(c.photoKey, c.moment.photoSource);
      }
    }
    return Array.from(map.entries());
  }, [cells]);

  const restCells = useMemo(() => cells.filter((c) => !c.day.active), [cells]);
  const activeCells = useMemo(() => cells.filter((c) => c.day.active), [cells]);

  const bounds = useMemo(
    () =>
      computeGridBounds(
        containerWidth,
        recap.calendarWeeks.length,
        recap.activityMix.items.length,
      ),
    [containerWidth, recap.calendarWeeks.length, recap.activityMix.items.length],
  );

  // Single C++ superellipse->circle interpolation shared across ALL active cells per frame
  const unitMorphedPath = useDerivedValue(() => {
    const w = Math.max(0, Math.min(1, progress.value));
    return UNIT_CIRCLE_PATH.interpolate(UNIT_SQUIRCLE_PATH, w) ?? UNIT_SQUIRCLE_PATH;
  });

  const photoOpacity = useDerivedValue(
    () => interpolate(progress.value, [0, 0.72], [1, 0], Extrapolation.CLAMP),
  );

  const snapToMode = useCallback(
    (target: 0 | 1) => {
      targetMode.value = target;
      progress.value = withSpring(target, SPRING_CONFIG);
      setActiveMode(target === 1 ? 'gentler' : 'locket');
    },
    [progress, targetMode],
  );

  const handleTapCoordinates = useCallback(
    (tapX: number, tapY: number) => {
      const p = progress.value;
      const hitRadius = p < 0.5 ? LOCKET_CELL_SIZE * 0.65 : GENTLER_CELL_SIZE * 0.65;
      for (const cell of activeCells) {
        const x0 = LOCKET_CELL_SIZE / 2 + cell.col * bounds.colStep0;
        const y0 = LOCKET_ROW_H / 2 + cell.row * LOCKET_ROW_H;
        const x1 = GENTLER_CELL_SIZE / 2 + cell.col * bounds.colStep1;
        const y1 = GENTLER_ROW_H / 2 + cell.row * GENTLER_ROW_H;
        const cx = x0 + (x1 - x0) * p;
        const cy = y0 + (y1 - y0) * p;
        if (Math.abs(tapX - cx) <= hitRadius && Math.abs(tapY - cy) <= hitRadius) {
          if (cell.moment) {
            const cellSize = p < 0.5 ? LOCKET_CELL_SIZE : GENTLER_CELL_SIZE;
            const resolvedMoment = cell.moment;
            const resolvedDay = cell.day;
            const emitOpen = (ox: number, oy: number) => {
              const payload: MomentOriginState = {
                day: resolvedDay,
                moment: resolvedMoment,
                originX: ox,
                originY: oy,
                cellSize,
              };
              if (onOpenMoment) {
                onOpenMoment(payload);
              } else {
                setSelectedMoment(payload);
              }
            };
            if (stageRef.current?.measureInWindow) {
              stageRef.current.measureInWindow((sx: number, sy: number) => {
                emitOpen(sx + cx, sy + cy);
              });
            } else {
              emitOpen(180, 360);
            }
          }
          onSelectDay?.(cell.day.day);
          return;
        }
      }
    },
    [activeCells, bounds.colStep0, bounds.colStep1, onOpenMoment, onSelectDay, progress],
  );

  const composedGesture = useMemo(() => {
    const pan = Gesture.Pan()
      .activeOffsetX([-8, 8])
      .failOffsetY([-10, 10])
      .onStart((e) => {
        cancelAnimation(progress);
        startProgress.value = progress.value;
        startTranslationX.value = e.translationX;
      })
      .onUpdate((e) => {
        const span = Math.max(120, bounds.safeW * 0.45);
        const next = startProgress.value - (e.translationX - startTranslationX.value) / span;
        progress.value = Math.max(0, Math.min(1, next));
      })
      .onEnd((e, success) => {
        if (!success) {
          progress.value = withSpring(targetMode.value, SPRING_CONFIG);
          return;
        }
        let target: 0 | 1;
        if (e.velocityX < -280) {
          target = 1;
        } else if (e.velocityX > 280) {
          target = 0;
        } else {
          target = progress.value >= 0.42 ? 1 : 0;
        }
        progress.value = withSpring(target, SPRING_CONFIG);
        if (target !== targetMode.value) {
          targetMode.value = target;
          runOnJS(setActiveMode)(target === 1 ? 'gentler' : 'locket');
        }
      });

    const tap = Gesture.Tap().onEnd((e, success) => {
      if (success) {
        runOnJS(handleTapCoordinates)(e.x, e.y);
      }
    });

    return Gesture.Exclusive(pan, tap);
  }, [bounds.safeW, handleTapCoordinates, progress, startProgress, startTranslationX, targetMode]);

  const stageHeight = useDerivedValue(() =>
    interpolate(
      progress.value,
      [0, 1],
      [bounds.height0, bounds.height1],
      Extrapolation.CLAMP,
    ),
  );
  const stageStyle = useAnimatedStyle(() => ({ height: stageHeight.value }));

  const locketSubStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.48], [1, 0], Extrapolation.CLAMP),
  }));

  const gentlerSubStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0.48, 1], [0, 1], Extrapolation.CLAMP),
  }));

  const legendContainerStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0.28, 0.92], [0, 1], Extrapolation.CLAMP),
    transform: [
      {
        translateX: interpolate(
          progress.value,
          [0.25, 1],
          [26, 0],
          Extrapolation.CLAMP,
        ),
      },
      { translateY: (stageHeight.value - bounds.height1) / 2 },
    ],
  }));

  const dot0Style = useAnimatedStyle(() => ({
    width: interpolate(progress.value, [0, 1], [18, 7], Extrapolation.CLAMP),
    opacity: interpolate(progress.value, [0, 1], [1, 0.35], Extrapolation.CLAMP),
  }));

  const dot1Style = useAnimatedStyle(() => ({
    width: interpolate(progress.value, [0, 1], [7, 18], Extrapolation.CLAMP),
    opacity: interpolate(progress.value, [0, 1], [0.35, 1], Extrapolation.CLAMP),
  }));

  const handleLayout = (e: LayoutChangeEvent) => {
    const w = Math.floor(e.nativeEvent.layout.width);
    if (w > 180 && Math.abs(w - containerWidth) > 2) {
      setContainerWidth(w);
    }
  };

  const capturedMomentsCount = useMemo(
    () => activeCells.filter((c) => c.moment?.photoSource != null).length,
    [activeCells],
  );
  const formatActiveDays = useCallback((val: number) => {
    const n = Math.round(val);
    return `${n} active day${n !== 1 ? 's' : ''}`;
  }, []);
  const locketSubLabel =
    capturedMomentsCount > 0
      ? `${capturedMomentsCount} captured moment${capturedMomentsCount !== 1 ? 's' : ''}`
      : recap.activityMix.subCountLabel;
  const showPhotoLink = activeMode === 'locket' && photoHighlightCount > 0 && onOpenPhotoHighlights;

  return (
    <View
      style={styles.card}
    >
      {/* Preload unique Skia photo textures once into memory */}
      {uniquePhotoEntries.map(([key, source]) => (
        <SkiaPhotoPreloader
          key={key}
          sourceKey={key}
          source={source}
          onReady={handleImageReady}
        />
      ))}

      {/* Shared Header — Gentler Streak exact proportion & hierarchy */}
      <Text style={styles.categoryLabel}>ACTIVITIES</Text>
      <Text style={styles.subtitle}>You've engaged in activities</Text>
      <CountUpText
        target={recap.activeDays}
        active={visible}
        durationMs={1400}
        format={formatActiveDays}
        style={styles.giantHeroFigure}
        textProps={{
          numberOfLines: 1,
          adjustsFontSizeToFit: true,
          minimumFontScale: 0.82,
        }}
      />

      <View style={styles.subCountWrap}>
        <Animated.View style={[styles.subCountLayer, gentlerSubStyle]} pointerEvents="none">
          <Text style={styles.subCountText} importantForAccessibility={activeMode === 'gentler' ? 'auto' : 'no'} numberOfLines={1}>
            {recap.activityMix.subCountLabel}
          </Text>
        </Animated.View>
        {showPhotoLink ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open photo highlights"
            onPress={onOpenPhotoHighlights}
            hitSlop={9}
            style={styles.photoHighlightsTarget}
          >
            <Animated.Text style={[styles.subCountText, styles.photoHighlightsLink, locketSubStyle]} numberOfLines={1}>
              {samplePhotoHighlights
                ? 'See sample photo highlights ›'
                : `See ${photoHighlightCount} photo highlight${photoHighlightCount === 1 ? '' : 's'} ›`}
            </Animated.Text>
          </Pressable>
        ) : (
          <Animated.Text style={[styles.subCountText, styles.subCountLayer, locketSubStyle]} importantForAccessibility={activeMode === 'locket' ? 'auto' : 'no'} numberOfLines={1}>
            {locketSubLabel}
          </Animated.Text>
        )}
      </View>

      {/* Single-Canvas Interactive Morph Stage */}
      <View ref={stageRef} collapsable={false}>
        <GestureDetector gesture={composedGesture}>
          <Animated.View
            onLayout={handleLayout}
            testID="morphing-activities-stage"
            style={[styles.stage, stageStyle]}
          >
            <Canvas style={[styles.canvas, { height: Math.max(bounds.height0, bounds.height1) }]}>
              {restCells.map((cell) => (
                <SkiaRestDot
                  key={cell.key}
                  row={cell.row}
                  col={cell.col}
                  revealDelay={cell.revealDelay}
                  progress={progress}
                  revealProgress={revealProgress}
                  colStep0={bounds.colStep0}
                  colStep1={bounds.colStep1}
                />
              ))}

              {activeCells.map((cell) => (
                <SkiaActiveCell
                  key={cell.key}
                  cell={cell}
                  progress={progress}
                  revealProgress={revealProgress}
                  unitMorphedPath={unitMorphedPath}
                  colStep0={bounds.colStep0}
                  colStep1={bounds.colStep1}
                  photoImage={cell.photoKey ? (loadedImages[cell.photoKey] ?? null) : null}
                  photoOpacity={photoOpacity}
                />
              ))}
            </Canvas>

            {/* Gentler Streak Vertical Legend (slides in from right) */}
            <Animated.View
              testID="gentler-activities-legend"
              pointerEvents="none"
              style={[
                styles.legendColumn,
                {
                  left: bounds.gridW1 + 26,
                  width: Math.max(76, bounds.safeW - bounds.gridW1 - 26),
                  height: bounds.height1,
                },
                legendContainerStyle,
              ]}
            >
              {recap.activityMix.items.map((it) => (
                <View
                  key={it.kind}
                  style={styles.legendRow}
                  accessibilityLabel={`${it.label}, ${it.count}`}
                >
                  <View style={[styles.legendBullet, { backgroundColor: it.color }]} />
                  <View style={styles.legendIconWrap}>
                    <DurationActivityIcon kind={it.kind} size={15} color="#111827" />
                  </View>
                  <Text style={styles.legendCountText}>{`× ${it.count}`}</Text>
                </View>
              ))}
            </Animated.View>
          </Animated.View>
        </GestureDetector>
      </View>

      {/* Minimalist 2-Dot Interactive Pill Indicator */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          activeMode === 'locket'
            ? 'Switch to activity breakdown circles'
            : 'Switch to Locket photo grid'
        }
        hitSlop={10}
        onPress={() => snapToMode(activeMode === 'locket' ? 1 : 0)}
        style={styles.indicatorPressable}
      >
        <View style={styles.indicatorTrack}>
          <Animated.View style={[styles.indicatorDot, dot0Style]} />
          <Animated.View style={[styles.indicatorDot, dot1Style]} />
        </View>
      </Pressable>

      {/* Shared-Origin Squircle -> Subtle Type-A Liquid Glass Moment Panel */}
      <MomentGlassModal
        momentState={selectedMoment}
        monthName={recap.monthName}
        onClose={() => setSelectedMoment(null)}
        onOpenWorkoutRecap={onOpenWorkoutRecap}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 16,
    backgroundColor: '#FFFFFF',
  },
  categoryLabel: {
    ...insightsText('regular'),
    fontSize: 13,
    letterSpacing: 0.4,
    color: '#88888A',
    textTransform: 'uppercase',
    includeFontPadding: false,
    marginBottom: 12,
  },
  subtitle: {
    ...insightsText('regular'),
    fontSize: 17.5,
    color: '#000000',
    includeFontPadding: false,
    marginBottom: 10,
  },
  giantHeroFigure: {
    ...insightsRounded('bold'),
    fontSize: 44,
    lineHeight: 49,
    color: '#000000',
    letterSpacing: -0.9,
    includeFontPadding: false,
    marginBottom: 8,
  },
  subCountWrap: {
    height: 22,
    marginBottom: 18,
    position: 'relative',
  },
  subCountLayer: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
  },
  subCountText: {
    ...insightsText('regular'),
    fontSize: 15.5,
    color: '#88888A',
    includeFontPadding: false,
  },
  photoHighlightsLink: {
    color: '#365C47',
  },
  photoHighlightsTarget: {
    flex: 1,
  },
  stage: {
    width: '100%',
    position: 'relative',
    overflow: 'hidden',
  },
  canvas: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  legendColumn: {
    position: 'absolute',
    top: 0,
    justifyContent: 'center',
    gap: 10,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendBullet: {
    width: 10,
    height: 10,
    borderRadius: 5,
    flexShrink: 0,
  },
  legendIconWrap: {
    width: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  legendCountText: {
    ...insightsRounded('bold'),
    fontSize: 15,
    color: '#000000',
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
  },
  indicatorPressable: {
    alignSelf: 'center',
    paddingVertical: 10,
    paddingHorizontal: 18,
    marginTop: 8,
  },
  indicatorTrack: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  indicatorDot: {
    height: 6,
    borderRadius: 3,
    backgroundColor: '#1C1C1E',
  },
});
