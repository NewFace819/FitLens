/**
 * StrengthCard — Gentler Streak-styled Monthly Strength Summary & Exercise Progression Chart.
 *
 * Visual Hierarchy:
 * 1. Hero Volume + prior-month comparison matching DURATION's typography & rhythm.
 * 2. Clean open typography pair for Total Sets & Total Reps (no boxes).
 * 3. Edge-to-edge straight-line progression chart (3-5 representative chronological sessions
 *    of the top-gaining exercise, day-proportional X with min/max bounds and relative Y contrast).
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  ClipPath,
  Defs,
  G,
  LinearGradient,
  Path,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import { insightsRounded, insightsText } from './insights-fonts';
import type { ExerciseProgression, ProgressionNode, StrengthBreakdown } from './monthly-recap-model';
import { IS_JEST_ENV, RECAP_EASE_OUT } from './useCountUp';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedRect = Animated.createAnimatedComponent(Rect);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedG = Animated.createAnimatedComponent(G);

const VB_W = 360;
const VB_H = 148;
const PLOT_TOP = 30;
const PLOT_BOTTOM = 110;
const BASELINE_Y = 120;

function buildStraightPolylinePath(pts: readonly { x: number; y: number }[]): string {
  if (pts.length === 0) return '';
  return pts
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');
}

function AnimatedProgressionVertex({
  pt,
  x,
  y,
  highlight,
  appearAt,
  drawProgress,
}: {
  pt: ProgressionNode;
  x: number;
  y: number;
  highlight: boolean;
  appearAt: number;
  drawProgress: SharedValue<number>;
}) {
  const targetDotR = highlight ? 6.5 : 5;

  const haloProps = useAnimatedProps(() => {
    const raw = Math.max(0, Math.min(1, (drawProgress.value - Math.max(0.75, appearAt)) / 0.25));
    return {
      r: raw * 12,
      opacity: raw,
    };
  });

  const dotProps = useAnimatedProps(() => {
    const raw = Math.max(0, Math.min(1, (drawProgress.value - appearAt) / 0.18));
    const pop =
      raw >= 1 ? 1 : raw <= 0 ? 0.001 : 1 - Math.pow(1 - raw, 3) + Math.sin(raw * Math.PI) * 0.22;
    return {
      r: targetDotR * pop,
      opacity: raw <= 0 ? 0 : 1,
    };
  });

  const labelProps = useAnimatedProps(() => {
    const raw = Math.max(0, Math.min(1, (drawProgress.value - appearAt) / 0.2));
    return {
      opacity: 1 - Math.pow(1 - raw, 2),
    };
  });

  return (
    <React.Fragment>
      {highlight ? (
        <AnimatedCircle
          cx={x}
          cy={y}
          fill="rgba(111, 165, 254, 0.2)"
          animatedProps={haloProps}
        />
      ) : null}
      <AnimatedCircle
        cx={x}
        cy={y}
        fill={highlight ? '#6FA5FE' : '#FFFFFF'}
        stroke={highlight ? '#FFFFFF' : '#6FA5FE'}
        strokeWidth={highlight ? 2.2 : 2.8}
        animatedProps={dotProps}
      />
      <AnimatedG animatedProps={labelProps}>
        <SvgText
          x={x}
          y={Math.max(14, y - 13)}
          textAnchor="middle"
          fontSize={highlight ? 13 : 11.5}
          fontFamily="SFProRounded-Bold"
          fill={highlight ? '#1D4ED8' : '#4B5563'}
        >
          {pt.valueLabel}
        </SvgText>
        <SvgText
          x={x}
          y={138}
          textAnchor="middle"
          fontSize={11}
          fontFamily="SFProText-Regular"
          fill={highlight ? '#1C1C1E' : '#8E8E93'}
        >
          {pt.dateLabel}
        </SvgText>
      </AnimatedG>
    </React.Fragment>
  );
}

function ProgressionChart({
  progression,
  visible,
  onOpenWorkoutRecap,
}: {
  progression: ExerciseProgression;
  visible: boolean;
  onOpenWorkoutRecap?: (historyId: string) => void;
}) {
  const [selectedIdx, setSelectedIdx] = useState<number>(progression.points.length - 1);
  const drawProgress = useSharedValue(IS_JEST_ENV ? 1 : 0);
  const startedRef = useRef<boolean>(IS_JEST_ENV);

  useEffect(() => {
    if (visible && !startedRef.current) {
      startedRef.current = true;
      drawProgress.value = withDelay(
        160,
        withTiming(1, { duration: 1450, easing: RECAP_EASE_OUT }),
      );
    }
  }, [visible, drawProgress]);

  const coords = useMemo(
    () =>
      progression.points.map((pt) => ({
        pt,
        x: pt.xRatio * VB_W,
        y: PLOT_TOP + (1 - pt.yRatio) * (PLOT_BOTTOM - PLOT_TOP),
      })),
    [progression.points],
  );

  const lineMetrics = useMemo(() => {
    const cumLens: number[] = [0];
    let total = 0;
    for (let i = 1; i < coords.length; i++) {
      const dx = coords[i].x - coords[i - 1].x;
      const dy = coords[i].y - coords[i - 1].y;
      total += Math.hypot(dx, dy);
      cumLens.push(total);
    }
    const safeTotal = Math.max(1, total);
    const thresholds = cumLens.map((c) => Math.max(0, (c / safeTotal) * 0.84));
    const xs = coords.map((c) => c.x);
    return { totalLen: safeTotal, thresholds, xs };
  }, [coords]);

  const linePath = useMemo(() => buildStraightPolylinePath(coords), [coords]);
  const areaPath = useMemo(() => {
    if (coords.length < 2) return '';
    const first = coords[0];
    const last = coords[coords.length - 1];
    return `${linePath} L ${last.x.toFixed(1)} ${BASELINE_Y} L ${first.x.toFixed(1)} ${BASELINE_Y} Z`;
  }, [coords, linePath]);

  const lineAnimatedProps = useAnimatedProps(() => ({
    strokeDashoffset: lineMetrics.totalLen * (1 - drawProgress.value),
  }));

  const areaClipProps = useAnimatedProps(() => {
    const firstX = lineMetrics.xs[0] ?? 0;
    const lastX = lineMetrics.xs[lineMetrics.xs.length - 1] ?? VB_W;
    const width = firstX + (lastX - firstX) * drawProgress.value + 2;
    return {
      width: Math.max(0, width),
    };
  });

  const deltaPillStyle = useAnimatedStyle(() => {
    const raw = Math.max(0, Math.min(1, (drawProgress.value - 0.68) / 0.32));
    return {
      opacity: raw,
      transform: [{ scale: 0.86 + 0.14 * raw }],
    };
  });

  const activePoint = progression.points[selectedIdx] ?? progression.points[progression.points.length - 1];

  return (
    <View style={styles.progressionSection}>
      <View style={styles.progressionHeader}>
        <View style={styles.progressionTitleCol}>
          <Text style={styles.progressionEyebrow}>MOST PROGRESSED</Text>
          <Text style={styles.progressionExerciseName} numberOfLines={1}>
            {progression.exerciseName}
          </Text>
        </View>

        <Animated.View
          style={[
            styles.deltaPill,
            progression.isPositive ? styles.deltaPillPositive : styles.deltaPillNeutral,
            deltaPillStyle,
          ]}
        >
          <Text
            style={[
              styles.deltaPillText,
              progression.isPositive ? styles.deltaTextPositive : styles.deltaTextNeutral,
            ]}
          >
            {progression.isPositive ? `↑ ${progression.deltaLabel}` : progression.deltaLabel}
          </Text>
        </Animated.View>
      </View>

      <View style={styles.svgWrap}>
        <Svg width="100%" height={148} viewBox={`0 0 ${VB_W} ${VB_H}`}>
          <Defs>
            <LinearGradient id="strengthFillGrad" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor="#6FA5FE" stopOpacity="0.24" />
              <Stop offset="100%" stopColor="#6FA5FE" stopOpacity="0.0" />
            </LinearGradient>
            <ClipPath id="strengthAreaRevealClip">
              <AnimatedRect x={0} y={0} height={VB_H} animatedProps={areaClipProps} />
            </ClipPath>
          </Defs>

          {areaPath ? (
            <G clipPath="url(#strengthAreaRevealClip)">
              <Path d={areaPath} fill="url(#strengthFillGrad)" />
            </G>
          ) : null}
          {linePath ? (
            <AnimatedPath
              d={linePath}
              stroke="#6FA5FE"
              strokeWidth={3.6}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={[lineMetrics.totalLen, lineMetrics.totalLen]}
              fill="none"
              animatedProps={lineAnimatedProps}
            />
          ) : null}

          {coords.map(({ pt, x, y }, idx) => {
            const isSelected = idx === selectedIdx;
            const isLast = idx === coords.length - 1;
            const highlight = isSelected || (selectedIdx >= coords.length && isLast);
            return (
              <AnimatedProgressionVertex
                key={`${pt.dateKey}-${idx}`}
                pt={pt}
                x={x}
                y={y}
                highlight={highlight}
                appearAt={lineMetrics.thresholds[idx] ?? 0}
                drawProgress={drawProgress}
              />
            );
          })}
        </Svg>

        {/* Tappable hit zones aligned horizontally over each plotted point */}
        <View style={styles.hitOverlayRow} pointerEvents="box-none">
          {coords.map(({ pt, x }, idx) => (
            <Pressable
              key={`hit-${pt.dateKey}-${idx}`}
              accessibilityRole="button"
              accessibilityLabel={`${progression.exerciseName} on ${pt.dateLabel}: ${pt.valueLabel}`}
              onPress={() => setSelectedIdx(idx)}
              style={[
                styles.pointHitZone,
                { left: `${Math.max(0, ((x - 28) / VB_W) * 100)}%` },
              ]}
            />
          ))}
        </View>
      </View>

      {/* Selected session readout (date is already shown under each vertex) + Recap link */}
      {activePoint ? (
        <View style={styles.selectedFooterRow}>
          <Text style={styles.selectedSessionMeta}>
            {`${activePoint.valueLabel} × ${activePoint.reps} · ${activePoint.setsCount} set${activePoint.setsCount !== 1 ? 's' : ''}`}
          </Text>
          {onOpenWorkoutRecap ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Open workout from ${activePoint.dateLabel}`}
              hitSlop={8}
              onPress={() => onOpenWorkoutRecap(activePoint.historyId)}
            >
              <Text style={styles.openSessionLink}>Recap ›</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

export function StrengthCard({
  strength,
  visible = true,
  onOpenWorkoutRecap,
}: {
  strength: StrengthBreakdown;
  visible?: boolean;
  onOpenWorkoutRecap?: (historyId: string) => void;
}) {
  return (
    <View style={styles.section} accessible accessibilityRole="summary">
      <View style={styles.headerPadded}>
        {/* Gentler Streak Header */}
        <Text style={styles.categoryLabel}>STRENGTH</Text>
        <Text style={styles.subtitle}>Across your workouts you lifted</Text>

        <View style={styles.heroRow}>
          {strength.previousComparison &&
            strength.previousComparison.direction !== 'same' && (
              <View
                style={[
                  styles.trendBadgeCircle,
                  strength.previousComparison.direction === 'down'
                    ? styles.trendBadgeDown
                    : styles.trendBadgeUp,
                ]}
              >
                <Svg width={22} height={22} viewBox="0 0 24 24">
                  <Path
                    d={
                      strength.previousComparison.direction === 'down'
                        ? 'M 6 9.5 L 12 15.5 L 18 9.5'
                        : 'M 6 14.5 L 12 8.5 L 18 14.5'
                    }
                    stroke={
                      strength.previousComparison.direction === 'down'
                        ? '#E14445'
                        : '#2CD58E'
                    }
                    strokeWidth={3.4}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    fill="none"
                  />
                </Svg>
              </View>
            )}

          {strength.totalVolumeKg > 0 ? (
            <Text style={styles.heroNumber} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.78}>
              {strength.totalVolumeKg.toLocaleString('en-US')}
              <Text style={styles.heroUnit}> kg</Text>
            </Text>
          ) : (
            <Text style={styles.heroNumber}>
              {strength.totalSets}
              <Text style={styles.heroUnit}> sets</Text>
            </Text>
          )}
        </View>

        {strength.previousComparison ? (
          <Text style={styles.comparisonText}>{strength.previousComparison.label}</Text>
        ) : null}

        <View style={styles.totalsRow}>
          {strength.totalVolumeKg > 0 ? (
            <View style={styles.totalStat}>
              <Text style={styles.totalStatValue}>
                {strength.totalSets.toLocaleString('en-US')}
              </Text>
              <Text style={styles.totalStatLabel}>Total sets</Text>
            </View>
          ) : null}
          <View style={styles.totalStat}>
            <Text style={styles.totalStatValue}>
              {strength.totalReps.toLocaleString('en-US')}
            </Text>
            <Text style={styles.totalStatLabel}>Total reps</Text>
          </View>
        </View>
      </View>

      {/* Core Progression Chart — edge-to-edge on pure white */}
      {strength.progression ? (
        <ProgressionChart
          progression={strength.progression}
          visible={visible}
          onOpenWorkoutRecap={onOpenWorkoutRecap}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    backgroundColor: '#FFFFFF',
    paddingTop: 22,
    paddingBottom: 24,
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
    marginBottom: 8,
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
    fontSize: 32,
    letterSpacing: -0.4,
    color: '#000000',
  },
  comparisonText: {
    ...insightsText('regular'),
    fontSize: 15.5,
    color: '#88888A',
    includeFontPadding: false,
  },
  totalsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 44,
    marginTop: 18,
    marginBottom: 24,
  },
  totalStat: {
    gap: 2,
  },
  totalStatValue: {
    ...insightsRounded('semibold'),
    fontSize: 24,
    lineHeight: 28,
    letterSpacing: -0.4,
    color: '#1C1C1E',
    includeFontPadding: false,
    fontVariant: ['tabular-nums'],
  },
  totalStatLabel: {
    ...insightsText('regular'),
    fontSize: 13,
    color: '#8E8E93',
    includeFontPadding: false,
  },
  progressionSection: {
    marginTop: 2,
  },
  progressionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    gap: 10,
    marginBottom: 8,
  },
  progressionTitleCol: {
    flex: 1,
    gap: 2,
  },
  progressionEyebrow: {
    ...insightsText('regular'),
    fontSize: 11.5,
    letterSpacing: 0.5,
    color: '#88888A',
  },
  progressionExerciseName: {
    ...insightsRounded('bold'),
    fontSize: 20,
    color: '#000000',
    letterSpacing: -0.3,
  },
  deltaPill: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
  },
  deltaPillPositive: {
    backgroundColor: '#E8F8F0',
  },
  deltaPillNeutral: {
    backgroundColor: '#EAF1FF',
  },
  deltaPillText: {
    ...insightsRounded('bold'),
    fontSize: 13.5,
  },
  deltaTextPositive: {
    color: '#178A52',
  },
  deltaTextNeutral: {
    color: '#3B7DDD',
  },
  svgWrap: {
    position: 'relative',
    width: '100%',
  },
  hitOverlayRow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  pointHitZone: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 56,
  },
  selectedFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginTop: 8,
    gap: 8,
  },
  selectedSessionMeta: {
    ...insightsText('regular'),
    fontSize: 13,
    color: '#88888A',
    flex: 1,
  },
  openSessionLink: {
    ...insightsRounded('semibold'),
    fontSize: 13.5,
    color: '#3B7DDD',
  },
});
