/**
 * Progressive-disclosure Muscle Detail Section.
 * Borderless #FFFFFF block matching Monthly Recap typography (`StrengthCard` sub-stats
 * & exercise rows, zero middle-dot concatenation).
 */
import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { insightsRounded, insightsText } from './insights-fonts';
import {
  FOCUS_CORAL_PALETTE,
  getIntensityDescriptor,
  type MuscleSummary,
} from './training-focus-model';
import { RECAP_EASE_OUT } from './useCountUp';

export function MuscleDetailSheet({
  muscle,
  onClose,
}: {
  muscle: MuscleSummary;
  onClose: () => void;
}) {
  const accentColor =
    muscle.level > 0 ? FOCUS_CORAL_PALETTE[muscle.level] : '#8E8E93';
  const descriptor = getIntensityDescriptor(muscle.level);

  const appear = useSharedValue(0);

  useEffect(() => {
    appear.value = 0;
    appear.value = withTiming(1, { duration: 220, easing: RECAP_EASE_OUT });
  }, [muscle.id, appear]);

  const sectionAnimStyle = useAnimatedStyle(() => ({
    opacity: 0.4 + appear.value * 0.6,
    transform: [{ translateY: (1 - appear.value) * 8 }],
  }));

  return (
    <Animated.View
      style={[styles.section, sectionAnimStyle]}
      accessibilityLiveRegion="polite"
    >
      <View style={styles.headerRow}>
        <View style={styles.titleCol}>
          <Text style={styles.categoryLabel}>SELECTED MUSCLE</Text>
          <Text style={styles.muscleName}>{muscle.label}</Text>
        </View>

        <View style={styles.rightControls}>
          <View
            style={[
              styles.intensityPill,
              muscle.level >= 3 && styles.intensityPillStrong,
              muscle.level === 0 && styles.intensityPillRest,
            ]}
          >
            <View style={[styles.badgeDot, { backgroundColor: accentColor }]} />
            <Text
              style={[
                styles.intensityText,
                muscle.level >= 3 && styles.intensityTextStrong,
                muscle.level === 0 && styles.intensityTextRest,
              ]}
            >
              {descriptor}
            </Text>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Close ${muscle.label} details`}
            onPress={onClose}
            style={({ pressed }) => [styles.closeBtn, pressed && styles.pressed]}
          >
            <Text style={styles.closeText}>×</Text>
          </Pressable>
        </View>
      </View>

      {/* Sub-metrics styled identically to StrengthCard totalsRow */}
      <View style={styles.totalsRow}>
        <View style={styles.totalStat}>
          <Text style={styles.totalStatValue}>{muscle.direct}</Text>
          <Text style={styles.totalStatLabel}>Main sets</Text>
        </View>
        <View style={styles.totalStat}>
          <Text style={styles.totalStatValue}>{muscle.supporting}</Text>
          <Text style={styles.totalStatLabel}>Supporting</Text>
        </View>
      </View>

      {muscle.exercises.length > 0 ? (
        <View style={styles.exerciseList}>
          {muscle.exercises.map((ex, idx) => (
            <View
              key={`${ex.exerciseId}-${ex.role}`}
              style={[styles.exerciseRow, idx > 0 && styles.exerciseRowBorder]}
            >
              <View style={styles.exerciseLeft}>
                <Text style={styles.exerciseName}>{ex.name}</Text>
                <Text
                  style={[
                    styles.roleLabel,
                    ex.role === 'direct' ? styles.roleMain : styles.roleSupport,
                  ]}
                >
                  {ex.role === 'direct' ? 'Primary driver' : 'Assisting'}
                </Text>
              </View>
              <Text style={styles.exerciseSets}>
                {ex.sets} {ex.sets === 1 ? 'set' : 'sets'}
              </Text>
            </View>
          ))}
        </View>
      ) : (
        <Text style={styles.emptyText}>
          No logged sets hit this region in the selected period.
        </Text>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  section: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 24,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  titleCol: {
    flex: 1,
  },
  categoryLabel: {
    ...insightsText('regular'),
    fontSize: 13,
    letterSpacing: 0.4,
    color: '#88888A',
    textTransform: 'uppercase',
    includeFontPadding: false,
    marginBottom: 8,
  },
  muscleName: {
    ...insightsRounded('bold'),
    fontSize: 26,
    lineHeight: 30,
    letterSpacing: -0.5,
    color: '#000000',
    includeFontPadding: false,
  },
  rightControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  intensityPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFF0EC',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  intensityPillStrong: {
    backgroundColor: '#FDE8E3',
  },
  intensityPillRest: {
    backgroundColor: '#F2F2F7',
  },
  badgeDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  intensityText: {
    ...insightsRounded('semibold'),
    fontSize: 12.5,
    color: '#D44834',
  },
  intensityTextStrong: {
    color: '#C7331E',
  },
  intensityTextRest: {
    color: '#8E8E93',
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#F2F2F7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: {
    ...insightsRounded('bold'),
    fontSize: 18,
    lineHeight: 20,
    color: '#1C1C1E',
  },
  pressed: {
    opacity: 0.7,
  },
  totalsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 44,
    marginTop: 18,
    marginBottom: 14,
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
  exerciseList: {
    marginTop: 4,
  },
  exerciseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
  },
  exerciseRowBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E5E5EA',
  },
  exerciseLeft: {
    flex: 1,
    paddingRight: 12,
  },
  exerciseName: {
    ...insightsRounded('semibold'),
    fontSize: 16,
    color: '#000000',
  },
  roleLabel: {
    ...insightsText('regular'),
    fontSize: 12.5,
    marginTop: 2,
  },
  roleMain: {
    color: '#D44834',
  },
  roleSupport: {
    color: '#88888A',
  },
  exerciseSets: {
    ...insightsRounded('semibold'),
    fontSize: 15.5,
    color: '#1C1C1E',
  },
  emptyText: {
    ...insightsText('regular'),
    fontSize: 15,
    color: '#88888A',
    marginTop: 6,
    lineHeight: 21,
  },
});
