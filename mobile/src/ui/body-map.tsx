/**
 * Static muscle heatmap (front + back) for Plan. Same figure, paths and colours as the Insights
 * Training Focus heatmap (insights/anatomy-paths.ts, FOCUS_CORAL_PALETTE), without zoom or taps,
 * so it stays light enough to sit inside a list.
 */
import React, { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { ANATOMY_MODELS, type BodyGender, type BodySide } from '../modules/insights/anatomy-paths';
import { FOCUS_CORAL_PALETTE, MUSCLE_IDS, type MuscleGroupId } from '../modules/insights/training-focus-model';
import type { MuscleLevels } from '../modules/workouts/plan-muscles';
import { colors } from './theme';

const MUSCLES = new Set<string>(MUSCLE_IDS);

export const BodyFigure = memo(function BodyFigure({
  side,
  levels,
  height,
  gender = 'male',
}: {
  side: BodySide;
  levels: MuscleLevels;
  height: number;
  gender?: BodyGender;
}) {
  const figure = ANATOMY_MODELS[gender][side];
  const width = (height * figure.bounds.width) / figure.bounds.height;
  return (
    <Svg width={width} height={height} viewBox={figure.viewBox}>
      <Path d={figure.outline} fill="#F4F5F0" stroke="#D4DBD0" strokeWidth={3.5} strokeLinejoin="round" />
      {figure.parts.map((part, i) =>
        MUSCLES.has(part.id) ? (
          <Path
            key={i}
            d={part.d}
            fill={FOCUS_CORAL_PALETTE[levels[part.id as MuscleGroupId] ?? 0]}
            stroke="#FFFFFF"
            strokeWidth={2.2}
            strokeLinejoin="round"
          />
        ) : (
          <Path key={i} d={part.d} fill="#EAEDE5" />
        ),
      )}
    </Svg>
  );
});

export function HeatLegend() {
  return (
    <View style={styles.legend}>
      <Text style={styles.legendText}>Less</Text>
      {FOCUS_CORAL_PALETTE.map(c => (
        <View key={c} style={[styles.swatch, { backgroundColor: c }]} />
      ))}
      <Text style={styles.legendText}>More</Text>
    </View>
  );
}

/** Front and back side by side, with labels and the colour legend. */
export function BodyMap({
  levels,
  height,
  gender,
  testID,
}: {
  levels: MuscleLevels;
  height: number;
  gender?: BodyGender;
  testID?: string;
}) {
  return (
    <View testID={testID} style={styles.wrap} accessibilityRole="image" accessibilityLabel="Muscle heatmap, front and back">
      <View style={styles.pair}>
        {(['front', 'back'] as const).map(side => (
          <View key={side} style={styles.side}>
            <BodyFigure side={side} levels={levels} height={height} gender={gender} />
            <Text style={styles.sideLabel}>{side === 'front' ? 'Front' : 'Back'}</Text>
          </View>
        ))}
      </View>
      <HeatLegend />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6, alignItems: 'center' },
  pair: { flexDirection: 'row', justifyContent: 'center', gap: 12 },
  side: { alignItems: 'center', gap: 2 },
  sideLabel: { fontSize: 11, color: colors.muted },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendText: { fontSize: 11, color: colors.muted },
  swatch: { width: 16, height: 7, borderRadius: 4 },
});
