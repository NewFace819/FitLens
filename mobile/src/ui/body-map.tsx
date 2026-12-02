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
/** Muscles with no sets at all, so they read as "missing" rather than "light". */
export const UNTRAINED_FILL = '#D6E3EC';
const UNTRAINED_STROKE = '#7FA3B8';

export const BodyFigure = memo(function BodyFigure({
  side,
  levels,
  height,
  gender = 'male',
  untrained,
}: {
  side: BodySide;
  levels: MuscleLevels;
  height: number;
  gender?: BodyGender;
  /** Muscles to mark as not trained (blue-grey, dashed outline). */
  untrained?: ReadonlySet<string>;
}) {
  const figure = ANATOMY_MODELS[gender][side];
  const width = (height * figure.bounds.width) / figure.bounds.height;
  return (
    <Svg width={width} height={height} viewBox={figure.viewBox}>
      <Path d={figure.outline} fill="#F4F5F0" stroke="#D4DBD0" strokeWidth={3.5} strokeLinejoin="round" />
      {figure.parts.map((part, i) =>
        untrained?.has(part.id) ? (
          <Path
            key={i}
            d={part.d}
            fill={UNTRAINED_FILL}
            stroke={UNTRAINED_STROKE}
            strokeWidth={3}
            strokeDasharray="10 7"
            strokeLinejoin="round"
          />
        ) : MUSCLES.has(part.id) ? (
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

export function HeatLegend({ showUntrained = false }: { showUntrained?: boolean }) {
  return (
    <View style={styles.legendWrap}>
      <View style={styles.legend}>
        <Text style={styles.legendText}>Less</Text>
        {FOCUS_CORAL_PALETTE.map(c => (
          <View key={c} style={[styles.swatch, { backgroundColor: c }]} />
        ))}
        <Text style={styles.legendText}>More</Text>
      </View>
      {showUntrained ? (
        <View style={styles.legend}>
          <View style={[styles.swatch, styles.untrainedSwatch]} />
          <Text style={styles.legendText}>Not trained this week</Text>
        </View>
      ) : null}
    </View>
  );
}

/** Front and back side by side, with labels and the colour legend. */
export function BodyMap({
  levels,
  height,
  gender,
  testID,
  untrained,
}: {
  levels: MuscleLevels;
  height: number;
  gender?: BodyGender;
  testID?: string;
  untrained?: readonly MuscleGroupId[];
}) {
  const untrainedSet = untrained?.length ? new Set<string>(untrained) : undefined;
  return (
    <View testID={testID} style={styles.wrap} accessibilityRole="image" accessibilityLabel="Muscle heatmap, front and back">
      <View style={styles.pair}>
        {(['front', 'back'] as const).map(side => (
          <View key={side} style={styles.side}>
            <BodyFigure side={side} levels={levels} height={height} gender={gender} untrained={untrainedSet} />
            <Text style={styles.sideLabel}>{side === 'front' ? 'Front' : 'Back'}</Text>
          </View>
        ))}
      </View>
      <HeatLegend showUntrained={!!untrainedSet} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6, alignItems: 'center' },
  pair: { flexDirection: 'row', justifyContent: 'center', gap: 12 },
  side: { alignItems: 'center', gap: 2 },
  sideLabel: { fontSize: 11, color: colors.muted },
  legendWrap: { alignItems: 'center', gap: 4 },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  untrainedSwatch: { backgroundColor: UNTRAINED_FILL, borderWidth: 1, borderStyle: 'dashed', borderColor: UNTRAINED_STROKE },
  legendText: { fontSize: 11, color: colors.muted },
  swatch: { width: 16, height: 7, borderRadius: 4 },
});
