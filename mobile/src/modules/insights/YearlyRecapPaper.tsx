import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

export function YearlyRecapPaper({ width, height, photograph = false }: {
  width: number;
  height: number;
  photograph?: boolean;
}) {
  const lineWidth = 1.2;
  const inset = lineWidth / 2;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id="paper" x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor={photograph ? '#FAE9D9' : '#FBF1E8'} />
            <Stop offset="50%" stopColor="#FDFBF7" />
            <Stop offset="100%" stopColor={photograph ? '#DDEDF3' : '#E7F0F8'} />
          </LinearGradient>
          <LinearGradient id="paper-edge" x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor="#B87D67" stopOpacity={0.76} />
            <Stop offset="51%" stopColor="#A59AAA" stopOpacity={0.56} />
            <Stop offset="100%" stopColor="#6D97B3" stopOpacity={0.82} />
          </LinearGradient>
        </Defs>
        <Rect width={width} height={height} rx={12} fill="url(#paper)" />
        <Rect
          x={inset}
          y={inset}
          width={width - lineWidth}
          height={height - lineWidth}
          rx={12 - inset}
          fill="none"
          stroke="url(#paper-edge)"
          strokeWidth={lineWidth}
        />
      </Svg>
    </View>
  );
}
