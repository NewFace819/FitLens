import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet } from 'react-native';
import {
  Atlas,
  Canvas,
  ClipOp,
  FilterMode,
  LinearGradient,
  MipmapMode,
  Rect,
  Skia,
  useRSXformBuffer,
  type SkImage,
} from '@shopify/react-native-skia';
import { useDerivedValue, type SharedValue } from 'react-native-reanimated';
import { featuredWallTile, OPENING, openingLayout, WALL_FRAMES, wallFramePose, wallOpeningOffset, wallTilePoseAt, wallTiles } from './yearly-story-motion';

const CELL = 96;
const GUTTER = 2;
const STRIDE = CELL + 2 * GUTTER;
const COLUMNS = 10;

function buildAtlas(images: SkImage[]) {
  const surface = Skia.Surface.Make(
    COLUMNS * STRIDE,
    Math.ceil(images.length / COLUMNS) * STRIDE,
  );
  if (!surface) return null;
  const canvas = surface.getCanvas();
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  const sprites = images.map((image, index) => {
    const dest = Skia.XYWHRect(
      (index % COLUMNS) * STRIDE + GUTTER,
      Math.floor(index / COLUMNS) * STRIDE + GUTTER,
      CELL,
      CELL,
    );
    const width = image.width();
    const height = image.height();
    const size = Math.min(width, height);
    canvas.save();
    canvas.clipRRect(Skia.RRectXY(dest, 9, 9), ClipOp.Intersect, true);
    canvas.drawImageRectOptions(
      image,
      Skia.XYWHRect((width - size) / 2, (height - size) / 2, size, size),
      dest,
      FilterMode.Linear,
      MipmapMode.None,
      paint,
    );
    canvas.restore();
    return dest;
  });
  surface.flush();
  return { image: surface.makeImageSnapshot(), sprites };
}

function PhotoWall({
  clock,
  width,
  height,
  atlas,
  featured,
  hasHabit,
  hasMix,
}: {
  clock: SharedValue<number>;
  width: number;
  height: number;
  atlas: NonNullable<ReturnType<typeof buildAtlas>>;
  featured: number;
  hasHabit: boolean;
  hasMix: boolean;
}) {
  const tiles = useMemo(() => {
    const all = wallTiles(width, height);
    return [
      ...all.filter(tile => !tile.near),
      ...all.filter(tile => tile.near),
    ];
  }, [width, height]);
  const anchorIndex = useMemo(() => featuredWallTile(tiles).index, [tiles]);
  const sprites = useMemo(
    () =>
      tiles.map(
        tile =>
          atlas.sprites[
            featured >= 0 && tile.index === anchorIndex
              ? featured
              : (tile.index * 41 + Math.floor(tile.index / 17)) % atlas.sprites.length
          ],
      ),
    [anchorIndex, atlas, featured, tiles],
  );
  const activeFrame = useDerivedValue(() => Math.min(WALL_FRAMES.end, Math.max(WALL_FRAMES.start, clock.value)));
  const { unit } = openingLayout(width, height);
  const pose = useDerivedValue(() => {
    const frame = activeFrame.value;
    return wallFramePose(frame, width, height, wallOpeningOffset(frame, unit, hasHabit, hasMix));
  });
  const transforms = useRSXformBuffer(tiles.length, (transform, index) => {
    'worklet';
    const framePose = pose.value;
    if (featured >= 0 && tiles[index].index === anchorIndex && framePose.frame >= OPENING.memory) {
      transform.set(0, 0, 0, 0);
      return;
    }
    const [x, y, size, rotation] = wallTilePoseAt(tiles[index], framePose);
    const c = (Math.cos(rotation) * size) / CELL;
    const s = (Math.sin(rotation) * size) / CELL;
    transform.set(c, s, x - ((c - s) * CELL) / 2, y - ((s + c) * CELL) / 2);
  });
  return (
    <Canvas style={StyleSheet.absoluteFill}>
      <Atlas
        image={atlas.image}
        sprites={sprites}
        transforms={transforms}
        sampling={{ filter: FilterMode.Linear }}
      />
      <Rect x={0} y={0} width={width} height={height}>
        <LinearGradient
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: height }}
          colors={['white', 'white', '#FFFFFF00', '#FFFFFF00', 'white', 'white']}
          positions={[0, 0.058, 0.185, 0.805, 0.967, 1]}
        />
      </Rect>
    </Canvas>
  );
}

export function RecapPhotoWall({
  clock,
  width,
  height,
  images,
  featuredPhotoIndex,
  hasHabit,
  hasMix,
}: {
  clock: SharedValue<number>;
  width: number;
  height: number;
  images: Array<SkImage | null>;
  featuredPhotoIndex: number;
  hasHabit: boolean;
  hasMix: boolean;
}) {
  const [wall, setWall] = useState<{
    atlas: NonNullable<ReturnType<typeof buildAtlas>>;
    featured: number;
  } | null>(null);
  useEffect(() => {
    const available = images.filter(
      (image): image is SkImage => image !== null,
    );
    if (available.length === 0) {
      setWall(null);
      return;
    }
    // Decoders finish at different times. Coalesce them into one atlas update.
    const update = setTimeout(() => {
      const atlas = buildAtlas(available);
      const featuredImage = images[featuredPhotoIndex];
      const featured = featuredImage ? available.indexOf(featuredImage) : -1;
      setWall(atlas ? { atlas, featured } : null);
    }, 140);
    return () => clearTimeout(update);
  }, [featuredPhotoIndex, images]);
  return wall ? (
    <PhotoWall clock={clock} width={width} height={height} atlas={wall.atlas} featured={wall.featured} hasHabit={hasHabit} hasMix={hasMix} />
  ) : null;
}
