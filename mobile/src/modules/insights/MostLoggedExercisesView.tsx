import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { insightsRounded, insightsText } from './insights-fonts';
import type { ExerciseHighlights } from './monthly-recap-model';

export function MostLoggedExercisesView({
  highlights,
}: {
  highlights: ExerciseHighlights;
}) {
  if (highlights.mode === 'none') {
    return null;
  }

  if (highlights.mode === 'single') {
    const { item } = highlights;
    return (
      <View style={styles.card}>
        <Text style={styles.cardTitle} accessibilityRole="header">
          Most logged exercise
        </Text>
        <Text style={styles.singleRowText}>
          <Text style={styles.exerciseName}>{item.name}</Text>
          {` · ${item.count} workout${item.count > 1 ? 's' : ''}`}
        </Text>
      </View>
    );
  }

  const { items, maxCount } = highlights;

  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle} accessibilityRole="header">
        Most logged exercise
      </Text>

      <View style={styles.barsContainer}>
        {items.map((item) => {
          const pct = Math.max(10, Math.min(100, Math.round((item.count / maxCount) * 100)));
          return (
            <View
              key={item.id}
              style={styles.barRow}
              accessible
              accessibilityLabel={`${item.name}, ${item.count} workouts`}
            >
              <View style={styles.barLabels}>
                <Text style={styles.exerciseName}>{item.name}</Text>
                <Text style={styles.workoutCount}>{`${item.count} workouts`}</Text>
              </View>
              <View style={styles.barTrack} aria-hidden={true}>
                <View style={[styles.barFill, { width: `${pct}%` }]} />
              </View>
            </View>
          );
        })}
      </View>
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
    ...insightsRounded('bold'),
    fontSize: 18,
    color: '#000000',
    marginBottom: 12,
  },
  singleRowText: {
    ...insightsText('regular'),
    fontSize: 15,
    color: '#88888A',
    lineHeight: 22,
  },
  barsContainer: {
    gap: 14,
  },
  barRow: {
    gap: 5,
  },
  barLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  exerciseName: {
    ...insightsRounded('bold'),
    fontSize: 14.5,
    color: '#000000',
  },
  workoutCount: {
    ...insightsText('semibold'),
    fontSize: 12.5,
    color: '#88888A',
  },
  barTrack: {
    height: 8,
    backgroundColor: '#EDEAE2',
    borderRadius: 4,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    backgroundColor: '#4F68D5',
    borderRadius: 4,
  },
});
