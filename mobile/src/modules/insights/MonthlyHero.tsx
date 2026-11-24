import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

export function MonthlyHero({
  monthName,
  year,
  workoutCount,
}: {
  monthName: string;
  year: number;
  workoutCount: number;
}) {
  return (
    <View style={styles.container} accessible accessibilityRole="header">
      {/* Background Subtle Gradient Surface */}
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
        <Defs>
          <LinearGradient id="heroLinear" x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor="#EBF0FF" />
            <Stop offset="55%" stopColor="#DFE5FF" />
            <Stop offset="100%" stopColor="#CCD5FF" />
          </LinearGradient>
          <RadialGradient
            id="heroRadialBottom"
            cx="98%"
            cy="93%"
            rx="55%"
            ry="55%"
            fx="98%"
            fy="93%"
          >
            <Stop offset="0%" stopColor="#A7A7F2" stopOpacity="0.55" />
            <Stop offset="100%" stopColor="#A7A7F2" stopOpacity="0" />
          </RadialGradient>
          <RadialGradient
            id="heroRadialTop"
            cx="95%"
            cy="5%"
            rx="60%"
            ry="60%"
            fx="95%"
            fy="5%"
          >
            <Stop offset="0%" stopColor="#B4C4FF" stopOpacity="0.6" />
            <Stop offset="100%" stopColor="#B4C4FF" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#heroLinear)" />
        <Rect width="100%" height="100%" fill="url(#heroRadialBottom)" />
        <Rect width="100%" height="100%" fill="url(#heroRadialTop)" />
      </Svg>

      <View style={styles.content}>
        <View>
          <Text style={styles.monthTitle}>{monthName}</Text>
          <Text style={styles.yearSubtitle}>{year}</Text>
        </View>

        <View style={styles.totalRow}>
          <Text style={styles.totalCount}>{workoutCount}</Text>
          <Text style={styles.totalLabel}>workouts</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 24,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#E1E8FF',
    minHeight: 180,
  },
  content: {
    paddingHorizontal: 22,
    paddingTop: 24,
    paddingBottom: 22,
    zIndex: 1,
  },
  monthTitle: {
    fontSize: 36,
    fontWeight: '800',
    color: '#273046',
    letterSpacing: -1,
    lineHeight: 40,
  },
  yearSubtitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#505B70',
    letterSpacing: 0.8,
    marginTop: 4,
  },
  totalRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 10,
    marginTop: 16,
  },
  totalCount: {
    fontSize: 72,
    fontWeight: '900',
    color: '#273046',
    letterSpacing: -3.5,
    lineHeight: 76,
    fontVariant: ['tabular-nums'],
  },
  totalLabel: {
    fontSize: 16,
    fontWeight: '700',
    color: '#273046',
  },
});
