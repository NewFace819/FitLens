/**
 * Focus Summary Section — Strictly aligned with Monthly Recap's EnergyCard / StrengthCard
 * editorial typography: pure #FFFFFF background, 13px #88888A eyebrow, 17.5px #000000
 * lead-in, 52px SF Pro Rounded hero count, and box-free 24px/13px sub-stats below.
 */
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { insightsRounded, insightsText } from './insights-fonts';
import type { TrainingFocusSummary } from './training-focus-model';
import { CountUpText } from './useCountUp';

export function FocusStoryHero({
  summary,
}: {
  summary: TrainingFocusSummary;
}) {
  const { story, totalSets, sessions, activeMusclesCount } = summary;

  return (
    <View style={styles.section} accessible accessibilityRole="summary">
      <Text style={styles.categoryLabel}>TRAINING FOCUS</Text>
      <Text style={styles.subtitle}>{story.headline}</Text>

      <View style={styles.heroRow}>
        <CountUpText
          key={`sets-${summary.period}-${summary.anchorDate}-${totalSets}`}
          target={totalSets}
          active={true}
          durationMs={650}
          style={styles.heroNumber}
        />
        <Text style={styles.heroUnit}>
          {totalSets === 1 ? 'set' : 'sets'}
        </Text>
      </View>

      <Text style={styles.comparisonText}>{story.subline}</Text>

      <View style={styles.totalsRow}>
        <View style={styles.totalStat}>
          <CountUpText
            key={`sess-${summary.period}-${summary.anchorDate}-${sessions}`}
            target={sessions}
            active={true}
            durationMs={550}
            style={styles.totalStatValue}
          />
          <Text style={styles.totalStatLabel}>Sessions</Text>
        </View>

        <View style={styles.totalStat}>
          <CountUpText
            key={`reg-${summary.period}-${summary.anchorDate}-${activeMusclesCount}`}
            target={activeMusclesCount}
            active={true}
            durationMs={550}
            style={styles.totalStatValue}
          />
          <Text style={styles.totalStatLabel}>Regions hit</Text>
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
    alignItems: 'baseline',
    gap: 8,
    marginBottom: 6,
  },
  heroNumber: {
    ...insightsRounded('bold'),
    fontSize: 52,
    lineHeight: 58,
    letterSpacing: -1.2,
    color: '#000000',
    includeFontPadding: false,
  },
  heroUnit: {
    ...insightsRounded('bold'),
    fontSize: 30,
    letterSpacing: -0.4,
    color: '#000000',
    includeFontPadding: false,
  },
  comparisonText: {
    ...insightsText('regular'),
    fontSize: 15.5,
    lineHeight: 21,
    color: '#88888A',
    includeFontPadding: false,
  },
  totalsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 44,
    marginTop: 18,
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
});
