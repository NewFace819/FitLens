/**
 * DistanceCard — Gentler Streak-styled Monthly Distance & Concentric Stadium Track.
 *
 * Scroll-Once Animation:
 * - Hero `km` counts smoothly upward.
 * - Concentric colored stadium track lanes race clockwise from 12 o'clock sequentially
 *   from outer lane inward, synced with each lane's icon & km badge.
 */
import React, { useEffect, useRef, useState } from 'react';
import { type LayoutChangeEvent, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { DurationActivityIcon } from './DurationActivityIcon';
import { insightsRounded, insightsText } from './insights-fonts';
import type { DistanceBreakdown, DistanceMixItem } from './monthly-recap-model';
import { IS_JEST_ENV } from './useCountUp';

const AnimatedPath = Animated.createAnimatedComponent(Path);

function buildClockwiseStadiumPath(
  cx: number,
  cy: number,
  straightHalf: number,
  r: number,
): string {
  const rightX = cx + straightHalf;
  const leftX = cx - straightHalf;
  const topY = cy - r;
  const botY = cy + r;
  return [
    `M ${cx.toFixed(2)} ${topY.toFixed(2)}`,
    `L ${rightX.toFixed(2)} ${topY.toFixed(2)}`,
    `A ${r.toFixed(2)} ${r.toFixed(2)} 0 0 1 ${rightX.toFixed(2)} ${botY.toFixed(2)}`,
    `L ${leftX.toFixed(2)} ${botY.toFixed(2)}`,
    `A ${r.toFixed(2)} ${r.toFixed(2)} 0 0 1 ${leftX.toFixed(2)} ${topY.toFixed(2)}`,
    'Z',
  ].join(' ');
}

function formatLaneKm(km: number): string {
  return km >= 10 ? `${Math.round(km)} km` : `${km.toFixed(1)} km`;
}

const TRACK_BG_SHADES = ['#D5D6DE', '#E4E5EC', '#EFF0F5', '#F5F6FA'] as const;

type LaneSpec = {
  item: DistanceMixItem;
  idx: number;
  r: number;
  perimeter: number;
  filledLen: number;
  topY: number;
  d: string;
  trackShade: string;
  startFrac: number;
  spanFrac: number;
};

function AnimatedStadiumLane({
  spec,
  laneStroke,
  progress,
}: {
  spec: LaneSpec;
  laneStroke: number;
  progress: SharedValue<number>;
}) {
  const animatedProps = useAnimatedProps(() => {
    const raw = Math.max(
      0,
      Math.min(1, (progress.value - spec.startFrac) / Math.max(0.05, spec.spanFrac)),
    );
    const eased = 1 - Math.pow(1 - raw, 3);
    return {
      strokeDashoffset: spec.filledLen * (1 - eased),
      opacity: raw <= 0 ? 0 : 1,
    };
  });

  return (
    <AnimatedPath
      d={spec.d}
      stroke={spec.item.color}
      strokeWidth={laneStroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeDasharray={[spec.filledLen, spec.perimeter]}
      fill="none"
      animatedProps={animatedProps}
    />
  );
}

function AnimatedLaneLabel({
  spec,
  leftPos,
  laneStroke,
  progress,
}: {
  spec: LaneSpec;
  leftPos: number;
  laneStroke: number;
  progress: SharedValue<number>;
}) {
  const labelStyle = useAnimatedStyle(() => {
    const raw = Math.max(
      0,
      Math.min(1, (progress.value - spec.startFrac) / 0.25),
    );
    const eased = 1 - Math.pow(1 - raw, 2);
    return {
      opacity: eased,
      transform: [{ translateX: (1 - eased) * -8 }],
    };
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.laneLabelWrap,
        {
          left: leftPos,
          top: spec.topY - laneStroke / 2,
          height: laneStroke,
        },
        labelStyle,
      ]}
    >
      <DurationActivityIcon kind={spec.item.kind} size={13} color="#141416" />
      <Text style={styles.laneLabelText}>{formatLaneKm(spec.item.distanceKm)}</Text>
    </Animated.View>
  );
}

function StadiumTrackVisual({
  items,
  totalKm,
  progress,
}: {
  items: readonly DistanceMixItem[];
  totalKm: number;
  progress: SharedValue<number>;
}) {
  const [stageWidth, setStageWidth] = useState(332);
  const lanes = items.slice(0, 4);
  if (lanes.length === 0 || totalKm <= 0) return null;

  const laneCount = lanes.length;
  const laneStroke = laneCount >= 4 ? 19 : 22;
  const lanePitch = laneCount >= 4 ? 23 : 26;
  const innerR = laneCount === 1 ? 34 : laneCount === 2 ? 32 : laneCount === 3 ? 28 : 23;
  const outerR = innerR + (laneCount - 1) * lanePitch;
  const pad = laneStroke / 2 + 4;
  const totalH = Math.ceil(outerR * 2 + pad * 2);
  const cy = totalH / 2;
  const cx = stageWidth / 2;

  const usableHalfW = Math.max(outerR + 48, stageWidth / 2 - pad);
  const straightHalf = Math.max(46, usableHalfW - outerR);

  const handleLayout = (e: LayoutChangeEvent) => {
    const w = Math.floor(e.nativeEvent.layout.width);
    if (w > 200 && Math.abs(w - stageWidth) > 2) {
      setStageWidth(w);
    }
  };

  const spanFrac = laneCount <= 1 ? 0.85 : 0.52;
  const stepFrac = laneCount <= 1 ? 0 : 0.44 / (laneCount - 1);

  const laneSpecs: LaneSpec[] = lanes.map((item, idx) => {
    const r = outerR - idx * lanePitch;
    const perimeter = straightHalf * 4 + 2 * Math.PI * r;
    const share = Math.max(0.05, Math.min(0.95, item.distanceKm / totalKm));
    const minPillLen = Math.min(perimeter * 0.85, 76);
    const filledLen = Math.max(minPillLen, Math.min(perimeter * 0.94, share * perimeter));
    const topY = cy - r;
    const d = buildClockwiseStadiumPath(cx, cy, straightHalf, r);
    const trackShade = TRACK_BG_SHADES[idx] ?? TRACK_BG_SHADES[TRACK_BG_SHADES.length - 1];
    return {
      item,
      idx,
      r,
      perimeter,
      filledLen,
      topY,
      d,
      trackShade,
      startFrac: idx * stepFrac,
      spanFrac,
    };
  });

  return (
    <View style={styles.trackStage} onLayout={handleLayout}>
      <Svg width={stageWidth} height={totalH} viewBox={`0 0 ${stageWidth} ${totalH}`}>
        {laneSpecs.map((spec) => (
          <React.Fragment key={spec.item.kind}>
            <Path
              d={spec.d}
              stroke={spec.trackShade}
              strokeWidth={laneStroke}
              strokeLinejoin="round"
              fill="none"
            />
            <AnimatedStadiumLane spec={spec} laneStroke={laneStroke} progress={progress} />
          </React.Fragment>
        ))}
      </Svg>

      {/* Crisp native icon + km anchor inside the top straight start of each lane */}
      {laneSpecs.map((spec) => (
        <AnimatedLaneLabel
          key={`lbl-${spec.item.kind}`}
          spec={spec}
          leftPos={cx - laneStroke * 0.28}
          laneStroke={laneStroke}
          progress={progress}
        />
      ))}
    </View>
  );
}

export function DistanceCard({
  distance,
  visible = true,
}: {
  distance: DistanceBreakdown;
  visible?: boolean;
}) {
  const progress = useSharedValue(IS_JEST_ENV ? 1 : 0);
  const startedRef = useRef<boolean>(IS_JEST_ENV);

  useEffect(() => {
    if (visible && !startedRef.current) {
      startedRef.current = true;
      progress.value = withTiming(1, {
        duration: 1550,
        easing: Easing.linear,
      });
    }
  }, [visible, progress]);

  const numPart =
    distance.totalKm >= 10
      ? Math.round(distance.totalKm).toLocaleString('en-US')
      : distance.totalKm.toFixed(1);

  return (
    <View style={styles.section} accessible accessibilityRole="summary">
      <Text style={styles.categoryLabel}>DISTANCE</Text>
      <Text style={styles.subtitle}>You&apos;ve covered</Text>

      <View style={styles.heroRow}>
        {distance.previousComparison && distance.previousComparison.direction !== 'same' ? (
          <View
            style={[
              styles.trendBadgeCircle,
              distance.previousComparison.direction === 'down'
                ? styles.trendBadgeDown
                : styles.trendBadgeUp,
            ]}
          >
            <Svg width={22} height={22} viewBox="0 0 24 24">
              <Path
                d={
                  distance.previousComparison.direction === 'down'
                    ? 'M 6 9.5 L 12 15.5 L 18 9.5'
                    : 'M 6 14.5 L 12 8.5 L 18 14.5'
                }
                stroke={
                  distance.previousComparison.direction === 'down' ? '#E14445' : '#2CD58E'
                }
                strokeWidth={3.4}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
            </Svg>
          </View>
        ) : null}

        <Text
          style={styles.heroNumber}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.78}
        >
          {numPart}
          <Text style={styles.heroUnit}> km</Text>
        </Text>
      </View>

      {distance.previousComparison ? (
        <Text style={styles.comparisonText}>{distance.previousComparison.label}</Text>
      ) : null}

      <StadiumTrackVisual
        items={distance.items}
        totalKm={distance.totalKm}
        progress={progress}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 24,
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
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 6,
  },
  trendBadgeCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trendBadgeDown: {
    backgroundColor: '#FBEEEC',
  },
  trendBadgeUp: {
    backgroundColor: '#E8F8F0',
  },
  heroNumber: {
    ...insightsRounded('bold'),
    fontSize: 52,
    lineHeight: 58,
    letterSpacing: -1.2,
    color: '#000000',
    includeFontPadding: false,
    flexShrink: 1,
  },
  heroUnit: {
    ...insightsRounded('bold'),
    fontSize: 30,
    letterSpacing: -0.4,
    color: '#000000',
  },
  comparisonText: {
    ...insightsText('regular'),
    fontSize: 15.5,
    color: '#88888A',
    includeFontPadding: false,
  },
  trackStage: {
    position: 'relative',
    width: '100%',
    marginTop: 22,
  },
  laneLabelWrap: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  laneLabelText: {
    ...insightsRounded('bold'),
    fontSize: 12.5,
    color: '#141416',
    includeFontPadding: false,
    fontVariant: ['tabular-nums'],
  },
});
