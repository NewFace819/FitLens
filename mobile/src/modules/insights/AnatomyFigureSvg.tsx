/**
 * Clean vector silhouette + 17 interactive muscle regions for Front or Back view.
 * Zone filters remove heat color from muscles outside the selected zone.
 */
import React, { useMemo } from 'react';
import Svg, { G, Path } from 'react-native-svg';
import { ANATOMY_MODELS, type BodyGender, type BodySide } from './anatomy-paths';
import {
  FOCUS_CORAL_PALETTE,
  MUSCLE_LABELS,
  type BodyZone,
  type MuscleGroupId,
  type MuscleSummary,
} from './training-focus-model';

const INTERACTIVE_IDS = new Set<string>(Object.keys(MUSCLE_LABELS));

export function AnatomyFigureSvg({
  gender,
  side,
  muscles,
  selectedMuscle,
  activeZone,
  width,
  height,
  onSelectMuscle,
  onPressSilhouette,
}: {
  gender: BodyGender;
  side: BodySide;
  muscles: Record<MuscleGroupId, MuscleSummary>;
  selectedMuscle: MuscleGroupId | null;
  activeZone: BodyZone | null;
  width: number | string;
  height: number | string;
  onSelectMuscle: (id: MuscleGroupId, side: BodySide) => void;
  onPressSilhouette: (side: BodySide) => void;
}) {
  const figure = ANATOMY_MODELS[gender][side];

  // Group individual SVG paths by anatomical muscle group so bilateral sides tap together
  const groupedParts = useMemo(() => {
    const groups = new Map<string, string[]>();
    for (const part of figure.parts) {
      const list = groups.get(part.id);
      if (list) {
        list.push(part.d);
      } else {
        groups.set(part.id, [part.d]);
      }
    }
    return Array.from(groups.entries()).map(([id, paths]) => ({
      id,
      paths,
      interactive: INTERACTIVE_IDS.has(id),
    }));
  }, [figure]);

  return (
    <Svg
      width={width}
      height={height}
      viewBox={figure.viewBox}
      preserveAspectRatio="xMidYMid meet"
      accessibilityLabel={`${gender} ${side} muscle map`}
    >
      {/* Clean warm-paper body silhouette */}
      <Path
        d={figure.outline}
        fill="#F4F5F0"
        stroke="#D4DBD0"
        strokeWidth={3.5}
        strokeLinejoin="round"
        onPress={() => onPressSilhouette(side)}
      />

      {groupedParts.map(({ id, paths, interactive }) => {
        if (!interactive) {
          return (
            <G key={id} onPress={() => onPressSilhouette(side)}>
              {paths.map((d, idx) => (
                <Path
                  key={idx}
                  d={d}
                  fill="#EAEDE5"
                  stroke="none"
                />
              ))}
            </G>
          );
        }

        const muscleId = id as MuscleGroupId;
        const summary = muscles[muscleId];
        const inZone = activeZone === null || summary.zone === activeZone;
        const baseFill = FOCUS_CORAL_PALETTE[inZone ? summary.level : 0];
        const isSelected = inZone && selectedMuscle === muscleId;
        const opacity = inZone && selectedMuscle !== null && !isSelected
          ? (summary.score > 0 ? 0.28 : 0.48)
          : 1;

        const strokeColor = isSelected ? '#1C231E' : '#FFFFFF';
        const strokeWidth = isSelected ? 7 : 2.2;

        return (
          <G
            key={id}
            opacity={opacity}
            accessibilityRole="button"
            accessibilityLabel={`${summary.label}, ${summary.direct} main sets, ${summary.supporting} supporting sets`}
            accessibilityState={{ selected: isSelected }}
            onPress={() => onSelectMuscle(muscleId, side)}
          >
            {paths.map((d, idx) => (
              <Path
                key={idx}
                d={d}
                fill={baseFill}
                stroke={strokeColor}
                strokeWidth={strokeWidth}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            ))}
          </G>
        );
      })}
    </Svg>
  );
}
