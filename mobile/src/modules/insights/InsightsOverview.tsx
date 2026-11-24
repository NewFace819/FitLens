import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { HomeDock } from '../home/Dock';
import { formatTimeTrained, type MonthSummary } from './monthly-recap-model';

export function InsightsOverview({
  thisMonth,
  latestMonth,
  pastMonths,
  onSelectMonth,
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
          <Text style={styles.eyebrow}>FITLENS / INSIGHTS</Text>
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

        {/* Monthly Recap Feature */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Monthly Recap</Text>
            <Text style={styles.sectionNote}>
              {latestMonth ? 'Latest completed' : 'Completed months'}
            </Text>
          </View>

          {latestMonth ? (
            <>
              {/* Featured Latest Completed Month Card */}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${latestMonth.monthName} ${latestMonth.year} Monthly Recap`}
                onPress={() => onSelectMonth(latestMonth.monthKey)}
                style={({ pressed }) => [
                  styles.featuredCard,
                  pressed && styles.pressed,
                ]}
              >
                {/* Decorative background year text (excluded from screen reader name) */}
                <Text
                  style={styles.bgYearText}
                  aria-hidden={true}
                  importantForAccessibility="no"
                >
                  {latestMonth.year}
                </Text>

                <View style={styles.featuredContent}>
                  <Text style={styles.featuredTag}>MONTHLY RECAP</Text>
                  <Text style={styles.featuredMonthName}>{latestMonth.monthName}</Text>
                  <Text style={styles.featuredStats}>
                    {`${latestMonth.workoutCount} workouts · ${formatTimeTrained(latestMonth.durationSec).label}`}
                  </Text>

                  <View style={styles.featuredFooter}>
                    <Text style={styles.featuredFooterText}>
                      {`View ${latestMonth.monthName} recap`}
                    </Text>
                    <View style={styles.roundArrow} aria-hidden={true}>
                      <Text style={styles.arrowText}>›</Text>
                    </View>
                  </View>
                </View>
              </Pressable>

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
    fontSize: 10,
    fontWeight: '800',
    color: '#6E7C69',
    letterSpacing: 2,
    marginBottom: 10,
  },
  title: {
    fontSize: 32,
    fontWeight: '900',
    color: '#27362D',
    lineHeight: 38,
    letterSpacing: -1,
  },
  subtitle: {
    fontSize: 13,
    fontWeight: '600',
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
    fontSize: 16,
    fontWeight: '800',
    color: '#27362D',
    letterSpacing: -0.3,
  },
  sectionNote: {
    fontSize: 11,
    fontWeight: '700',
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
    fontSize: 24,
    fontWeight: '900',
    color: '#27362D',
    letterSpacing: -0.5,
  },
  thisMonthLabel: {
    fontSize: 11,
    fontWeight: '700',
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
    backgroundColor: '#4F68D5',
    borderRadius: 24,
    position: 'relative',
    overflow: 'hidden',
    padding: 22,
    elevation: 3,
  },
  bgYearText: {
    position: 'absolute',
    right: 10,
    bottom: -10,
    fontSize: 100,
    fontWeight: '900',
    color: 'rgba(255, 255, 255, 0.12)',
    letterSpacing: -5,
  },
  featuredContent: {
    zIndex: 1,
  },
  featuredTag: {
    fontSize: 9,
    fontWeight: '800',
    color: 'rgba(255, 255, 255, 0.85)',
    letterSpacing: 1.5,
  },
  featuredMonthName: {
    fontSize: 34,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: -1,
    marginTop: 10,
    marginBottom: 4,
  },
  featuredStats: {
    fontSize: 14,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.88)',
    marginBottom: 18,
  },
  featuredFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  featuredFooterText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  roundArrow: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowText: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
    lineHeight: 22,
  },
  archiveSection: {
    marginTop: 18,
  },
  archiveTitle: {
    fontSize: 13,
    fontWeight: '800',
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
    fontSize: 15,
    fontWeight: '800',
    color: '#27362D',
  },
  archiveStatsText: {
    fontSize: 12,
    fontWeight: '600',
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
});
