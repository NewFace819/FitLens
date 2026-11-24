import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

export function MonthlyMetrics({
  timeLabel,
  activeDays,
}: {
  timeLabel: string;
  activeDays: number;
}) {
  return (
    <View style={styles.card} accessible accessibilityRole="summary">
      <View style={styles.col}>
        <Text style={styles.label}>Time trained</Text>
        <Text style={styles.value}>{timeLabel}</Text>
      </View>

      <View style={styles.divider} />

      <View style={[styles.col, styles.colRight]}>
        <Text style={styles.label}>Active days</Text>
        <Text style={styles.value}>{activeDays} days</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFDF8',
    borderRadius: 24,
    paddingVertical: 18,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E6E2DC',
    elevation: 1,
  },
  col: {
    flex: 1,
  },
  colRight: {
    paddingLeft: 18,
  },
  divider: {
    width: 1,
    height: 44,
    backgroundColor: '#E6E2DC',
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: '#505B70',
    marginBottom: 4,
  },
  value: {
    fontSize: 22,
    fontWeight: '800',
    color: '#273046',
    letterSpacing: -0.5,
  },
});
