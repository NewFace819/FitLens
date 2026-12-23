/**
 * FitLens Monthly Recap Detail Screen — OWNER: Thông.
 * Modular recap experience synthesizing Gentler Streak & Hevy designs:
 * 1. Top bar and month headline (H03)
 * 2. Active days and activity mix (G02 + G01)
 * 3. Time active breakdown (G03)
 * 4. Workout days calendar & inline day session list (H09 + H10)
 * 5. Top Exercises (H13)
 * 6. Distance & Elevation gain (GD + G06)
 * Includes recap-scoped read-only Activity detail modal.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { collectRecapPhotos, InsightPrompt, selectPhotoHighlights, type InsightsChatContext } from './InsightsChat';
import { DistanceCard } from './DistanceCard';
import { DurationActivityIcon } from './DurationActivityIcon';
import { ElevationCard } from './ElevationCard';
import { EnergyCard } from './EnergyCard';
import { insightsRounded, insightsText } from './insights-fonts';
import { MomentGlassModal, type MomentOriginState } from './MomentGlassModal';
import { MorphingActivitiesCard } from './MorphingActivitiesCard';
import { StrengthCard } from './StrengthCard';
import { formatTimeTrained, type MonthlyRecapData } from './monthly-recap-model';
import { IS_JEST_ENV } from './useCountUp';

type RecapSectionKey = 'duration' | 'energy' | 'strength' | 'distance' | 'elevation';

const RECAP_SECTION_KEYS: readonly RecapSectionKey[] = [
  'duration',
  'energy',
  'strength',
  'distance',
  'elevation',
];

function makeInitialTriggeredState(): Record<RecapSectionKey, boolean> {
  return {
    duration: IS_JEST_ENV,
    energy: IS_JEST_ENV,
    strength: IS_JEST_ENV,
    distance: IS_JEST_ENV,
    elevation: IS_JEST_ENV,
  };
}

interface MonthlyRecapDetailProps {
  recap: MonthlyRecapData;
  selectedDay: number | null;
  onSelectDay: (day: number) => void;
  onBack: () => void;
  onOpenWorkoutRecap?: (historyId: string) => void;
  sampleRecap?: boolean;
  onOpenChat?: (context: InsightsChatContext) => void;
}

export function MonthlyRecapDetail({
  recap,
  selectedDay: _selectedDay,
  onSelectDay,
  onBack,
  onOpenWorkoutRecap,
  sampleRecap = false,
  onOpenChat,
}: MonthlyRecapDetailProps) {
  const [momentModal, setMomentModal] = useState<MomentOriginState | null>(null);
  const seededRecap = recap.totalSessions > 0 && recap.calendarDays.every(day =>
    day.items.every(item => /^(?:hs-(?:seed(?:now)?|insights-)|ac-seed)\d+$/.test(item.id)),
  );
  const realPhotos = useMemo(() => collectRecapPhotos(recap, false), [recap]);
  const showSamplePhotos = sampleRecap || (seededRecap && realPhotos.length === 0);
  const photoCandidates = useMemo(
    () => showSamplePhotos ? collectRecapPhotos(recap, true) : realPhotos,
    [recap, realPhotos, showSamplePhotos],
  );
  const photoHighlights = useMemo(() => selectPhotoHighlights(photoCandidates), [photoCandidates]);
  const monthDetail = `${recap.monthName} ${recap.year}`;
  const durationChange = recap.durationBreakdown.previousComparison;
  const durationPrompt = durationChange && Math.abs(durationChange.deltaSec) >= 1800 && recap.durationBreakdown.items.length > 0
    ? 'What contributed to my training time?'
    : null;
  const [triggered, setTriggered] = useState<Record<RecapSectionKey, boolean>>(
    makeInitialTriggeredState,
  );

  const triggeredRef = useRef<Record<RecapSectionKey, boolean>>(makeInitialTriggeredState());
  const sectionLayoutsRef = useRef<Partial<Record<RecapSectionKey, { y: number; height: number }>>>(
    {},
  );
  const viewportHRef = useRef<number>(0);
  const scrollYRef = useRef<number>(0);

  const evaluateVisibility = useCallback(() => {
    const viewH = viewportHRef.current;
    if (viewH <= 0) return;
    const scrollY = scrollYRef.current;
    const scrollBottom = scrollY + viewH;
    let changed = false;
    const updates: Partial<Record<RecapSectionKey, boolean>> = {};

    for (const key of RECAP_SECTION_KEYS) {
      if (triggeredRef.current[key]) continue;
      const rect = sectionLayoutsRef.current[key];
      if (!rect || rect.height <= 0) continue;
      const visTop = Math.max(rect.y, scrollY);
      const visBottom = Math.min(rect.y + rect.height, scrollBottom);
      const visiblePx = Math.max(0, visBottom - visTop);
      // Sweet spot: trigger once ~58-60% of the card (header + start of chart) has entered view
      const minVisible = Math.min(rect.height * 0.58, viewH * 0.58);
      const minBottomDepth = rect.y + Math.min(rect.height * 0.60, viewH * 0.60);
      if (visiblePx >= minVisible && scrollBottom >= minBottomDepth) {
        triggeredRef.current[key] = true;
        updates[key] = true;
        changed = true;
      }
    }

    if (changed) {
      setTriggered((prev) => ({ ...prev, ...updates }));
    }
  }, []);

  useEffect(() => {
    const reset = makeInitialTriggeredState();
    triggeredRef.current = reset;
    sectionLayoutsRef.current = {};
    scrollYRef.current = 0;
    setTriggered(reset);
  }, [recap.monthKey]);

  const handleScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      scrollYRef.current = e.nativeEvent.contentOffset.y;
      evaluateVisibility();
    },
    [evaluateVisibility],
  );

  const handleScrollViewportLayout = useCallback(
    (e: LayoutChangeEvent) => {
      viewportHRef.current = e.nativeEvent.layout.height;
      evaluateVisibility();
    },
    [evaluateVisibility],
  );

  const makeSectionLayoutHandler = useCallback(
    (key: RecapSectionKey) => (e: LayoutChangeEvent) => {
      const { y, height } = e.nativeEvent.layout;
      sectionLayoutsRef.current[key] = { y, height };
      evaluateVisibility();
    },
    [evaluateVisibility],
  );

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      {/* 1. TOP BAR (H03) — Slim iOS-style header with geometric back chevron */}
      <View style={styles.topBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back to Insights"
          hitSlop={10}
          onPress={onBack}
          style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}
        >
          <Svg width={20} height={20} viewBox="0 0 24 24" aria-hidden={true}>
            <Path
              d="M 15.5 4.5 L 8 12 L 15.5 19.5"
              stroke="#1C1C1E"
              strokeWidth={2.4}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </Svg>
        </Pressable>

        <Text style={styles.topTitle}>Monthly Recap</Text>

        <View style={styles.topRightPlaceholder} />
      </View>

      <ScrollView
        style={styles.flexFill}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onLayout={handleScrollViewportLayout}
        onScroll={handleScroll}
      >
        {/* IN-PAGE MONTH HEADLINE (H03) */}
        <View style={styles.headlineContainer}>
          {sampleRecap && <Text style={styles.sampleLabel}>Sample recap</Text>}
          <Text style={styles.monthHeadline}>
            {recap.monthName} {recap.year}
          </Text>
        </View>

        {/* 2. ACTIVE DAYS & ACTIVITY MIX (Locket Calendar <-> Gentler Streak Morph) */}
        <MorphingActivitiesCard
          key={`act-${recap.monthKey}`}
          recap={recap}
          visible
          onSelectDay={onSelectDay}
          onOpenWorkoutRecap={onOpenWorkoutRecap}
          onOpenMoment={setMomentModal}
          photoHighlightCount={photoHighlights.length}
          samplePhotoHighlights={showSamplePhotos}
          allowSampleMoments={showSamplePhotos}
          onOpenPhotoHighlights={onOpenChat && (() => onOpenChat({
            title: 'Photo highlights',
            detail: monthDetail,
            recap,
            photos: { candidates: photoCandidates, highlights: photoHighlights, sample: showSamplePhotos },
          }))}
        />

        <View style={styles.sectionDivider} />

        {/* 3. DURATION BREAKDOWN (G03) */}
        <View onLayout={makeSectionLayoutHandler('duration')}>
          <DurationSection
            key={`dur-${recap.monthKey}`}
            durationBreakdown={recap.durationBreakdown}
            visible={triggered.duration}
            prompt={durationPrompt && durationChange && onOpenChat ? {
              label: durationPrompt,
              onPress: () => {
                const leading = recap.durationBreakdown.items[0];
                const delta = formatTimeTrained(Math.abs(durationChange.deltaSec)).label;
                const [comparisonPeriod] = durationChange.label.split(':', 1);
                onOpenChat({
                  title: 'Training time', detail: monthDetail, recap,
                  opening: `You logged ${delta} ${durationChange.direction === 'up' ? 'more' : 'less'} than in ${comparisonPeriod}. ${leading.label} accounted for the most time in ${recap.monthName}, at ${leading.durationLabel}.`,
                });
              },
            } : undefined}
          />
        </View>

        {/* 3A. ACTIVE ENERGY & FOOD EQUIVALENT */}
        {recap.energyBreakdown ? (
          <View onLayout={makeSectionLayoutHandler('energy')}>
            <View style={styles.sectionDivider} />
            <EnergyCard
              key={`energy-${recap.monthKey}`}
              energy={recap.energyBreakdown}
              visible={triggered.energy}
            />
          </View>
        ) : null}

        {/* 3B. STRENGTH & PROGRESSION (Volume, Sets, Reps + Stepped Curve) */}
        {recap.strengthBreakdown ? (
          <View onLayout={makeSectionLayoutHandler('strength')}>
            <View style={styles.sectionDivider} />
            <StrengthCard
              key={recap.monthKey}
              strength={recap.strengthBreakdown}
              visible={triggered.strength}
              onOpenWorkoutRecap={onOpenWorkoutRecap}
            />
          </View>
        ) : null}

        {/* 4. DISTANCE (Concentric Stadium Track) */}
        {recap.distanceBreakdown && recap.distanceBreakdown.totalKm > 0 ? (
          <View onLayout={makeSectionLayoutHandler('distance')}>
            <View style={styles.sectionDivider} />
            <DistanceCard
              key={`dist-${recap.monthKey}`}
              distance={recap.distanceBreakdown}
              visible={triggered.distance}
            />
          </View>
        ) : null}

        {/* 5. ELEVATION (Gentler Mountain Silhouette + Stair-Stepped Legend) */}
        {recap.elevationBreakdown && recap.elevationBreakdown.totalM > 0 ? (
          <View onLayout={makeSectionLayoutHandler('elevation')}>
            <View style={styles.sectionDivider} />
            <ElevationCard
              key={`elev-${recap.monthKey}`}
              elevation={recap.elevationBreakdown}
              visible={triggered.elevation}
            />
          </View>
        ) : null}

        <Text style={styles.footerNote}>FitLens Monthly Recap</Text>
      </ScrollView>

      <MomentGlassModal
        asOverlay
        momentState={momentModal}
        monthName={recap.monthName}
        onClose={() => setMomentModal(null)}
        onOpenWorkoutRecap={onOpenWorkoutRecap}
      />
    </SafeAreaView>
  );
}

