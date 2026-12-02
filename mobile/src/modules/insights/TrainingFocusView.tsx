/**
 * Training Focus Screen View — Aligned 1:1 with MonthlyRecapDetail's visual system:
 * - Pure #FFFFFF edge-to-edge canvas
 * - Slim top bar with SVG back chevron + centered title + hairline divider
 * - Compact period navigation with a tappable date range
 * - Flat full-width sections (paddingHorizontal: 20) separated by 1px #E5E5EA dividers
 * - EnergyCard-style Donut Balance + Coral 5-stop interactive Body Heatmap
 */
import React, { useMemo, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TurboModuleRegistry,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { toDateKey, toLocalDate, type DateKey } from '../../shared/dates';
import { read, write } from '../../shared/storage';
import { getHistory } from '../history/history-repository';
import { BodyHeatmapCard } from './BodyHeatmapCard';
import { FocusStoryHero } from './FocusStoryHero';
import { InsightPrompt, type InsightsChatContext } from './InsightsChat';
import { MuscleDetailSheet } from './MuscleDetailSheet';
import { ProportionalBalanceTrack } from './ProportionalBalanceTrack';
import { SlidingSegmentedControl } from './SlidingSegmentedControl';
import { TrainingFocusDatePicker } from './TrainingFocusDatePicker';
import type { BodyGender } from './anatomy-paths';
import { insightsRounded, insightsText } from './insights-fonts';
import {
  buildTrainingFocusSummary,
  pickDefaultFocusAnchor,
  shiftFocusAnchor,
  type BodyZone,
  type FocusPeriod,
  type MuscleGroupId,
} from './training-focus-model';

const GENDER_KEY = 'fitlens.insights.bodyModel';
const ANDROID_PICKER_MODULES = [
  'RNCDatePicker',
  'RNCTimePicker',
  'RNCMaterialDatePicker',
  'RNCMaterialTimePicker',
];

const PERIOD_OPTIONS: readonly { value: FocusPeriod; label: string }[] = [
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
];

export function TrainingFocusView({
  today,
  onBack,
  onOpenChat,
}: {
  today: DateKey;
  onBack: () => void;
  onOpenChat?: (context: InsightsChatContext) => void;
}) {
  const allEntries = useMemo(() => getHistory(), []);

  const [period, setPeriod] = useState<FocusPeriod>('week');
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [anchorDate, setAnchorDate] = useState<DateKey>(() =>
    pickDefaultFocusAnchor(allEntries, today),
  );
  const [gender, setGender] = useState<BodyGender>(() => {
    const saved = read<string>(GENDER_KEY, 'male');
    return saved === 'female' ? 'female' : 'male';
  });
  const [selectedMuscle, setSelectedMuscle] = useState<MuscleGroupId | null>(null);
  const [activeZone, setActiveZone] = useState<BodyZone | null>(null);

  const summary = useMemo(
    () => buildTrainingFocusSummary(allEntries, anchorDate, period),
    [allEntries, anchorDate, period],
  );
  const isCurrentPeriod = today >= summary.range.start && today < summary.range.end;
  const leadingMuscle = summary.rankedMuscles[0];
  const focusPrompt = summary.mappedSets >= 8 && leadingMuscle?.direct >= 4 &&
    leadingMuscle.score > (summary.rankedMuscles[1]?.score ?? 0) && leadingMuscle.exercises.length > 0
    ? leadingMuscle : null;

  const handleChangePeriod = (next: FocusPeriod) => {
    setPeriod(next);
    setSelectedMuscle(null);
  };

  const handleStepDate = (delta: -1 | 1) => {
    setAnchorDate((prev) => shiftFocusAnchor(prev, period, delta));
    setSelectedMuscle(null);
  };

  const handlePickDate = (picked: DateKey) => {
    setAnchorDate(picked);
    setSelectedMuscle(null);
    setDatePickerOpen(false);
  };

  const openDatePicker = () => {
    const openFallback = () => setDatePickerOpen(true);
    // The library resolves all four native modules when its Android entry point loads.
    if (Platform.OS === 'android' &&
        ANDROID_PICKER_MODULES.every((name) => TurboModuleRegistry.get(name) != null)) {
      try {
        const picker = require('@react-native-community/datetimepicker') as
          | typeof import('@react-native-community/datetimepicker')
          | undefined;
        if (picker?.DateTimePickerAndroid?.open) {
          picker.DateTimePickerAndroid.open({
            value: toLocalDate(anchorDate, '12:00'),
            mode: 'date',
            onValueChange: (_, picked) => handlePickDate(toDateKey(picked)),
            onError: openFallback,
          });
          return;
        }
      } catch {
        openFallback();
        return;
      }
    }
    openFallback();
  };

  const handleToggleGender = (next: BodyGender) => {
    setGender(next);
    write(GENDER_KEY, next);
  };

  const handleSelectMuscle = (id: MuscleGroupId) => {
    setSelectedMuscle((prev) => (prev === id ? null : id));
    const zoneOfMuscle = summary.muscles[id]?.zone ?? null;
    if (activeZone && zoneOfMuscle && activeZone !== zoneOfMuscle) {
      setActiveZone(null);
    }
  };

  const handleToggleZone = (zone: BodyZone) => {
    setActiveZone((prev) => {
      const next = prev === zone ? null : zone;
      if (next && selectedMuscle && summary.muscles[selectedMuscle]?.zone !== next) {
        setSelectedMuscle(null);
      }
      return next;
    });
  };

  const selectedSummary = selectedMuscle ? summary.muscles[selectedMuscle] : null;

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      {/* Slim Top Bar matching MonthlyRecapDetail */}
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

        <Text style={styles.topTitle}>Training focus</Text>

        <View
          style={styles.genderToggle}
          accessibilityRole="radiogroup"
          accessibilityLabel="Body silhouette"
        >
          {(['male', 'female'] as const).map((opt) => {
            const active = gender === opt;
            return (
              <Pressable
                key={opt}
                accessibilityRole="radio"
                accessibilityState={{ checked: active }}
                accessibilityLabel={`${opt === 'male' ? 'Male' : 'Female'} figure`}
                onPress={() => handleToggleGender(opt)}
                style={[styles.genderPill, active && styles.genderPillActive]}
              >
                <Text style={[styles.genderText, active && styles.genderTextActive]}>
                  {opt === 'male' ? 'M' : 'F'}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <ScrollView
        style={styles.flexFill}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.controlsStack}>
          <SlidingSegmentedControl
            options={PERIOD_OPTIONS}
            value={period}
            onChange={handleChangePeriod}
          />

          <View style={styles.dateRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Choose date, showing ${summary.rangeLabel}`}
              onPress={openDatePicker}
              style={({ pressed }) => [styles.dateButton, pressed && styles.pressed]}
            >
              <Text style={styles.dateText}>{summary.rangeLabel}</Text>
              <Svg width={16} height={16} viewBox="0 0 24 24" aria-hidden={true}>
                <Path
                  d="M 7 3 V 7 M 17 3 V 7 M 4 10 H 20 M 7 5 H 17 Q 20 5 20 8 V 18 Q 20 21 17 21 H 7 Q 4 21 4 18 V 8 Q 4 5 7 5 Z"
                  stroke="#496254"
                  strokeWidth={1.7}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill="none"
                />
              </Svg>
            </Pressable>

            <View style={styles.periodStepper}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Previous period"
                onPress={() => handleStepDate(-1)}
                style={({ pressed }) => [styles.stepBtn, pressed && styles.pressed]}
              >
                <View style={styles.stepSurface}>
                  <Svg width={14} height={14} viewBox="0 0 24 24" aria-hidden={true}>
                    <Path d="M 15 5 L 8 12 L 15 19" stroke="#385A49" strokeWidth={2.4}
                      strokeLinecap="round" strokeLinejoin="round" fill="none" />
                  </Svg>
                </View>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Today"
                accessibilityHint="Returns to the current period"
                accessibilityState={{ disabled: isCurrentPeriod }}
                disabled={isCurrentPeriod}
                onPress={() => handlePickDate(today)}
                style={({ pressed }) => [styles.todayButton, pressed && styles.pressed]}
              >
                <View style={styles.todaySurface}>
                  <Text style={[styles.todayLabel, isCurrentPeriod && styles.todayLabelDisabled]}>Today</Text>
                </View>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Next period"
                onPress={() => handleStepDate(1)}
                style={({ pressed }) => [styles.stepBtn, pressed && styles.pressed]}
              >
                <View style={styles.stepSurface}>
                  <Svg width={14} height={14} viewBox="0 0 24 24" aria-hidden={true}>
                    <Path d="M 9 5 L 16 12 L 9 19" stroke="#385A49" strokeWidth={2.4}
                      strokeLinecap="round" strokeLinejoin="round" fill="none" />
                  </Svg>
                </View>
              </Pressable>
            </View>
          </View>
        </View>

        <View style={styles.sectionDivider} />

        {/* 1. Summary Section */}
        <FocusStoryHero summary={summary} />
        {focusPrompt && onOpenChat && (
          <View style={styles.focusPrompt}>
            <InsightPrompt
              label={`Which exercises worked my ${focusPrompt.label.toLowerCase()}?`}
              onPress={() => onOpenChat({
                title: 'Training Focus',
                detail: summary.rangeLabel,
                opening: `${focusPrompt.label} led your muscle map in this period, with ${focusPrompt.direct} direct sets. ${focusPrompt.exercises.slice(0, 3).map(exercise => `${exercise.name} (${exercise.sets} ${exercise.sets === 1 ? 'set' : 'sets'}, ${exercise.role})`).join(', ')}.`,
              })}
            />
          </View>
        )}

        <View style={styles.sectionDivider} />

        {/* 2. Body Heatmap Section */}
        <BodyHeatmapCard
          gender={gender}
          muscles={summary.muscles}
          selectedMuscle={selectedMuscle}
          activeZone={activeZone}
          onSelectMuscle={handleSelectMuscle}
          onClearSelection={() => setSelectedMuscle(null)}
        />

        {/* 2A. Selected Muscle Detail (On-Demand) */}
        {selectedSummary ? (
          <>
            <View style={styles.sectionDivider} />
            <MuscleDetailSheet
              muscle={selectedSummary}
              onClose={() => setSelectedMuscle(null)}
            />
          </>
        ) : null}

        <View style={styles.sectionDivider} />

        {/* 3. Balance Donut Chart (EnergyCard style) */}
        <ProportionalBalanceTrack
          shares={summary.zoneShares}
          activeZone={activeZone}
          totalSets={summary.totalSets}
          onToggleZone={handleToggleZone}
        />

        <Text style={styles.footerNote}>FitLens Training Focus</Text>
      </ScrollView>
      {datePickerOpen ? (
        <TrainingFocusDatePicker
          value={anchorDate}
          today={today}
          onSelect={handlePickDate}
          onClose={() => setDatePickerOpen(false)}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  focusPrompt: { paddingHorizontal: 20 },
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
  genderToggle: {
    flexDirection: 'row',
    backgroundColor: '#F2F2F7',
    borderRadius: 999,
    padding: 2,
    gap: 2,
  },
  genderPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  genderPillActive: {
    backgroundColor: '#FFFFFF',
  },
  genderText: {
    ...insightsRounded('semibold'),
    fontSize: 11.5,
    color: '#8E8E93',
  },
  genderTextActive: {
    color: '#000000',
  },
  scrollContent: {
    paddingBottom: 40,
    backgroundColor: '#FFFFFF',
  },
  controlsStack: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
    gap: 2,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  stepBtn: {
    width: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  periodStepper: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stepSurface: {
    width: 33,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F0F0F3',
  },
  todayButton: {
    minHeight: 44,
    minWidth: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayLabel: {
    ...insightsText('semibold'),
    color: '#385A49',
    fontSize: 14,
  },
  todayLabelDisabled: {
    color: '#777B78',
  },
  todaySurface: {
    minHeight: 32,
    paddingHorizontal: 12,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F0F0F3',
  },
  dateButton: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dateText: {
    ...insightsRounded('semibold'),
    fontSize: 17,
    flexShrink: 1,
    color: '#1C1C1E',
  },
  sectionDivider: {
    height: 1,
    backgroundColor: '#E5E5EA',
    width: '100%',
  },
  pressed: {
    opacity: 0.7,
  },
  footerNote: {
    ...insightsText('regular'),
    fontSize: 12,
    color: '#8E8E93',
    textAlign: 'center',
    marginTop: 24,
  },
});
