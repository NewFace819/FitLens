/**
 * EnergyCard — Gentler Streak-styled Monthly Energy Donut & Full-Width Food Equivalents Band.
 *
 * Scroll-Once Animation:
 * - Donut slices grow clockwise sequentially around the ring.
 * - Activity legend rows fade/slide in as their slice sweeps past.
 * - While the donut sweeps, food icons pop in across the full-width pink band in a smooth wave.
 */
import React, { useEffect, useRef } from 'react';
import { Image, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { DurationActivityIcon } from './DurationActivityIcon';
import { insightsRounded, insightsText } from './insights-fonts';
import type { EnergyBreakdown, EnergyMixItem, FoodKey } from './monthly-recap-model';
import { IS_JEST_ENV } from './useCountUp';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const FOOD_ICONS: Record<FoodKey, ImageSourcePropType> = {
  pizza: require('./assets/foods/pizza.png'),
  burger: require('./assets/foods/burger.png'),
  donut: require('./assets/foods/donut.png'),
  croissant: require('./assets/foods/croissant.png'),
  avocado: require('./assets/foods/avocado.png'),
  banana: require('./assets/foods/banana.png'),
  apple: require('./assets/foods/apple.png'),
  egg: require('./assets/foods/egg.png'),
  noodles: require('./assets/foods/noodles.png'),
  sushi: require('./assets/foods/sushi.png'),
  fries: require('./assets/foods/fries.png'),
  taco: require('./assets/foods/taco.png'),
  ice_cream: require('./assets/foods/ice_cream.png'),
  chocolate: require('./assets/foods/chocolate.png'),
  boba: require('./assets/foods/boba.png'),
  pancakes: require('./assets/foods/pancakes.png'),
};

const DONUT_SIZE = 152;
const DONUT_CX = DONUT_SIZE / 2;
const DONUT_CY = DONUT_SIZE / 2;
const DONUT_OUTER_R = 74;
const DONUT_INNER_R = 37;
const DONUT_STROKE_W = DONUT_OUTER_R - DONUT_INNER_R;
const DONUT_MID_R = (DONUT_OUTER_R + DONUT_INNER_R) / 2;
const DONUT_CIRCUMFERENCE = 2 * Math.PI * DONUT_MID_R;

type SliceMeta = {
  item: EnergyMixItem;
  startAngle: number;
  sliceLen: number;
  startFrac: number;
  spanFrac: number;
};

function AnimatedDonutSlice({
  slice,
  progress,
}: {
  slice: SliceMeta;
  progress: SharedValue<number>;
}) {
  const animatedProps = useAnimatedProps(() => {
    const raw = Math.max(
      0,
      Math.min(1, (progress.value - slice.startFrac) / Math.max(0.05, slice.spanFrac)),
    );
    const eased = 1 - Math.pow(1 - raw, 2);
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

function AnimatedLegendRow({
  item,
  appearAt,
  progress,
}: {
  item: EnergyMixItem;
  appearAt: number;
  progress: SharedValue<number>;
}) {
  const rowStyle = useAnimatedStyle(() => {
    const raw = Math.max(0, Math.min(1, (progress.value - appearAt) / 0.24));
    const eased = 1 - Math.pow(1 - raw, 3);
    return {
      opacity: eased,
      transform: [{ translateX: (1 - eased) * 12 }],
    };
  });

  return (
    <Animated.View
      style={[styles.legendRow, rowStyle]}
      accessibilityLabel={`${item.label}: ${item.kcal.toLocaleString('en-US')} kcal, ${item.percentage}%`}
    >
      <View style={[styles.legendDot, { backgroundColor: item.color }]} />
      <View style={styles.legendIconWrap}>
        <DurationActivityIcon kind={item.kind} />
      </View>
      <Text style={styles.legendText} numberOfLines={1}>
        <Text style={styles.legendValueText}>
          {`${item.kcal.toLocaleString('en-US')}\u00A0kcal`}
        </Text>
        <Text style={styles.legendPctText}>{` · ${item.percentage}%`}</Text>
      </Text>
    </Animated.View>
  );
}

function AnimatedFoodCell({
  foodKey,
  appearAt,
  progress,
}: {
  foodKey: FoodKey;
  appearAt: number;
  progress: SharedValue<number>;
}) {
  const cellStyle = useAnimatedStyle(() => {
    const raw = Math.max(0, Math.min(1, (progress.value - appearAt) / 0.24));
    const pop =
      raw >= 1
        ? 1
        : raw <= 0
          ? 0.01
          : 1 - Math.pow(1 - raw, 3) + Math.sin(raw * Math.PI) * 0.14;
    return {
      opacity: raw <= 0 ? 0 : Math.min(1, raw * 1.4),
      transform: [{ scale: pop }],
    };
  });

  return (
    <Animated.View style={[styles.foodCell, cellStyle]}>
      <Image source={FOOD_ICONS[foodKey]} style={styles.foodIcon} resizeMode="contain" />
    </Animated.View>
  );
}

export function EnergyCard({
  energy,
  visible = true,
}: {
  energy: EnergyBreakdown;
  visible?: boolean;
}) {
  const progress = useSharedValue(IS_JEST_ENV ? 1 : 0);
  const startedRef = useRef<boolean>(IS_JEST_ENV);

  useEffect(() => {
    if (visible && !startedRef.current) {
      startedRef.current = true;
      progress.value = withTiming(1, {
        duration: 1650,
        easing: Easing.linear,
      });
    }
  }, [visible, progress]);

  const foodItems =
    energy.foodItems.length > 0 ? energy.foodItems : [energy.primaryFood.key];

  const totalSliceKcal =
    energy.items.reduce((s, it) => s + it.kcal, 0) || energy.totalKcal || 1;
  let angleCursor = -155;
  let fracCursor = 0;
  const donutSpan = 0.78;
  const sliceMetas: SliceMeta[] = energy.items.map((it) => {
    const ratio = it.kcal / totalSliceKcal;
    const sweep = ratio * 360;
    const spanFrac = Math.max(0.06, ratio * donutSpan);
    const meta: SliceMeta = {
      item: it,
      startAngle: angleCursor,
      sliceLen: Math.max(2, ratio * DONUT_CIRCUMFERENCE + (energy.items.length > 1 ? 0.8 : -0.5)),
      startFrac: fracCursor,
      spanFrac,
    };
    angleCursor += sweep;
    fracCursor += ratio * donutSpan;
    return meta;
  });

  const maxFoodIdx = Math.max(1, foodItems.length - 1);

  return (
    <View style={styles.container} accessible accessibilityRole="summary">
      {/* White Top Block — ENERGY + Donut Chart */}
      <View style={styles.energySection}>
        <Text style={styles.categoryLabel}>ENERGY</Text>
        <Text style={styles.subtitle}>You&apos;ve burned</Text>

        <View style={styles.heroRow}>
          {energy.previousComparison && energy.previousComparison.direction !== 'same' ? (
            <View
              style={[
                styles.trendBadgeCircle,
                energy.previousComparison.direction === 'down'
                  ? styles.trendBadgeDown
                  : styles.trendBadgeUp,
              ]}
            >
              <Svg width={22} height={22} viewBox="0 0 24 24">
                <Path
                  d={
                    energy.previousComparison.direction === 'down'
                      ? 'M 6 9.5 L 12 15.5 L 18 9.5'
                      : 'M 6 14.5 L 12 8.5 L 18 14.5'
                  }
                  stroke={
                    energy.previousComparison.direction === 'down' ? '#E14445' : '#2CD58E'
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
            {energy.totalKcal.toLocaleString('en-US')}
            <Text style={styles.heroUnit}> kcal</Text>
          </Text>
        </View>

        {energy.previousComparison ? (
          <Text style={styles.comparisonText}>{energy.previousComparison.label}</Text>
        ) : null}

        {sliceMetas.length > 0 ? (
          <View style={styles.donutBodyRow}>
            <Svg
              width={DONUT_SIZE}
              height={DONUT_SIZE}
              viewBox={`0 0 ${DONUT_SIZE} ${DONUT_SIZE}`}
            >
              {sliceMetas.map((slice) => (
                <AnimatedDonutSlice
                  key={slice.item.kind}
                  slice={slice}
                  progress={progress}
                />
              ))}
            </Svg>

            <View style={styles.legendColumn}>
              {sliceMetas.map((slice) => (
                <AnimatedLegendRow
                  key={slice.item.kind}
                  item={slice.item}
                  appearAt={slice.startFrac * 0.85}
                  progress={progress}
                />
              ))}
            </View>
          </View>
        ) : null}
      </View>

      {/* Edge-to-edge Full-Width Pink Food Equivalents Band */}
      <View style={styles.foodBand}>
        <Text style={styles.foodEyebrow}>THAT&apos;S ABOUT</Text>

        <View style={styles.foodGrid}>
          {foodItems.map((key, idx) => (
            <AnimatedFoodCell
              key={`${key}-${idx}`}
              foodKey={key}
              appearAt={0.08 + (idx / maxFoodIdx) * 0.68}
              progress={progress}
            />
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#FFFFFF',
  },
  energySection: {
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
  donutBodyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
    marginTop: 22,
  },
  legendColumn: {
    flex: 1,
    gap: 11,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    flexShrink: 0,
  },
  legendIconWrap: {
    width: 22,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  legendText: {
    flexShrink: 1,
    includeFontPadding: false,
  },
  legendValueText: {
    ...insightsRounded('semibold'),
    fontSize: 14.5,
    color: '#1C1C1E',
    fontVariant: ['tabular-nums'],
  },
  legendPctText: {
    ...insightsText('regular'),
    fontSize: 14,
    color: '#8E8E93',
    fontVariant: ['tabular-nums'],
  },
  foodBand: {
    width: '100%',
    backgroundColor: '#FB7E96',
    paddingHorizontal: 18,
    paddingTop: 22,
    paddingBottom: 26,
  },
  foodEyebrow: {
    ...insightsText('regular'),
    fontSize: 13.5,
    letterSpacing: 0.4,
    color: 'rgba(255, 255, 255, 0.94)',
    textTransform: 'uppercase',
    includeFontPadding: false,
    marginBottom: 14,
  },
  foodGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  foodCell: {
    width: '12.5%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 5,
  },
  foodIcon: {
    width: 34,
    height: 34,
  },
});
