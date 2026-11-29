/**
 * MomentGlassModal — iOS 26-inspired Shared-Origin Squircle -> Thin Type-A Liquid Glass Panel.
 *
 * Optics tuning for Android AGSL (react-native-liquid-glassmorphism):
 * - Uses `thickness={0.22}`, `ior={1.08}`, `edgeReflectionStrength={0.14}`, and `magnification={1}`
 *   so the glass pane looks wafer-thin and flat rather than thick/bulbous.
 * - Transforms continuously on the GPU from the tapped squircle's window coordinates (originX, originY)
 *   to center, with pull-down gesture to scrub and dismiss back into the origin cell.
 * - When `asOverlay` is true (inside MonthlyRecapDetail), renders in the same root hierarchy so
 *   LiquidGlassView captures and blurs the live calendar grid behind it cleanly.
 */
import React, { type ComponentRef, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { LiquidGlassView } from 'react-native-liquid-glassmorphism';
import Svg, { Path } from 'react-native-svg';
import { useScopedBackHandler } from '../../navigation';
import { DurationActivityIcon } from './DurationActivityIcon';
import { insightsRounded, insightsText } from './insights-fonts';
import {
  ACTIVITY_KIND_COLORS,
  ACTIVITY_KIND_LABELS,
  MONTH_SHORT,
  type CalendarDay,
} from './monthly-recap-model';
import type { ResolvedDayMoment } from './sample-moments';

const MODAL_SPRING = {
  damping: 24,
  stiffness: 270,
  mass: 0.78,
} as const;

export type MomentOriginState = {
  day: CalendarDay;
  moment: ResolvedDayMoment;
  originX: number;
  originY: number;
  cellSize: number;
};

type MetricPart = {
  key: string;
  value: string;
  suffix?: string;
};

function extractSessionMetrics(day: CalendarDay, fallbackDuration: string): MetricPart[] {
  const primary = day.items[0];
  if (!primary) {
    return fallbackDuration ? [{ key: 'time', value: fallbackDuration }] : [];
  }

  const parts: MetricPart[] = [{ key: 'time', value: primary.durationLabel }];

  if (primary.type === 'activity') {
    if (primary.distanceLabel) {
      parts.push({ key: 'distance', value: primary.distanceLabel });
    }
    if (primary.elevationLabel) {
      parts.push({ key: 'elevation', value: primary.elevationLabel, suffix: 'climb' });
    }
  } else if (primary.setsCount > 0) {
    parts.push({
      key: 'sets',
      value: `${primary.setsCount}`,
      suffix: primary.setsCount !== 1 ? 'sets' : 'set',
    });
  }

  return parts;
}

export function MomentGlassModal({
  momentState,
  monthName,
  asOverlay = false,
  onClose,
  onOpenWorkoutRecap,
}: {
  momentState: MomentOriginState | null;
  monthName: string;
  asOverlay?: boolean;
  onClose: () => void;
  onOpenWorkoutRecap?: (historyId: string) => void;
}) {
  const { width: winW, height: winH } = useWindowDimensions();
  const overlayRef = useRef<ComponentRef<typeof View>>(null);
  const [containerBox, setContainerBox] = useState({ x: 0, y: 0, w: winW, h: winH });
  const cardWidth = Math.min(340, Math.max(280, winW - 36));

  const openProgress = useSharedValue(0);
  const dragY = useSharedValue(0);

  const measureOverlay = useCallback(() => {
    if (asOverlay && overlayRef.current?.measureInWindow) {
      overlayRef.current.measureInWindow((x: number, y: number, w: number, h: number) => {
        if (w > 0 && h > 0) {
          setContainerBox({ x, y, w, h });
        }
      });
    }
  }, [asOverlay]);

  useEffect(() => {
    if (momentState) {
      measureOverlay();
      dragY.value = 0;
      openProgress.value = 0;
      openProgress.value = withSpring(1, MODAL_SPRING);
    } else {
      openProgress.value = 0;
      dragY.value = 0;
    }
  }, [dragY, measureOverlay, momentState, openProgress]);

  const handleClose = useCallback(() => {
    if (!momentState) return;
    dragY.value = withSpring(0, MODAL_SPRING);
    openProgress.value = withSpring(0, MODAL_SPRING, (finished) => {
      if (finished) {
        runOnJS(onClose)();
      }
    });
  }, [dragY, momentState, onClose, openProgress]);

  useScopedBackHandler(
    useCallback(() => {
      if (asOverlay && momentState !== null) {
        handleClose();
        return true;
      }
      return false;
    }, [asOverlay, handleClose, momentState]),
  );

  const dismissGesture = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetY([-10, 10])
        .failOffsetX([-20, 20])
        .onUpdate((e) => {
          dragY.value = Math.max(-32, e.translationY);
        })
        .onEnd((e) => {
          if (dragY.value > 84 || e.velocityY > 560) {
            dragY.value = withSpring(0, MODAL_SPRING);
            openProgress.value = withSpring(0, MODAL_SPRING, (finished) => {
              if (finished) {
                runOnJS(onClose)();
              }
            });
          } else {
            dragY.value = withSpring(0, MODAL_SPRING);
          }
        }),
    [dragY, onClose, openProgress],
  );

  const targetCenterX = asOverlay ? containerBox.x + containerBox.w / 2 : winW / 2;
  const targetCenterY = asOverlay ? containerBox.y + containerBox.h / 2 : winH / 2;
  const originDx = momentState ? momentState.originX - targetCenterX : 0;
  const originDy = momentState ? momentState.originY - targetCenterY : 0;
  const originScale = momentState ? Math.max(0.08, momentState.cellSize / cardWidth) : 0.12;

  const panelAnimStyle = useAnimatedStyle(() => {
    const p = openProgress.value;
    const tx = interpolate(p, [0, 1], [originDx, 0], Extrapolation.EXTEND);
    const ty = interpolate(p, [0, 1], [originDy, 0], Extrapolation.EXTEND) + dragY.value;
    const dragScale = interpolate(
      Math.max(0, dragY.value),
      [0, 260],
      [1, 0.88],
      Extrapolation.CLAMP,
    );
    const scale = interpolate(p, [0, 1], [originScale, 1], Extrapolation.EXTEND) * dragScale;
    const opacity = interpolate(p, [0, 0.14], [0, 1], Extrapolation.CLAMP);

    return {
      opacity,
      transform: [{ translateX: tx }, { translateY: ty }, { scale }],
    };
  });

  const metrics = useMemo(() => {
    if (!momentState) return [];
    return extractSessionMetrics(momentState.day, momentState.moment.durationLabel);
  }, [momentState]);

  const primaryWorkout = momentState?.day.items.find((it) => it.type === 'workout') ?? null;
  const monthIdx = momentState
    ? Math.max(0, Math.min(11, Number(momentState.day.dateKey.split('-')[1]) - 1))
    : 0;
  const shortMonth = MONTH_SHORT[monthIdx] ?? monthName.slice(0, 3);
  const accentColor = momentState
    ? ACTIVITY_KIND_COLORS[momentState.moment.kind]
    : ACTIVITY_KIND_COLORS.other;

  const content = (
    <View
      ref={overlayRef}
      collapsable={false}
      onLayout={measureOverlay}
      style={asOverlay ? styles.overlayPortal : styles.root}
    >
      {/* Leave background completely sharp & un-dimmed so Liquid Glass refracts live details */}
      <Pressable
        accessibilityLabel="Close moment backdrop"
        style={StyleSheet.absoluteFill}
        onPress={handleClose}
      />

      {momentState ? (
        <GestureDetector gesture={dismissGesture}>
          <Animated.View style={[styles.panelShell, { width: cardWidth }, panelAnimStyle]}>
            {/* TOP ZONE: Crisp workout moment photo (or tinted icon hero if no photo) */}
            <View style={styles.photoZone}>
              {momentState.moment.photoSource ? (
                <Image
                  source={momentState.moment.photoSource}
                  style={styles.photoImage}
                  resizeMode="cover"
                />
              ) : (
                <View style={[styles.colorHeroFallback, { backgroundColor: accentColor }]}>
                  <DurationActivityIcon
                    kind={momentState.moment.kind}
                    size={52}
                    color="#FFFFFF"
                  />
                </View>
              )}

              <LiquidGlassView
                style={styles.timePill}
                variant="clear"
                thickness={0.18}
                ior={1.06}
                edgeReflectionStrength={0.12}
                magnification={1}
                specular={false}
                blurRadius={16}
                borderRadius={16}
                tintColor="rgba(18, 22, 28, 0.28)"
              >
                <Text style={styles.timePillText}>{momentState.moment.timeLabel}</Text>
              </LiquidGlassView>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close photo moment"
                onPress={handleClose}
                hitSlop={10}
                style={styles.closeBtnWrap}
              >
                <LiquidGlassView
                  style={styles.closeBtnGlass}
                  variant="clear"
                  thickness={0.16}
                  ior={1.06}
                  edgeReflectionStrength={0.1}
                  magnification={1}
                  specular={false}
                  blurRadius={14}
                  borderRadius={16}
                  tintColor="rgba(18, 22, 28, 0.34)"
                >
                  <Text style={styles.closeBtnText}>✕</Text>
                </LiquidGlassView>
              </Pressable>
            </View>

            {/* BOTTOM ZONE: Editorial 3-tier Liquid Glass panel */}
            <LiquidGlassView
              style={styles.infoGlassPanel}
              variant="clear"
              thickness={0.26}
              ior={1.12}
              edgeReflectionStrength={0.18}
              magnification={1}
              specular={false}
              interactive
              rim
              grain={0.02}
              legibilityFloor={0.12}
              blurRadius={12}
              tintColor="rgba(255, 255, 255, 0.24)"
            >
              {/* Tier 1: Unified calm eyebrow (Activity + Date) */}
              <View style={styles.metaEyebrowRow}>
                <View style={[styles.kindDot, { backgroundColor: accentColor }]} />
                <DurationActivityIcon
                  kind={momentState.moment.kind}
                  size={13}
                  color="#3A3A3C"
                />
                <Text style={styles.eyebrowText} numberOfLines={1}>
                  {`${ACTIVITY_KIND_LABELS[momentState.moment.kind]} · ${shortMonth} ${momentState.day.day}`}
                </Text>
              </View>

              {/* Tier 2: Hero Session Title */}
              <Text style={styles.titleText} numberOfLines={2}>
                {momentState.moment.title}
              </Text>

              {/* Tier 3: Clean inline metrics + subtle glass-tinted Recap capsule */}
              <View style={styles.bottomActionRow}>
                <Text style={styles.metricsLine} numberOfLines={1}>
                  {metrics.map((m, idx) => (
                    <React.Fragment key={m.key}>
                      {idx > 0 ? <Text style={styles.metricDot}>{'  ·  '}</Text> : null}
                      <Text style={styles.metricValue}>{m.value}</Text>
                      {m.suffix ? <Text style={styles.metricSuffix}>{` ${m.suffix}`}</Text> : null}
                    </React.Fragment>
                  ))}
                </Text>

                {primaryWorkout && onOpenWorkoutRecap ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Open workout recap"
                    onPress={() => {
                      const histId = primaryWorkout.id;
                      onClose();
                      onOpenWorkoutRecap(histId);
                    }}
                    style={({ pressed }) => [
                      styles.recapPill,
                      {
                        backgroundColor: `${accentColor}26`,
                        borderColor: `${accentColor}4D`,
                      },
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text style={styles.recapPillText}>Recap</Text>
                    <Svg width={12} height={12} viewBox="0 0 24 24" aria-hidden={true}>
                      <Path
                        d="M 9 5.5 L 15.5 12 L 9 18.5"
                        stroke="#1C1C1E"
                        strokeWidth={2.5}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        fill="none"
                      />
                    </Svg>
                  </Pressable>
                ) : null}
              </View>

              {momentState.day.items.length > 1 ? (
                <Text style={styles.moreCountText}>
                  {`+${momentState.day.items.length - 1} more session that day`}
                </Text>
              ) : null}
            </LiquidGlassView>
          </Animated.View>
        </GestureDetector>
      ) : null}
    </View>
  );

  if (asOverlay) {
    if (!momentState) return null;
    return content;
  }

  return (
    <Modal
      visible={momentState !== null}
      transparent
      statusBarTranslucent
      animationType="none"
      onRequestClose={handleClose}
    >
      {content}
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  overlayPortal: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  panelShell: {
    borderRadius: 32,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(0, 0, 0, 0.12)',
    backgroundColor: 'transparent',
  },
  photoZone: {
    width: '100%',
    aspectRatio: 1.06,
    position: 'relative',
    backgroundColor: '#161B22',
  },
  photoImage: {
    width: '100%',
    height: '100%',
  },
  colorHeroFallback: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  timePill: {
    position: 'absolute',
    top: 14,
    left: 14,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  timePillText: {
    ...insightsRounded('semibold'),
    fontSize: 13,
    color: '#FFFFFF',
  },
  closeBtnWrap: {
    position: 'absolute',
    top: 14,
    right: 14,
  },
  closeBtnGlass: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnText: {
    ...insightsRounded('bold'),
    fontSize: 13,
    color: '#FFFFFF',
  },
  infoGlassPanel: {
    paddingHorizontal: 22,
    paddingTop: 18,
    paddingBottom: 20,
    gap: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255, 255, 255, 0.5)',
  },
  metaEyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  kindDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  eyebrowText: {
    ...insightsText('medium'),
    fontSize: 13.5,
    color: '#3A3A3C',
    letterSpacing: -0.1,
  },
  titleText: {
    ...insightsRounded('bold'),
    fontSize: 23,
    lineHeight: 28,
    color: '#000000',
    letterSpacing: -0.4,
    marginTop: 1,
  },
  bottomActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: 6,
  },
  metricsLine: {
    flex: 1,
  },
  metricValue: {
    ...insightsRounded('semibold'),
    fontSize: 16,
    color: '#1C1C1E',
    fontVariant: ['tabular-nums'],
  },
  metricSuffix: {
    ...insightsText('regular'),
    fontSize: 14,
    color: '#636366',
  },
  metricDot: {
    ...insightsText('regular'),
    fontSize: 14,
    color: '#8E8E93',
  },
  recapPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  recapPillText: {
    ...insightsRounded('semibold'),
    fontSize: 13.5,
    color: '#1C1C1E',
  },
  moreCountText: {
    ...insightsText('regular'),
    fontSize: 12.5,
    color: '#636366',
    marginTop: 2,
  },
  pressed: {
    opacity: 0.75,
  },
});
