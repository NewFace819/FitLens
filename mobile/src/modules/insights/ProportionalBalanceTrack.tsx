/**
 * Muscle Balance Donut Chart Section — modeled directly after EnergyCard's
 * clockwise animated SVG donut (`DONUT_SIZE = 152`, `startAngle = -155`)
 * and right-hand interactive legend without middle-dot clutter.
 */
import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { insightsRounded, insightsText } from './insights-fonts';
import type { BodyZone, ZoneShare } from './training-focus-model';
import { IS_JEST_ENV } from './useCountUp';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const DONUT_SIZE = 152;
const DONUT_CX = DONUT_SIZE / 2;
const DONUT_CY = DONUT_SIZE / 2;
const DONUT_OUTER_R = 74;
const DONUT_INNER_R = 37;
const DONUT_STROKE_W = DONUT_OUTER_R - DONUT_INNER_R;
const DONUT_MID_R = (DONUT_OUTER_R + DONUT_INNER_R) / 2;
const DONUT_CIRCUMFERENCE = 2 * Math.PI * DONUT_MID_R;
const DONUT_START_ANGLE = -155;

interface BalanceSliceMeta {
  item: ZoneShare;
  startAngle: number;
  sweep: number;
  sliceLen: number;
  startFrac: number;
  spanFrac: number;
}

function sliceVisibility(progress: number, start: number, span: number) {
  'worklet';
  const raw = Math.max(0, Math.min(1, (progress - start) / span));
  return 1 - (1 - raw) ** 2;
}

function AnimatedBalanceSlice({
  slice,
  progress,
  dimmed,
}: {
  slice: BalanceSliceMeta;
  progress: SharedValue<number>;
  dimmed: boolean;
}) {
  const animatedProps = useAnimatedProps(() => {
    const eased = sliceVisibility(progress.value, slice.startFrac, slice.spanFrac);
    return {
      strokeDashoffset: slice.sliceLen * (1 - eased),
    };
  });

  return (
    <AnimatedCircle
      cx={DONUT_CX}
      cy={DONUT_CY}
      r={DONUT_MID_R}
      stroke={slice.item.color}
      strokeOpacity={dimmed ? 0.28 : 1}
      strokeWidth={DONUT_STROKE_W}
      strokeDasharray={[slice.sliceLen, DONUT_CIRCUMFERENCE]}
      originX={DONUT_CX}
      originY={DONUT_CY}
      rotation={slice.startAngle}
      fill="none"
      animatedProps={animatedProps}
    />
  );
}

export function ProportionalBalanceTrack({
  shares,
  activeZone,
  totalSets,
  onToggleZone,
}: {
  shares: ZoneShare[];
  activeZone: BodyZone | null;
  totalSets: number;
  onToggleZone: (zone: BodyZone) => void;
}) {
  const progress = useSharedValue(IS_JEST_ENV ? 1 : 0);

  useEffect(() => {
    if (IS_JEST_ENV) {
      progress.value = 1;
      return;
    }
    progress.value = 0;
    progress.value = withTiming(1, {
      duration: 1100,
      easing: Easing.linear,
    });
  }, [shares, progress]);

  const nonZeroShares = shares.filter((s) => s.score > 0);
  const totalScore = nonZeroShares.reduce((acc, s) => acc + s.score, 0);
  const hasData = totalSets > 0 && totalScore > 0;

  let angleCursor = DONUT_START_ANGLE;
  let fracCursor = 0;
  const donutSpan = 0.88;

  const slices: BalanceSliceMeta[] = nonZeroShares.map((item) => {
    const ratio = item.score / totalScore;
    const sweep = ratio * 360;
    const spanFrac = Math.max(0.08, ratio * donutSpan);
    const meta: BalanceSliceMeta = {
      item,
      startAngle: angleCursor,
      sweep,
      sliceLen: ratio * DONUT_CIRCUMFERENCE,
      startFrac: fracCursor,
      spanFrac,
    };
    angleCursor += sweep;
    fracCursor += ratio * donutSpan;
    return meta;
  });

  const handleDonutPress = ({ nativeEvent: { locationX, locationY } }: GestureResponderEvent) => {
    const dx = locationX - DONUT_CX;
    const dy = locationY - DONUT_CY;
    const radius = Math.hypot(dx, dy);
    if (radius < DONUT_INNER_R || radius > DONUT_OUTER_R) return;

    // SVG dash hit areas can cover the whole circle. Use the visible angular slices instead.
    const angle = Math.atan2(dy, dx) * 180 / Math.PI;
    const normalized = DONUT_START_ANGLE + (angle - DONUT_START_ANGLE + 360) % 360;
    const revealed = progress.value;
    const slice = slices.find(({ startAngle, sweep, startFrac, spanFrac }) =>
      normalized >= startAngle &&
      normalized < startAngle + sweep * sliceVisibility(revealed, startFrac, spanFrac),
    );
    if (slice) onToggleZone(slice.item.zone);
  };

  return (
    <View style={styles.section}>
      <Text style={styles.categoryLabel}>BALANCE</Text>
      <Text style={styles.subtitle}>
        {activeZone ? 'Tap selected zone to show all' : 'How your focus was split'}
      </Text>

      <View style={styles.donutBodyRow}>
        <Pressable
          accessible={false}
          disabled={!hasData}
          onPress={handleDonutPress}
          testID="balance-donut"
        >
          <Svg
            pointerEvents="none"
            width={DONUT_SIZE}
            height={DONUT_SIZE}
            viewBox={`0 0 ${DONUT_SIZE} ${DONUT_SIZE}`}
          >
            {hasData ? (
              slices.map((slice) => (
                <AnimatedBalanceSlice
                  key={slice.item.zone}
                  slice={slice}
                  progress={progress}
                  dimmed={activeZone !== null && activeZone !== slice.item.zone}
                />
              ))
            ) : (
              <Circle
                cx={DONUT_CX}
                cy={DONUT_CY}
                r={DONUT_MID_R}
                stroke="#E5E5EA"
                strokeWidth={DONUT_STROKE_W}
                fill="none"
              />
            )}
          </Svg>
        </Pressable>

        <View style={styles.legendColumn}>
          {shares.map((item) => {
            const isSelected = activeZone === item.zone;
            const dimmed = activeZone !== null && !isSelected;
            const clickable = hasData && item.score > 0;

            return (
              <Pressable
                key={item.zone}
                accessibilityRole="button"
                accessibilityLabel={`${item.label} ${item.pct}%`}
                accessibilityState={{ selected: isSelected }}
                disabled={!clickable}
                onPress={() => clickable && onToggleZone(item.zone)}
                style={[styles.legendRow, dimmed && styles.legendRowDimmed]}
              >
                <View style={[styles.legendDot, { backgroundColor: item.color }]} />
                <Text style={styles.legendName}>{item.label}</Text>
                <Text style={styles.legendPct}>{hasData ? `${item.pct}%` : '0%'}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 26,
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
  },
  donutBodyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 22,
    marginTop: 22,
  },
  legendColumn: {
    flex: 1,
    gap: 14,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  legendRowDimmed: {
    opacity: 0.32,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    flexShrink: 0,
  },
  legendName: {
    ...insightsRounded('semibold'),
    fontSize: 16,
    color: '#1C1C1E',
    flex: 1,
    includeFontPadding: false,
  },
  legendPct: {
    ...insightsRounded('semibold'),
    fontSize: 15.5,
    color: '#8E8E93',
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
  },
});
