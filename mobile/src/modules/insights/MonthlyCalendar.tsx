import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { CalendarDay } from './monthly-recap-model';

export function MonthlyCalendar({
  monthName,
  calendarWeeks,
  calendarDays,
  selectedDay,
  onSelectDay,
  onOpenWorkoutRecap,
}: {
  monthName: string;
  calendarWeeks: (CalendarDay | null)[][];
  calendarDays: CalendarDay[];
  selectedDay: number | null;
  onSelectDay: (day: number) => void;
  onOpenWorkoutRecap: (historyId: string) => void;
}) {
  const selectedCalendarDay = selectedDay !== null
    ? calendarDays.find((d) => d.day === selectedDay)
    : null;
  const selectedWorkouts = selectedCalendarDay?.workouts ?? [];

  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle} accessibilityRole="header">
        Training days
      </Text>

      {/* Weekday Labels (Mon - Sun) */}
      <View style={styles.weekdaysRow} aria-hidden={true}>
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((w, idx) => (
          <View key={idx} style={styles.weekdayCol}>
            <Text style={styles.weekdayText}>{w}</Text>
          </View>
        ))}
      </View>

      {/* Calendar Grid */}
      <View style={styles.grid}>
        {calendarWeeks.map((week, wIdx) => (
          <View key={wIdx} style={styles.weekRow}>
            {week.map((day, dIdx) => {
              if (!day) {
                return <View key={dIdx} style={styles.cell} />;
              }

              const isSelected = selectedDay === day.day;

              if (day.active) {
                return (
                  <View key={dIdx} style={styles.cell}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`${monthName} ${day.day}, ${day.workouts.length} workout${day.workouts.length > 1 ? 's' : ''} logged`}
                      accessibilityState={{ selected: isSelected }}
                      hitSlop={4}
                      onPress={() => onSelectDay(day.day)}
                      style={({ pressed }) => [
                        styles.dayBtn,
                        isSelected && styles.dayBtnSelected,
                        pressed && styles.dayBtnPressed,
                      ]}
                    >
                      <Text
                        style={[
                          styles.dayTextActive,
                          isSelected && styles.dayTextSelected,
                        ]}
                      >
                        {day.day}
                      </Text>
                    </Pressable>
                  </View>
                );
              }

              // Inactive date is static
              return (
                <View key={dIdx} style={styles.cell}>
                  <Text style={styles.dayTextInactive}>{day.day}</Text>
                </View>
              );
            })}
          </View>
        ))}
      </View>

      {/* Legend */}
      <View style={styles.legendRow} aria-hidden={true}>
        <View style={styles.legendDot} />
        <Text style={styles.legendText}>Workout logged</Text>
      </View>

      {/* Selected Day Workouts List */}
      {selectedDay !== null && selectedWorkouts.length > 0 && (
        <View style={styles.workoutsSection}>
          <Text style={styles.workoutsHeading}>
            {`Workouts on ${monthName.slice(0, 3)} ${selectedDay} (${selectedWorkouts.length})`}
          </Text>

          <View style={styles.workoutsList}>
            {selectedWorkouts.map((w) => (
              <Pressable
                key={w.id}
                accessibilityRole="button"
                accessibilityLabel={`${w.title}, ${w.durationLabel}`}
                onPress={() => onOpenWorkoutRecap(w.id)}
                style={({ pressed }) => [
                  styles.workoutCard,
                  pressed && styles.workoutCardPressed,
                ]}
              >
                <View style={styles.workoutInfo}>
                  <Text style={styles.workoutTitle}>{w.title}</Text>
                  <Text style={styles.workoutDuration}>{w.durationLabel}</Text>
                  {w.stoppedByPain && (
                    <Text style={styles.painBadge}>Stopped early for pain</Text>
                  )}
                </View>
                <Text style={styles.workoutArrow}>›</Text>
              </Pressable>
            ))}
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFDF8',
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E6E2DC',
    elevation: 1,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#273046',
    marginBottom: 12,
  },
  weekdaysRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  weekdayCol: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 2,
  },
  weekdayText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#505B70',
  },
  grid: {
    gap: 4,
  },
  weekRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  cell: {
    flex: 1,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#4F68D5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayBtnSelected: {
    backgroundColor: '#354EBA',
    borderWidth: 2,
    borderColor: '#273046',
    elevation: 2,
  },
  dayBtnPressed: {
    opacity: 0.8,
  },
  dayTextActive: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  dayTextSelected: {
    fontWeight: '900',
  },
  dayTextInactive: {
    fontSize: 13,
    fontWeight: '600',
    color: '#505B70',
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#4F68D5',
  },
  legendText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#505B70',
  },
  workoutsSection: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#E6E2DC',
  },
  workoutsHeading: {
    fontSize: 12,
    fontWeight: '800',
    color: '#505B70',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 10,
  },
  workoutsList: {
    gap: 8,
  },
  workoutCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F4F2EA',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#E2DED5',
  },
  workoutCardPressed: {
    backgroundColor: '#ECEAE2',
  },
  workoutInfo: {
    flex: 1,
    gap: 2,
  },
  workoutTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#273046',
  },
  workoutDuration: {
    fontSize: 13,
    fontWeight: '600',
    color: '#505B70',
  },
  painBadge: {
    fontSize: 11,
    fontWeight: '700',
    color: '#B5523F',
    marginTop: 2,
  },
  workoutArrow: {
    fontSize: 20,
    fontWeight: '700',
    color: '#4F68D5',
    marginLeft: 8,
  },
});
