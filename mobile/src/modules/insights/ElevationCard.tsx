/**
 * ElevationCard — Gentler Streak-styled Monthly Elevation Climb.
 *
 * Scroll-Once Animation:
 * - Hero elevation (`m`) counts up smoothly.
 * - Foreground stacked mountain & distant grey background mountain slide upward from the bottom edge
 *   with subtle parallax depth (`overflow: 'hidden'`).
 * - Stair-stepped legend rows glide in along the ridge slope once the peak settles.
 */
import React, { useEffect, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { ClipPath, Defs, G, Path, Rect } from 'react-native-svg';
import { DurationActivityIcon } from './DurationActivityIcon';
import { insightsRounded, insightsText } from './insights-fonts';
import type { ElevationBreakdown, ElevationMixItem } from './monthly-recap-model';
import { IS_JEST_ENV, RECAP_EASE_OUT } from './useCountUp';

const VB_W = 375;
const VB_H = 216;
const PEAK_TOP_Y = 2;
const MOUNTAIN_H = VB_H - PEAK_TOP_Y;

// Exact silhouette matching gentler_monthly_card_06_elevation_climb (left shoulder + rounded summit + 45-deg ridge)
const MAIN_MOUNTAIN_PATH = [
  'M 0 38',
  'L 20 19 Q 23 16 26 18',
  'L 29 20 Q 31 21 33 19',
  'L 47 5 Q 51 1 55 5',
  'L 65 16 Q 67 18 69 16',
  'L 71 13 Q 74 10 77 13',
  `L 278 ${VB_H}`,
  `L 0 ${VB_H}`,
  'Z',
].join(' ');

// Subtle pale grey background ridge tucked into bottom-right corner
const BACK_MOUNTAIN_PATH = [
  `M 242 ${VB_H}`,
  'L 252 204',
  'L 268 208',
  'L 296 176 Q 299 173 302 176',
  'L 318 190',
  `L ${VB_W} 142`,
  `L ${VB_W} ${VB_H}`,
  'Z',
].join(' ');

function AnimatedLegendRow({
  item,
  topPos,
  leftPct,
  appearAt,
  legendProgress,
}: {
  item: ElevationMixItem;
  topPos: number;
  leftPct: number;
  appearAt: number;
  legendProgress: SharedValue<number>;
}) {
  const rowStyle = useAnimatedStyle(() => {
    const raw = Math.max(0, Math.min(1, (legendProgress.value - appearAt) / 0.35));
    const eased = 1 - Math.pow(1 - raw, 3);
    return {
      opacity: eased,
      transform: [{ translateX: (1 - eased) * 18 }],
    };
  });

  return (
    <Animated.View
      style={[
        styles.legendFloatingRow,
        {
          top: topPos,
          left: `${leftPct}%`,
        },
        rowStyle,
      ]}
    >
      <View style={[styles.legendDot, { backgroundColor: item.color }]} />
      <View style={styles.legendIconWrap}>
        <DurationActivityIcon kind={item.kind} size={16} color="#1C1C1E" />
      </View>
      <Text style={styles.legendText} numberOfLines={1}>
        <Text style={styles.legendVal}>
          {`${Math.round(item.elevationM).toLocaleString('en-US')}\u00A0m`}
        </Text>
        <Text style={styles.legendPct}>{` · ${item.percentage}%`}</Text>
      </Text>
    </Animated.View>
  );
}

export function ElevationCard({
  elevation,
  visible = true,
}: {
  elevation: ElevationBreakdown;
  visible?: boolean;
}) {
  const riseProgress = useSharedValue(IS_JEST_ENV ? 1 : 0);
  const legendProgress = useSharedValue(IS_JEST_ENV ? 1 : 0);
  const startedRef = useRef<boolean>(IS_JEST_ENV);

  useEffect(() => {
    if (visible && !startedRef.current) {
      startedRef.current = true;
      riseProgress.value = withTiming(1, {
        duration: 1050,
        easing: RECAP_EASE_OUT,
      });
      legendProgress.value = withTiming(1, {
        duration: 1450,
        easing: Easing.linear,
      });
    }
  }, [visible, riseProgress, legendProgress]);

  const mainMountainStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - riseProgress.value) * VB_H }],
  }));

  const backMountainStyle = useAnimatedStyle(() => {
    const delayed = Math.max(0, Math.min(1, (legendProgress.value - 0.1) / 0.72));
    const eased = 1 - Math.pow(1 - delayed, 3);
    return {
      transform: [{ translateY: (1 - eased) * 110 }],
    };
  });

  // Compute vertical stacked band slices inside [PEAK_TOP_Y .. VB_H] matching items order
  const totalM = elevation.totalM || 1;
  const visibleItems = elevation.items.slice(0, 4);
  const bands: Array<{ kind: string; color: string; y: number; h: number }> = [];
  let cursorY = PEAK_TOP_Y;

  visibleItems.forEach((it, idx) => {
    const isLast = idx === visibleItems.length - 1;
    const rawH = (it.elevationM / totalM) * MOUNTAIN_H;
    const bandH = isLast
      ? Math.max(4, VB_H - cursorY)
      : Math.max(6, Math.min(VB_H - cursorY - (visibleItems.length - 1 - idx) * 6, rawH));
    bands.push({
      kind: it.kind,
      color: it.color,
      y: cursorY,
      h: bandH + 0.5,
    });
    cursorY += bandH;
  });

  // Stair-stepped diagonal positions hugging the right 45-deg ridge cleanly
  const baseTop = visibleItems.length >= 4 ? 42 : 52;
  const rowStepY = visibleItems.length >= 4 ? 27 : 31;
  const baseLeftPct = visibleItems.length >= 4 ? 38.5 : 39.5;
  const rowStepLeftPct = visibleItems.length >= 4 ? 6.2 : 7.0;

  return (
    <View style={styles.section} accessible accessibilityRole="summary">
      <View style={styles.headerPadded}>
        <Text style={styles.categoryLabel}>ELEVATION</Text>
        <Text style={styles.subtitle}>You&apos;ve climbed</Text>

        <View style={styles.heroRow}>
          {elevation.previousComparison && elevation.previousComparison.direction !== 'same' ? (
            <View
              style={[
                styles.trendBadgeCircle,
                elevation.previousComparison.direction === 'down'
                  ? styles.trendBadgeDown
                  : styles.trendBadgeUp,
              ]}
            >
              <Svg width={22} height={22} viewBox="0 0 24 24">
                <Path
                  d={
                    elevation.previousComparison.direction === 'down'
                      ? 'M 6 9.5 L 12 15.5 L 18 9.5'
                      : 'M 6 14.5 L 12 8.5 L 18 14.5'
                  }
                  stroke={
                    elevation.previousComparison.direction === 'down' ? '#E14445' : '#2CD58E'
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
            {Math.round(elevation.totalM).toLocaleString('en-US')}
            <Text style={styles.heroUnit}> m</Text>
          </Text>
        </View>

        {elevation.previousComparison ? (
          <Text style={styles.comparisonText}>{elevation.previousComparison.label}</Text>
        ) : null}
      </View>

      {/* Edge-to-edge full-width mountain graphic + floating diagonal legend */}
      <View style={styles.mountainStage}>
        <Animated.View
          style={[StyleSheet.absoluteFill, backMountainStyle]}
          pointerEvents="none"
          aria-hidden={true}
        >
          <Svg
            width="100%"
            height={VB_H}
            viewBox={`0 0 ${VB_W} ${VB_H}`}
            preserveAspectRatio="none"
          >
            <Path d={BACK_MOUNTAIN_PATH} fill="#F1F1F5" />
          </Svg>
        </Animated.View>

        <Animated.View
          style={[StyleSheet.absoluteFill, mainMountainStyle]}
          pointerEvents="none"
          aria-hidden={true}
        >
          <Svg
            width="100%"
            height={VB_H}
            viewBox={`0 0 ${VB_W} ${VB_H}`}
            preserveAspectRatio="none"
          >
            <Defs>
              <ClipPath id="elevMountainClip">
                <Path d={MAIN_MOUNTAIN_PATH} />
              </ClipPath>
            </Defs>

            <G clipPath="url(#elevMountainClip)">
              {bands.map((b) => (
                <Rect
                  key={`band-${b.kind}`}
                  x={0}
                  y={b.y}
                  width={VB_W}
                  height={b.h}
                  fill={b.color}
                />
              ))}
            </G>
          </Svg>
        </Animated.View>

        {/* Stair-stepped legend floating along the descending mountain ridge */}
        <View style={styles.legendOverlay} pointerEvents="none">
          {visibleItems.map((it, idx) => (
            <AnimatedLegendRow
              key={it.kind}
              item={it}
              topPos={baseTop + idx * rowStepY}
              leftPct={baseLeftPct + idx * rowStepLeftPct}
              appearAt={0.34 + idx * 0.11}
              legendProgress={legendProgress}
            />
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    backgroundColor: '#FFFFFF',
    paddingTop: 22,
    paddingBottom: 0,
  },
  headerPadded: {
    paddingHorizontal: 20,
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
  mountainStage: {
    position: 'relative',
    width: '100%',
    height: VB_H,
    marginTop: 2,
    overflow: 'hidden',
  },
  legendOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  legendFloatingRow: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendIconWrap: {
    width: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  legendText: {
    includeFontPadding: false,
  },
  legendVal: {
    ...insightsRounded('semibold'),
    fontSize: 15,
    color: '#1C1C1E',
    fontVariant: ['tabular-nums'],
  },
  legendPct: {
    ...insightsText('regular'),
    fontSize: 14.5,
    color: '#8E8E93',
    fontVariant: ['tabular-nums'],
  },
});
