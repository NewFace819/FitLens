import React from 'react';
import { Canvas, Group, Path, Shader, Skia } from '@shopify/react-native-skia';
import { useDerivedValue, type SharedValue } from 'react-native-reanimated';
import data from './assets/chat/waiting-vector.json';

const VIEWBOX = 120;
const KEYFRAME_STEP = 6;
const colorField = Skia.RuntimeEffect?.Make(`
  uniform float3 colors[16];

  float4 basis(float t) {
    float q = 1.0 - t;
    return float4(q * q * q, 3.0 * t * q * q, 3.0 * t * t * q, t * t * t);
  }

  half4 main(float2 point) {
    float2 uv = clamp(point / 120.0, 0.0, 1.0);
    float4 x = basis(uv.x);
    float4 y = basis(uv.y);
    float3 color = float3(0.0);
    for (int row = 0; row < 4; ++row) {
      for (int column = 0; column < 4; ++column) {
        color += colors[4 * row + column] * x[column] * y[row];
      }
    }
    return half4(clamp(color, 0.0, 1.0), 1.0);
  }
`);

function makeOutline(radii: number[]) {
  const center = VIEWBOX / 2;
  const points = radii.map((radius, index) => {
    const angle = (index * 2 * Math.PI) / radii.length;
    return {
      x: center + (Math.cos(angle) * radius) / 4,
      y: center + (Math.sin(angle) * radius) / 4,
    };
  });
  const path = Skia.PathBuilder.Make();
  path.moveTo(points[0].x, points[0].y);
  // Every keyframe has the same cubic segments, so Skia can interpolate all
  // control points even as the number of visible lobes changes.
  points.forEach((point, index) => {
    const previous = points[(index + points.length - 1) % points.length];
    const next = points[(index + 1) % points.length];
    const afterNext = points[(index + 2) % points.length];
    path.cubicTo(
      point.x + (next.x - previous.x) / 6,
      point.y + (next.y - previous.y) / 6,
      next.x - (afterNext.x - point.x) / 6,
      next.y - (afterNext.y - point.y) / 6,
      next.x,
      next.y,
    );
  });
  path.close();
  return path.detach();
}

// Each entry stores the source frame, the sampled outline as quarter-pixel
// radii, and 16 RGB control points for a bicubic field inside the outline.
const keyframes = (data as [number, number[], number[]][]).map(
  ([frame, radii, colors]) => ({
    frame,
  path: colorField ? makeOutline(radii) : Skia.Path.Make(),
    colors: colors.map(channel => channel / 512),
  }),
);

export function InsightsVectorWaitingIcon({
  frame,
  size,
}: {
  frame: SharedValue<number>;
  size: number;
}) {
  const interval = useDerivedValue(() => {
    const index = Math.min(
      Math.floor(frame.value / KEYFRAME_STEP),
      keyframes.length - 2,
    );
    const start = keyframes[index].frame;
    const end = keyframes[index + 1].frame;
    return { index, amount: (frame.value - start) / (end - start) };
  });
  const path = useDerivedValue(() => {
    const { index, amount } = interval.value;
    const start = keyframes[index].path;
    return start.interpolate(keyframes[index + 1].path, 1 - amount) ?? start;
  });
  const uniforms = useDerivedValue(() => {
    const { index, amount } = interval.value;
    const start = keyframes[index].colors;
    const end = keyframes[index + 1].colors;
    return {
      colors: start.map((channel, i) => channel + (end[i] - channel) * amount),
    };
  });

  if (!colorField) return null;
  return (
    <Canvas style={{ width: size, height: size }} accessible={false}>
      <Group transform={[{ scale: size / VIEWBOX }]}>
        <Path path={path}>
          <Shader source={colorField} uniforms={uniforms} />
        </Path>
      </Group>
    </Canvas>
  );
}