function DurationSection({
  durationBreakdown,
  visible,
  prompt,
}: {
  durationBreakdown: MonthlyRecapData['durationBreakdown'];
  visible: boolean;
  prompt?: React.ComponentProps<typeof InsightPrompt>;
}) {
  const durationProgress = useSharedValue(IS_JEST_ENV ? 1 : 0);
  const startedRef = useRef<boolean>(IS_JEST_ENV);

  useEffect(() => {
    if (visible && !startedRef.current) {
      startedRef.current = true;
      durationProgress.value = withTiming(1, {
        duration: 1450,
        easing: Easing.linear,
      });
    }
  }, [visible, durationProgress]);

  return (
    <View style={styles.durationSection}>
      <View style={styles.durationHeader}>
        <Text style={styles.durationCategoryLabel}>DURATION</Text>
        <Text style={styles.durationSubtitle}>You were physically active for</Text>

        <View style={styles.durationHeroRow}>
          {durationBreakdown.previousComparison &&
            durationBreakdown.previousComparison.direction !== 'same' && (
              <View
                style={[
                  styles.trendBadgeCircle,
                  durationBreakdown.previousComparison.direction === 'down'
                    ? styles.trendBadgeDown
                    : styles.trendBadgeUp,
                ]}
                accessibilityLabel={
                  durationBreakdown.previousComparison.direction === 'down'
                    ? 'Decreased compared to previous period'
                    : 'Increased compared to previous period'
                }
              >
                <Svg width={22} height={22} viewBox="0 0 24 24">
                  <Path
                    d={
                      durationBreakdown.previousComparison.direction === 'down'
                        ? 'M 6 9.5 L 12 15.5 L 18 9.5'
                        : 'M 6 14.5 L 12 8.5 L 18 14.5'
                    }
                    stroke={
                      durationBreakdown.previousComparison.direction === 'down'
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

          <Text style={styles.durationHeroNumber}>
            {durationBreakdown.totalHours > 0 ? (
              <>
                {durationBreakdown.totalHours}
                <Text style={styles.durationHeroUnit}>h</Text>
                {durationBreakdown.totalMinutes > 0 ? (
                  <>
                    {' '}
                    {durationBreakdown.totalMinutes}
                    <Text style={styles.durationHeroUnit}>m</Text>
                  </>
                ) : null}
              </>
            ) : (
              <>
                {durationBreakdown.totalMinutes}
                <Text style={styles.durationHeroUnit}>m</Text>
              </>
            )}
          </Text>
        </View>

        {durationBreakdown.previousComparison && (
          <Text style={styles.durationComparisonText}>
            {durationBreakdown.previousComparison.label}
          </Text>
        )}
        {prompt && <InsightPrompt {...prompt} />}
      </View>

      {/* Three-column body: Flush-left sliding bands (56%) + staggered icon legend + flush-right continuation strip */}
      {durationBreakdown.items.length > 0 && (
        <View style={styles.durationBodyRow}>
          <StackedDurationBands
            items={durationBreakdown.items}
            containerStyle={styles.durationStackedLeft}
            progress={durationProgress}
            slideFromLeft
          />

          <View style={styles.durationLegendColumn}>
            {durationBreakdown.items.map((it, idx) => (
              <AnimatedDurationLegendRow
                key={it.kind}
                item={it}
                appearAt={idx * 0.13}
                progress={durationProgress}
              />
            ))}
          </View>

          <StackedDurationBands
            items={durationBreakdown.items}
            containerStyle={styles.durationStackedRight}
            progress={durationProgress}
            slideFromLeft={false}
          />
        </View>
      )}
    </View>
  );
}

function AnimatedDurationLegendRow({
  item,
  appearAt,
  progress,
}: {
  item: MonthlyRecapData['durationBreakdown']['items'][number];
  appearAt: number;
  progress: SharedValue<number>;
}) {
  const rowStyle = useAnimatedStyle(() => {
    const raw = Math.max(0, Math.min(1, (progress.value - appearAt) / 0.34));
    const eased = 1 - Math.pow(1 - raw, 3);
    return {
      opacity: eased,
      transform: [{ translateX: (1 - eased) * 14 }],
    };
  });

  return (
    <Animated.View
      style={[styles.durationLegendItemRow, rowStyle]}
      accessibilityLabel={`${item.label}: ${item.durationLabel}, ${item.percentage}%`}
    >
      <View style={[styles.durationLegendDot, { backgroundColor: item.color }]} />
      <View style={styles.durationLegendIconWrap}>
        <DurationActivityIcon kind={item.kind} />
      </View>
      <View style={styles.durationLegendItemTextWrap}>
        <Text style={styles.durationLegendTimeText}>
          {item.durationLabel.replace(' ', '\u00A0')}
        </Text>
        <Text style={styles.durationLegendPctText}>{` · ${item.percentage}%`}</Text>
      </View>
    </Animated.View>
  );
}

function AnimatedDurationStrip({
  item,
  index,
  totalCount,
  containerWidth,
  progress,
  slideFromLeft,
}: {
  item: MonthlyRecapData['durationBreakdown']['items'][number];
  index: number;
  totalCount: number;
  containerWidth: number;
  progress: SharedValue<number>;
  slideFromLeft: boolean;
}) {
  const step = totalCount <= 1 ? 0 : 0.44 / (totalCount - 1);
  const startAt = slideFromLeft ? index * step : 0.56 + index * (step * 0.4);
  const span = slideFromLeft ? 0.52 : 0.36;

  const stripStyle = useAnimatedStyle(() => {
    const raw = Math.max(0, Math.min(1, (progress.value - startAt) / span));
    const eased = 1 - Math.pow(1 - raw, 3);
    if (!slideFromLeft) {
      return {
        opacity: eased,
        transform: [{ translateX: (1 - eased) * 18 }],
      };
    }
    return {
      transform: [{ translateX: -(1 - eased) * Math.max(120, containerWidth + 8) }],
    };
  });

  return (
    <View
      style={[
        styles.durationStripMask,
        { flex: Math.max(1, item.durationSec) },
      ]}
    >
      <Animated.View
        style={[
          styles.durationStackedSegment,
          { backgroundColor: item.color },
          stripStyle,
        ]}
      />
    </View>
  );
}

function StackedDurationBands({
  items,
  containerStyle,
  progress,
  slideFromLeft,
}: {
  items: MonthlyRecapData['durationBreakdown']['items'];
  containerStyle: object;
  progress: SharedValue<number>;
  slideFromLeft: boolean;
}) {
  const [stripWidth, setStripWidth] = useState(210);
  const handleLayout = (e: LayoutChangeEvent) => {
    const w = Math.floor(e.nativeEvent.layout.width);
    if (w > 10 && Math.abs(w - stripWidth) > 2) {
      setStripWidth(w);
    }
  };

  return (
    <View style={containerStyle} onLayout={handleLayout} accessibilityElementsHidden>
      {items.map((it, idx) => (
        <AnimatedDurationStrip
          key={it.kind}
          item={it}
          index={idx}
          totalCount={items.length}
          containerWidth={stripWidth}
          progress={progress}
          slideFromLeft={slideFromLeft}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  flexFill: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(0,0,0,0.08)',
    backgroundColor: '#FFFFFF',
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: {
    ...insightsText('semibold'),
    fontSize: 16,
    color: '#000000',
    letterSpacing: -0.2,
  },
  topRightPlaceholder: {
    width: 36,
  },
  pressed: {
    opacity: 0.7,
  },
  scrollContent: {
    paddingBottom: 40,
    backgroundColor: '#FFFFFF',
  },
  headlineContainer: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 6,
  },
  sampleLabel: {
    ...insightsText('regular'),
    color: '#525255',
    fontSize: 13,
    marginBottom: 4,
  },
  monthHeadline: {
    ...insightsRounded('bold'),
    fontSize: 34,
    lineHeight: 40,
    color: '#000000',
    letterSpacing: -0.6,
    includeFontPadding: false,
  },
  sectionBlock: {
    paddingHorizontal: 20,
    paddingVertical: 22,
    backgroundColor: '#FFFFFF',
  },
  sectionDivider: {
    height: 1,
    backgroundColor: '#E5E5EA',
    width: '100%',
  },
  cardCategoryLabel: {
    ...insightsText('regular'),
    fontSize: 13,
    letterSpacing: 0.4,
    color: '#88888A',
    textTransform: 'uppercase',
    includeFontPadding: false,
    marginBottom: 12,
  },
  cardSubtitle: {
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
    marginBottom: 10,
  },
  legendBullet: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendLabel: {
    ...insightsText('medium'),
    fontSize: 14,
    color: '#1C1C1E',
  },
  durationSection: {
    backgroundColor: '#FFFFFF',
    paddingTop: 22,
    paddingBottom: 24,
  },
  durationHeader: {
    paddingHorizontal: 20,
  },
  durationCategoryLabel: {
    ...insightsText('regular'),
    fontSize: 13,
    letterSpacing: 0.4,
    color: '#88888A',
    textTransform: 'uppercase',
    includeFontPadding: false,
    marginBottom: 12,
  },
  durationSubtitle: {
    ...insightsText('regular'),
    fontSize: 17.5,
    color: '#000000',
    includeFontPadding: false,
    marginBottom: 12,
  },
  durationHeroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 10,
  },
  trendBadgeCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trendBadgeDown: {
    backgroundColor: '#FFE2E5',
  },
  trendBadgeUp: {
    backgroundColor: '#D5F9E8',
  },
  durationHeroNumber: {
    ...insightsRounded('bold'),
    fontSize: 60,
    lineHeight: 64,
    letterSpacing: -1.5,
    includeFontPadding: false,
    color: '#000000',
  },
  durationHeroUnit: {
    ...insightsRounded('bold'),
    fontSize: 38,
    letterSpacing: -0.4,
    includeFontPadding: false,
    color: '#000000',
  },
  durationComparisonText: {
    ...insightsText('regular'),
    fontSize: 15.5,
    color: '#88888A',
    includeFontPadding: false,
    marginBottom: 14,
  },
  durationBodyRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    marginTop: 2,
  },
  durationStackedLeft: {
    width: '56%',
    minHeight: 206,
    flexDirection: 'column',
    overflow: 'hidden',
  },
  durationStackedRight: {
    width: '4.5%',
    minWidth: 16,
    minHeight: 206,
    flexDirection: 'column',
    overflow: 'hidden',
  },
  durationStripMask: {
    width: '100%',
    overflow: 'hidden',
  },
  durationStackedSegment: {
    flex: 1,
    width: '100%',
  },
  durationLegendColumn: {
    flex: 1,
    paddingLeft: 14,
    paddingRight: 6,
    paddingVertical: 4,
    justifyContent: 'center',
    gap: 9,
  },
  durationLegendItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  durationLegendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 6,
    flexShrink: 0,
  },
  durationLegendIconWrap: {
    width: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 6,
    flexShrink: 0,
  },
  durationLegendItemTextWrap: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
  },
  durationLegendTimeText: {
    ...insightsRounded('bold'),
    fontSize: 14.5,
    includeFontPadding: false,
    color: '#000000',
  },
  durationLegendPctText: {
    ...insightsText('regular'),
    fontSize: 14,
    includeFontPadding: false,
    color: '#88888A',
  },
  sectionHeaderTitle: {
    ...insightsRounded('bold'),
    fontSize: 20,
    color: '#000000',
    marginBottom: 14,
  },
  weekdayRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 8,
  },
  weekdayText: {
    width: 36,
    textAlign: 'center',
    fontSize: 13,
    fontWeight: '700',
    color: '#8E8E93',
  },
  calendarMatrix: {
    gap: 6,
  },
  calendarWeekRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  dayCellContainer: {
    width: 38,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayButtonActive: {
    backgroundColor: '#007AFF',
  },
  dayButtonSelected: {
    backgroundColor: '#0051B3',
    borderWidth: 2,
    borderColor: '#000000',
  },
  dayButtonPressed: {
    opacity: 0.8,
  },
  dayNumberText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#8E8E93',
  },
  dayNumberActiveText: {
    fontWeight: '700',
    color: '#FFFFFF',
  },
  dayNumberSelectedText: {
    color: '#FFFFFF',
  },
  dualIndicatorWrap: {
    flexDirection: 'row',
    gap: 3,
    marginTop: 2,
  },
  miniIndicatorDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
  },
  singleIndicatorSpacer: {
    height: 4,
  },
  daySessionListContainer: {
    marginTop: 18,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  daySessionListHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  daySessionHeading: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
  },
  daySessionCountBadge: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6B7280',
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  daySessionItemsWrap: {
    gap: 8,
  },
  sessionItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  sessionItemRowPressed: {
    backgroundColor: '#F3F4F6',
  },
  sessionTypeBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  sessionTypeInitial: {
    fontSize: 18,
  },
  sessionMetaCol: {
    flex: 1,
  },
  sessionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111827',
  },
  sessionSubMeta: {
    fontSize: 13,
    color: '#6B7280',
    marginTop: 2,
  },
  sessionChevron: {
    fontSize: 22,
    color: '#9CA3AF',
    marginLeft: 8,
  },
  distanceBandsWrap: {
    gap: 12,
    marginTop: 8,
  },
  distanceBandRow: {
    gap: 6,
  },
  distanceBandHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  distanceLabelWithDot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  distanceValueText: {
    ...insightsRounded('bold'),
    fontSize: 14.5,
    color: '#000000',
  },
  distanceTrackBar: {
    height: 10,
    backgroundColor: '#F3F4F6',
    borderRadius: 5,
    overflow: 'hidden',
  },
  distanceFillBar: {
    height: '100%',
    borderRadius: 5,
  },
  mountainGraphicContainer: {
    marginTop: 8,
    marginBottom: 12,
    borderRadius: 16,
    overflow: 'hidden',
  },
  elevationLegendWrap: {
    gap: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  elevationLegendRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  elevationLabelLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  elevationValueText: {
    ...insightsRounded('bold'),
    fontSize: 14.5,
    color: '#000000',
  },
  footerNote: {
    textAlign: 'center',
    fontSize: 12,
    color: '#9CA3AF',
    marginTop: 8,
    marginBottom: 16,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    maxHeight: '80%',
  },
  modalHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    ...insightsRounded('bold'),
    fontSize: 22,
    color: '#000000',
    flex: 1,
  },
  modalCloseBtn: {
    padding: 6,
  },
  modalCloseText: {
    fontSize: 18,
    color: '#6B7280',
  },
  modalContentBody: {
    gap: 12,
    marginBottom: 24,
  },
  modalFieldRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  modalFieldLabel: {
    fontSize: 14,
    color: '#6B7280',
  },
  modalFieldValue: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111827',
  },
  modalNoteContainer: {
    marginTop: 8,
    padding: 12,
    backgroundColor: '#F9FAFB',
    borderRadius: 10,
    gap: 4,
  },
  modalNoteText: {
    fontSize: 14,
    color: '#374151',
  },
  modalDoneButton: {
    backgroundColor: '#007AFF',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  modalDoneButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});
