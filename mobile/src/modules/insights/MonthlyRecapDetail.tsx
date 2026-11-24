import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { MonthlyRecapData } from './monthly-recap-model';
import { MonthlyCalendar } from './MonthlyCalendar';
import { MonthlyHero } from './MonthlyHero';
import { MonthlyMetrics } from './MonthlyMetrics';
import { MostLoggedExercisesView } from './MostLoggedExercisesView';

export function MonthlyRecapDetail({
  recap,
  selectedDay,
  onSelectDay,
  onBack,
  onOpenWorkoutRecap,
}: {
  recap: MonthlyRecapData;
  selectedDay: number | null;
  onSelectDay: (day: number) => void;
  onBack: () => void;
  onOpenWorkoutRecap: (historyId: string) => void;
}) {
  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      {/* Top Bar with Back Button */}
      <View style={styles.topBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back to Insights"
          hitSlop={8}
          onPress={onBack}
          style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}
        >
          <Text style={styles.backArrow}>‹</Text>
          <Text style={styles.backText}>Insights</Text>
        </Pressable>

        <Text style={styles.topTitle}>{`${recap.monthName} Recap`}</Text>
        <View style={styles.topRightPlaceholder} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <MonthlyHero
          monthName={recap.monthName}
          year={recap.year}
          workoutCount={recap.workoutCount}
        />

        <MonthlyMetrics
          timeLabel={recap.timeTrained.label}
          activeDays={recap.activeDays}
        />

        <MonthlyCalendar
          monthName={recap.monthName}
          calendarWeeks={recap.calendarWeeks}
          calendarDays={recap.calendarDays}
          selectedDay={selectedDay}
          onSelectDay={onSelectDay}
          onOpenWorkoutRecap={onOpenWorkoutRecap}
        />

        <MostLoggedExercisesView highlights={recap.mostLoggedExercises} />

        <Text style={styles.footerNote}>Workout history data</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F7F3EC', // Preview B cream
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#EBE7DE',
    backgroundColor: '#F7F3EC',
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  backArrow: {
    fontSize: 26,
    fontWeight: '600',
    color: '#4F68D5',
    lineHeight: 28,
  },
  backText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#4F68D5',
  },
  topTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#273046',
    letterSpacing: 0.5,
  },
  topRightPlaceholder: {
    width: 60,
  },
  pressed: {
    opacity: 0.7,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 32,
    gap: 14,
  },
  footerNote: {
    textAlign: 'center',
    fontSize: 11,
    color: '#687669',
    marginTop: 8,
    marginBottom: 16,
  },
});
