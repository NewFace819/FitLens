import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View, type ImageSourcePropType } from 'react-native';
import {
  Blur,
  Canvas,
  Group,
  Image,
  Picture,
  Skia,
  type SkImage,
} from '@shopify/react-native-skia';
import {
  useDerivedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { getPhotoSourceKey, SkiaPhotoPreloader } from './squircle-geometry';
import { YearlyRecapScene } from './YearlyRecapScene';
import {
  projectTile,
  tunnelCamera,
  tunnelTile,
  TUNNEL_END,
  TUNNEL_START,
  TUNNEL_TILE_COUNT,
} from './yearly-intro-motion';
import {
  CONFETTI_COLORS,
  CONFETTI_END,
  CONFETTI_PARTICLES,
  CONFETTI_START,
  CONFETTI_SURFACE_SCALE,
  confettiPhase,
  confettiPose,
} from './yearly-confetti-motion';

type Clock = SharedValue<number>;
export { CONFETTI_END, CONFETTI_START };

const TunnelPhoto = React.memo(function TunnelPhoto({
  clock,
  camera,
  index,
  image,
  width,
  height,
}: {
  clock: Clock;
  camera: Clock;
  index: number;
  image: SkImage | null;
  width: number;
  height: number;
}) {
  const tile = useMemo(() => tunnelTile(index), [index]);
  const photoWidth = tile.size * width;
  const photoHeight = photoWidth * tile.aspect;
  const rect = {
    x: -photoWidth / 2,
    y: -photoHeight / 2,
    width: photoWidth,
    height: photoHeight,
  };
  const corner = photoWidth * 0.14;
  // Soften the layer that flies closest to the lens. The distant photos remain sharp.
  const lensBlur = tile.depth < 0.46 ? width * 0.0019 : 0;
  const position = useDerivedValue(() =>
    projectTile(clock.value, camera.value, tile, width, height),
  );
  const opacity = useDerivedValue(() => position.value.opacity);
  const transform = useDerivedValue(() => {
    const { x, y, scale, rotation } = position.value;
    return [
      { translateX: width / 2 + x },
      { translateY: height / 2 + y },
      { scale },
      { rotate: rotation },
    ];
  });

  return (
    <Group
      transform={transform}
      opacity={opacity}
      clip={{ rect, rx: corner, ry: corner }}
    >
      <Image image={image} {...rect} fit="cover">
        {lensBlur > 0 && <Blur blur={lensBlur} mode="clamp" />}
      </Image>
    </Group>
  );
});

export function RecapPhotoTunnel({
  clock,
  photos,
  width,
  height,
  children,
}: {
  clock: Clock;
  photos: ImageSourcePropType[];
  width: number;
  height: number;
  children: (images: Array<SkImage | null>) => React.ReactNode;
}) {
  // Keep the tile worklets idle once the fully transparent final frame is reached.
  const phase = useDerivedValue(() =>
    Math.min(TUNNEL_END, Math.max(TUNNEL_START, clock.value)),
  );
  const camera = useDerivedValue(() => tunnelCamera(phase.value));
  const [textures, setTextures] = useState<Record<string, SkImage>>({});
  const pending = useRef<Record<string, SkImage>>({});
  const update = useRef<number | null>(null);
  const onReady = useCallback((key: string, image: SkImage) => {
    pending.current[key] = image;
    if (update.current !== null) return;
    update.current = requestAnimationFrame(() => {
      const batch = pending.current;
      pending.current = {};
      update.current = null;
      setTextures(current => ({ ...current, ...batch }));
    });
  }, []);
  useEffect(() => () => {
    if (update.current !== null) cancelAnimationFrame(update.current);
    update.current = null;
    pending.current = {};
  }, []);
  const sources = useMemo(
    () =>
      photos.flatMap(source => {
        const key = getPhotoSourceKey(source);
        return key === null ? [] : [{ source, key }];
      }),
    [photos],
  );
  const images = useMemo(
    () => sources.map(({ key }) => textures[key] ?? null),
    [sources, textures],
  );

  return (
    <>
      {sources.map(({ key, source }) => (
        <SkiaPhotoPreloader
          key={key}
          sourceKey={key}
          source={source}
          onReady={onReady}
        />
      ))}
      {sources.length > 0 && (
        <YearlyRecapScene clock={clock} start={TUNNEL_START} end={TUNNEL_END}>
          <Canvas style={StyleSheet.absoluteFill}>
            {Array.from({ length: TUNNEL_TILE_COUNT }, (_, index) => (
              <TunnelPhoto
                key={index}
                index={index}
                clock={phase}
                camera={camera}
                width={width}
                height={height}
                image={images[index % sources.length]}
              />
            ))}
          </Canvas>
        </YearlyRecapScene>
      )}
      {children(images)}
    </>
  );
}

function makeConfettiShapes() {
  return CONFETTI_COLORS.map((color, type) => {
    const path = Skia.PathBuilder.Make();
    if (type === 0) {
      path.moveTo(0, -0.5);
      path.lineTo(0.5, 0.5);
      path.lineTo(-0.5, 0.5);
      path.close();
    } else {
      // The narrow yellow piece was aligned to the left of its square parent.
      const rect = Skia.XYWHRect(-0.5, -0.5, type === 1 ? 0.63 : 1, 1);
      const radius = type === 3 ? 0.5 : 0.18;
      path.addRRect(Skia.RRectXY(rect, radius, radius));
    }
    return { path: path.detach(), color: Skia.Color(color) };
  });
}

export function RecapConfetti({ clock, unit, width, height, start = CONFETTI_START }: {
  clock: Clock;
  unit: number;
  width: number;
  height: number;
  start?: number;
}) {
  const canvasWidth = Math.min(width, unit * CONFETTI_SURFACE_SCALE);
  const canvasHeight = Math.min(height, unit * CONFETTI_SURFACE_SCALE);
  const bounds = useMemo(() => Skia.XYWHRect(0, 0, canvasWidth, canvasHeight), [canvasWidth, canvasHeight]);
  const shapes = useMemo(makeConfettiShapes, []);
  const recorder = useMemo(() => Skia.PictureRecorder(), []);
  const paint = useMemo(() => {
    const value = Skia.Paint();
    value.setAntiAlias(true);
    return value;
  }, []);
  const phase = useDerivedValue(() => confettiPhase(clock.value, start));
  const picture = useDerivedValue(() => {
    const frame = phase.value;
    const canvas = recorder.beginRecording(bounds);
    if (frame > CONFETTI_START && frame < CONFETTI_END) {
      for (const particle of CONFETTI_PARTICLES) {
        const pose = confettiPose(frame, particle);
        if (pose.opacity === 0) continue;
        const side = particle.size * unit;
        paint.setColor(shapes[particle.type].color);
        paint.setAlphaf(pose.opacity);
        canvas.save();
        canvas.translate(canvasWidth / 2 + pose.x * unit, canvasHeight / 2 + pose.y * unit);
        canvas.rotate(pose.angle, 0, 0);
        canvas.scale(side * pose.flutter, side);
        canvas.drawPath(shapes[particle.type].path, paint);
        canvas.restore();
      }
    }
    return recorder.finishRecordingAsPicture();
  });
  return (
    <View style={styles.center} pointerEvents="none">
      <Canvas style={{ width: canvasWidth, height: canvasHeight }} colorSpace="srgb">
        <Picture picture={picture} />
      </Canvas>
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
