import React from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { ClipPath, Defs, G, Path, Rect, Text as SvgText } from 'react-native-svg';
import { HomeDock } from '../home/Dock';
import { insightsRounded, insightsText } from './insights-fonts';
import { formatTimeTrained, type MonthSummary } from './monthly-recap-model';
import { SQUIRCLE_PATH } from './year-paths';

export function InsightsOverview({
  thisMonth,
  latestMonth,
  pastMonths,
  onSelectMonth,
  onToggleFixture,
  onOpenFlipbook,
  flipbookCount = 0,
}: {
  thisMonth: {
    monthKey: string;
    monthName: string;
    year: number;
    workoutCount: number;
    durationSec: number;
    durationLabel: string;
  };
  latestMonth: MonthSummary | null;
  pastMonths: MonthSummary[];
  onSelectMonth: (monthKey: string) => void;
  onToggleFixture?: () => void;
  onOpenFlipbook?: () => void;
  flipbookCount?: number;
}) {
  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="FITLENS / INSIGHTS"
            onPress={onToggleFixture}
          >
            <Text style={styles.eyebrow}>FITLENS / INSIGHTS</Text>
          </Pressable>
          <Text style={styles.title}>
            {'Your activity,\nin perspective.'}
          </Text>
          <Text style={styles.subtitle}>
            Your movement. Your milestones. Your story.
          </Text>
        </View>

        {/* This Month Compact Summary */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>This month</Text>
            <Text style={styles.sectionNote}>So far</Text>
          </View>

          <View style={styles.thisMonthCard} accessible accessibilityRole="summary">
            <View style={styles.thisMonthCol}>
              <Text style={styles.thisMonthNum}>{thisMonth.workoutCount}</Text>
              <Text style={styles.thisMonthLabel}>workouts</Text>
            </View>

            <View style={styles.thisMonthDivider} />

            <View style={styles.thisMonthCol}>
              <Text style={styles.thisMonthNum}>{thisMonth.durationLabel}</Text>
              <Text style={styles.thisMonthLabel}>total training</Text>
            </View>
          </View>
        </View>

        {/* My Activity Recaps Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.recapsSectionTitle}>My Activity Recaps</Text>
          </View>

          {latestMonth ? (
            <>
              {/* Featured Latest Completed Month Card */}
              {(() => {
                const twoDigitYear = String(latestMonth.year).slice(-2);
                return (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${latestMonth.monthName} ${latestMonth.year} Monthly`}
                    onPress={() => onSelectMonth(latestMonth.monthKey)}
                    style={({ pressed }) => [
                      styles.featuredCard,
                      pressed && styles.pressed,
                    ]}
                  >
                    {/* SVG Squircle background and oversized pure font year artwork */}
                    <View
                      style={StyleSheet.absoluteFill}
                      aria-hidden={true}
                      importantForAccessibility="no"
                      pointerEvents="none"
                    >
                      <Svg width="100%" height="100%" viewBox="0 0 352 200">
                        <Defs>
                          <ClipPath id="cardSquircle">
                            <Path d={SQUIRCLE_PATH} />
                          </ClipPath>
                        </Defs>
                        <G clipPath="url(#cardSquircle)">
                          <Rect width={352} height={200} fill="#FB8C3C" />
                          <SvgText
                            x={152}
                            y={202}
                            fill="#DF7328"
                            fontSize={190}
                            fontFamily="SFProRounded-Bold"
                            fontWeight={Platform.OS === 'android' ? undefined : 'bold'}
                            letterSpacing={-3}
                          >
                            {twoDigitYear}
                          </SvgText>
                        </G>
                      </Svg>
                    </View>

                    {/* Top Label */}
                    <Text style={styles.featuredTopLabel}>Monthly</Text>

                    {/* Dominant month name near bottom */}
                    <Text
                      style={styles.featuredMonthName}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.75}
                    >
                      {latestMonth.monthName}
                    </Text>
                  </Pressable>
                );
              })()}

              {/* Past Recaps Archive */}
              <View style={styles.archiveSection}>
                <Text style={styles.archiveTitle}>Past recaps</Text>

                {pastMonths.length > 0 ? (
                  <View style={styles.archiveList}>
                    {pastMonths.map((m) => (
                      <Pressable
                        key={m.monthKey}
                        accessibilityRole="button"
                        accessibilityLabel={`${m.monthName} ${m.year} Monthly Recap, ${m.workoutCount} workouts`}
                        onPress={() => onSelectMonth(m.monthKey)}
                        style={({ pressed }) => [
                          styles.archiveCard,
                          pressed && styles.archiveCardPressed,
                        ]}
                      >
                        <View style={styles.archiveCardLeft}>
                          <Text style={styles.archiveMonthName}>
                            {`${m.monthName} ${m.year}`}
                          </Text>
                          <Text style={styles.archiveStatsText}>
                            {`${m.workoutCount} workouts · ${formatTimeTrained(m.durationSec).label}`}
                          </Text>
                        </View>
                        <Text style={styles.archiveChevron}>›</Text>
                      </Pressable>
                    ))}
                  </View>
                ) : (
                  <Text style={styles.archiveEmptyText}>
                    Earlier completed months with logged workouts will appear here.
                  </Text>
                )}
              </View>
            </>
          ) : (
            /* Concise Empty State */
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No monthly recaps yet</Text>
              <Text style={styles.emptyDesc}>
                Complete workouts this month to unlock your monthly recap next month.
              </Text>
            </View>
          )}
        </View>

        {/* Yearly Flipbook Entry */}
        {onOpenFlipbook ? (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Yearly Recap</Text>
              <Text style={styles.sectionNote}>Flipbook</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${thisMonth.year} Workout Flipbook`}
              onPress={onOpenFlipbook}
              style={({ pressed }) => [
                styles.flipbookCard,
                pressed && styles.pressed,
              ]}
            >
              <View style={styles.flipbookTextCol}>
                <Text style={styles.flipbookEyebrow}>YEAR IN MOTION</Text>
                <Text style={styles.flipbookTitle}>{`${thisMonth.year} Flipbook`}</Text>
                <Text style={styles.flipbookSub}>
                  {flipbookCount >= 4
                    ? `${flipbookCount} workout moments ready to play`
                    : 'Tap to preview Locket-style yearly rewind'}
                </Text>
              </View>
              <View style={styles.flipbookPlayBadge}>
                <Text style={styles.flipbookPlayIcon}>▶</Text>
              </View>
            </Pressable>
          </View>
        ) : null}

        <Text style={styles.sampleNote}>Workout history data</Text>
      </ScrollView>

      {/* Persistent Dock */}
      <HomeDock />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F0F2EB', // Home/DevHub background
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 20,
  },
  header: {
    marginBottom: 20,
  },
  eyebrow: {
    ...insightsText('bold'),
    fontSize: 10,
    color: '#6E7C69',
    letterSpacing: 2,
    marginBottom: 10,
  },
  title: {
    ...insightsRounded('heavy'),
    fontSize: 32,
    color: '#27362D',
    lineHeight: 38,
    letterSpacing: -0.8,
  },
  subtitle: {
    ...insightsText('regular'),
    fontSize: 13.5,
    color: '#6A7764',
    marginTop: 6,
    lineHeight: 18,
  },
  section: {
    marginTop: 18,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionTitle: {
    ...insightsRounded('bold'),
    fontSize: 16.5,
    color: '#27362D',
    letterSpacing: -0.2,
  },
  recapsSectionTitle: {
    ...insightsRounded('bold'),
    fontSize: 21,
    color: '#1C231E',
    letterSpacing: -0.3,
  },
  sectionNote: {
    ...insightsText('semibold'),
    fontSize: 11.5,
    color: '#74806E',
  },
  thisMonthCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    paddingVertical: 16,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    borderWidth: 1,
    borderColor: '#E2E8DC',
    elevation: 1,
  },
  thisMonthCol: {
    alignItems: 'center',
  },
  thisMonthNum: {
    ...insightsRounded('heavy'),
    fontSize: 25,
    color: '#27362D',
    letterSpacing: -0.4,
  },
  thisMonthLabel: {
    ...insightsText('semibold'),
    fontSize: 11.5,
    color: '#6E7C69',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 2,
  },
  thisMonthDivider: {
    width: 1,
    height: 38,
    backgroundColor: '#E6ECE0',
  },
  featuredCard: {
    aspectRatio: 352 / 200,
    width: '100%',
    borderRadius: 32,
    position: 'relative',
    overflow: 'hidden',
    marginBottom: 20,
  },
  yearArtworkContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 0,
    pointerEvents: 'none',
  },
  featuredTopLabel: {
    ...insightsRounded('semibold'),
    fontSize: 17,
    color: '#000000',
    position: 'absolute',
    top: 20,
    left: 22,
    zIndex: 2,
    includeFontPadding: false,
  },
  featuredMonthName: {
    ...insightsRounded('bold'),
    fontSize: 48,
    lineHeight: 54,
    color: '#000000',
    letterSpacing: 0.4,
    position: 'absolute',
    bottom: 18,
    left: 22,
    zIndex: 2,
    maxWidth: '85%',
    includeFontPadding: false,
  },
  archiveSection: {
    marginTop: 18,
  },
  archiveTitle: {
    ...insightsText('bold'),
    fontSize: 13,
    color: '#505B70',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 8,
  },
  archiveList: {
    gap: 8,
  },
  archiveEmptyText: {
    fontSize: 13,
    color: '#6E7C69',
    fontStyle: 'italic',
    paddingVertical: 8,
  },
  archiveCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: '#E4EAE0',
    elevation: 1,
  },
  archiveCardPressed: {
    backgroundColor: '#F5F7F2',
  },
  archiveCardLeft: {
    gap: 2,
  },
  archiveMonthName: {
    ...insightsRounded('bold'),
    fontSize: 16,
    color: '#27362D',
  },
  archiveStatsText: {
    ...insightsText('regular'),
    fontSize: 12.5,
    color: '#6E7C69',
  },
  archiveChevron: {
    fontSize: 20,
    fontWeight: '700',
    color: '#4F68D5',
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E4EAE0',
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#27362D',
    marginBottom: 6,
  },
  emptyDesc: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6E7C69',
    textAlign: 'center',
    lineHeight: 18,
  },
  sampleNote: {
    textAlign: 'center',
    fontSize: 11,
    color: '#7B8574',
    marginTop: 22,
    marginBottom: 10,
  },
  pressed: {
    opacity: 0.88,
  },
  flipbookCard: {
    backgroundColor: '#161B26',
    borderRadius: 22,
    paddingVertical: 18,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
  },
  flipbookTextCol: {
    flex: 1,
    gap: 3,
  },
  flipbookEyebrow: {
    ...insightsText('bold'),
    fontSize: 10,
    letterSpacing: 1.4,
    color: '#A5B4FC',
  },
  flipbookTitle: {
    ...insightsRounded('bold'),
    fontSize: 20,
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  flipbookSub: {
    ...insightsText('regular'),
    fontSize: 12.5,
    color: '#9CA3AF',
  },
  flipbookPlayBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  flipbookPlayIcon: {
    color: '#FFFFFF',
    fontSize: 14,
    marginLeft: 2,
  },
});
