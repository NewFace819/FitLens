import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import type { ActivityKind } from './monthly-recap-model';

export function DurationActivityIcon({
  kind,
  size = 16,
  color = '#000000',
}: {
  kind: ActivityKind;
  size?: number;
  color?: string;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {kind === 'gym' ? (
        <>
          <Circle cx={12} cy={4.6} r={2} fill={color} />
          <Path d="M 3.2 9.2 H 20.8" stroke={color} strokeWidth={1.6} strokeLinecap="round" />
          <Rect x={2.0} y={6.6} width={1.7} height={5.2} rx={0.6} fill={color} />
          <Rect x={4.2} y={5.6} width={2.0} height={7.2} rx={0.7} fill={color} />
          <Rect x={17.8} y={5.6} width={2.0} height={7.2} rx={0.7} fill={color} />
          <Rect x={20.3} y={6.6} width={1.7} height={5.2} rx={0.6} fill={color} />
          <Path d="M 10.0 10.2 H 14.0 L 13.5 15.4 H 10.5 Z" fill={color} />
          <Path
            d="M 7.8 9.2 L 10.2 10.6 H 13.8 L 16.2 9.2 M 10.5 15.0 L 8.6 21.4 M 13.5 15.0 L 15.4 21.4"
            stroke={color}
            strokeWidth={2.0}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      ) : kind === 'cycle' ? (
        <>
          <Circle cx={5.6} cy={17} r={3.6} stroke={color} strokeWidth={1.6} />
          <Circle cx={18.4} cy={17} r={3.6} stroke={color} strokeWidth={1.6} />
          <Circle cx={15.2} cy={4.8} r={1.8} fill={color} />
          <Path
            d="M 5.6 17 L 10.2 12 L 15.4 12.2 L 18.4 17 M 12.4 17 L 10.2 12 M 10.2 12 L 13.6 8.2 L 16.5 10.4"
            stroke={color}
            strokeWidth={1.7}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      ) : kind === 'walk' ? (
        <>
          <Circle cx={12.8} cy={4.2} r={2} fill={color} />
          <Path
            d="M 12.2 7.4 L 11.4 13.4 M 11.4 13.4 L 8.6 21.4 M 11.6 13.4 L 14.8 17.4 L 15.6 21.4 M 12.0 8.6 L 9.0 11.6 L 8.4 14.2 M 12.0 8.6 L 15.0 11.2 L 16.6 12.2"
            stroke={color}
            strokeWidth={2.0}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      ) : kind === 'run' ? (
        <>
          <Circle cx={15.0} cy={4.2} r={2} fill={color} />
          <Path
            d="M 13.6 7.4 L 10.6 13.4 M 13.4 8.4 L 16.2 10.4 L 18.2 8.8 M 13.4 8.4 L 9.6 9.2 L 7.6 11.4 M 10.6 13.4 L 14.6 15.4 L 13.0 21.2 M 10.6 13.4 L 7.2 17.6 L 4.6 17.2"
            stroke={color}
            strokeWidth={2.0}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      ) : kind === 'swim' ? (
        <>
          <Circle cx={16.5} cy={7.0} r={1.9} fill={color} />
          <Path
            d="M 7.0 13.0 L 12.0 8.6 L 15.2 11.2 M 3.0 16.8 Q 7.5 14.2 12.0 16.8 T 21.0 16.8 M 3.0 20.4 Q 7.5 17.8 12.0 20.4 T 21.0 20.4"
            stroke={color}
            strokeWidth={1.8}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      ) : (
        <>
          <Circle cx={12.4} cy={4.4} r={1.9} fill={color} />
          <Circle cx={16.6} cy={17.2} r={2.4} stroke={color} strokeWidth={1.7} />
          <Path
            d="M 5.6 20.0 H 19.2 M 8.6 20.0 L 9.6 14.0 M 16.6 17.2 L 15.0 9.8 H 13.2 M 9.6 14.0 L 11.8 8.0 L 14.4 9.8 M 9.6 14.0 L 12.4 16.6 L 11.2 19.2"
            stroke={color}
            strokeWidth={1.8}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}
    </Svg>
  );
}
