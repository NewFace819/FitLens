import React from 'react';
import {
  Image,
  StyleSheet,
  Text,
  View,
  type ImageSourcePropType,
} from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { insightsText } from './insights-fonts';
import { recapDemoPhoto } from './recap-intro-photos';
import type { JournalStage } from './YearlyRecapJournal';
import { YearlyRecapScene } from './YearlyRecapScene';
import { CODA as C, codaGalleryRevealFrame, codaGalleryTravel } from './yearly-coda-motion';
import { easeOut, keys, noise, ramp } from './yearly-intro-motion';

const TILES = [
  { x: -0.13, row: -1, span: 0.54, start: 1706, photo: 85 },
  { x: 0.48, row: -1, span: 0.62, start: 1708, photo: 47 },
  { x: 1.01, row: -1, span: 0.36, start: 1713, photo: 83 },
  { x: 1.55, row: -1, span: 0.64, start: 1719, photo: 45 },
  { x: 2.18, row: -1, span: 0.55, start: 1730, photo: 97 },
  { x: 2.69, row: -1, span: 0.39, start: 1741, photo: 40 },
  { x: 3.23, row: -1, span: 0.61, start: 1749, photo: 52 },
  { x: 3.83, row: -1, span: 0.54, start: 1760, photo: 44 },
  { x: 0.55, row: 0, span: 0.37, start: 1711, photo: 87 },
  {
    x: 1.36,
    row: 0,
    span: 0.68,
    start: C.blueCard,
    color: '#3F73C9',
    copy: 'of memories',
  },
  { x: 2.06, row: 0, span: 0.63, start: 1723, photo: 22 },
  {
    x: 2.7,
    row: 0,
    span: 0.62,
    start: C.greenCard,
    color: '#287D51',
    copy: 'and magic\nmoments',
  },
  { x: 3.39, row: 0, span: 0.68, start: 1759, photo: 53 },
  { x: 4.04, row: 0, span: 0.53, start: 1770, photo: 19 },
  { x: 0.16, row: 1, span: 0.56, start: 1710, photo: 64 },
  { x: 0.79, row: 1, span: 0.62, start: 1713, photo: 78 },
  { x: 1.41, row: 1, span: 0.56, start: 1724, photo: 81 },
  { x: 1.96, row: 1, span: 0.48, start: 1728, photo: 97 },
  { x: 2.55, row: 1, span: 0.65, start: 1737, photo: 62 },
  { x: 3.17, row: 1, span: 0.54, start: 1749, photo: 71 },
  { x: 3.72, row: 1, span: 0.5, start: 1761, photo: 84 },
];

function RibbonTile({
  stage,
  tile,
  rowHeight,
  source,
}: {
  stage: JournalStage;
  tile: (typeof TILES)[number];
  rowHeight: number;
  source?: ImageSourcePropType;
}) {
  const { clock, width, height, unit } = stage;
  const w = width * tile.span;
  const { start } = tile;
  const seed = tile.photo ?? start;
  const firstFrame = Math.max(codaGalleryRevealFrame(tile.x), start + (tile.copy ? 0 : Math.round(noise(seed + 5) * 8 - 4)));
  const popFrames = 4 + Math.round(noise(seed + 11) * 5);
  const initialScale = 0.27 + 0.33 * noise(seed + 17);
  const offset = (tile.row || (noise(seed + 27) > 0.5 ? 1 : -1)) * rowHeight * 0.18;
  const motion = useAnimatedStyle(() => {
    const enter = easeOut(ramp(clock.value, firstFrame, firstFrame + popFrames));
    return {
      opacity: ramp(clock.value, firstFrame - 0.5, firstFrame + 1.5),
      transform: [
        { translateY: -offset * (1 - enter) },
        { scale: initialScale + (1 - initialScale) * enter },
      ],
    };
  });
  return (
    <Animated.View
      style={[
        styles.tile,
        {
          left: width * (0.5 + tile.x) - w / 2,
          top: (height - rowHeight) / 2 + tile.row * (rowHeight + unit * 0.021),
          height: rowHeight,
          width: w,
          backgroundColor: tile.color ?? '#C1D1C2',
          borderRadius: unit * 0.046,
        },
        motion,
      ]}
    >
      {source && (
        <Image
          source={source}
          style={styles.photo}
          resizeMode="cover"
          fadeDuration={0}
        />
      )}
      {tile.copy && (
        <Text
          allowFontScaling={false}
          style={[styles.copy, { fontSize: unit * 0.052 }]}
        >
          {tile.copy}
        </Text>
      )}
    </Animated.View>
  );
}

export function CodaGallery({
  stage,
  photos,
  sample,
}: {
  stage: JournalStage;
  photos: ImageSourcePropType[];
  sample: boolean;
}) {
  const { clock, width, height, unit } = stage;
  const rowHeight = Math.min(height * 0.29, unit * 0.48);
  const heroWidth = width * 0.64;
  const titleSize = { fontSize: unit * 0.051 };
  const source = sample ? recapDemoPhoto(32) : photos[0];
  const ribbon = useAnimatedStyle(() => ({
    opacity: Number(clock.value >= C.celebration && clock.value < C.galleryGone),
    transform: [{ translateX: -width * codaGalleryTravel(clock.value) }],
  }));
  const hero = useAnimatedStyle(() => ({
    transform: [
      {
        scaleX: keys(
          clock.value,
          [C.celebration, 1671, 1676, 1682],
          [0.21, 0.56, 0.88, 1],
        ),
      },
      {
        scaleY: keys(
          clock.value,
          [C.celebration, 1671, 1676, 1682],
          [0.25, 0.61, 0.92, 1],
        ),
      },
    ],
  }));
  const first = useAnimatedStyle(() => ({
    opacity: Number(clock.value >= C.celebrationCopy),
  }));
  const middle = useAnimatedStyle(() => ({
    opacity: Number(clock.value >= 1682),
  }));
  const last = useAnimatedStyle(() => ({
    opacity: Number(clock.value >= 1686),
  }));
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Animated.View style={[StyleSheet.absoluteFill, ribbon]}>
        <Animated.View
          style={[
            styles.tile,
            styles.hero,
            {
              left: (width - heroWidth) / 2,
              top: (height - rowHeight) / 2,
              width: heroWidth,
              height: rowHeight,
              borderRadius: unit * 0.064,
            },
            hero,
          ]}
        >
          {source && (
            <Image
              source={source}
              style={styles.photo}
              resizeMode="cover"
              fadeDuration={0}
            />
          )}
          <View style={styles.shade} />
          <View style={styles.titleRow}>
            <Animated.Text
              allowFontScaling={false}
              style={[styles.copy, titleSize, first]}
            >
              Celebrating
            </Animated.Text>
            <Animated.Text
              allowFontScaling={false}
              style={[styles.copy, titleSize, middle]}
            >
              a
            </Animated.Text>
            <Animated.Text
              allowFontScaling={false}
              style={[styles.copy, titleSize, last]}
            >
              year
            </Animated.Text>
          </View>
        </Animated.View>
        <YearlyRecapScene clock={clock} start={C.gallery} prepareFrames={20}>
          {TILES.map((tile, index) => (
            <RibbonTile
              key={index}
              stage={stage}
              tile={tile}
              rowHeight={rowHeight}
              source={
                tile.photo
                  ? sample
                    ? recapDemoPhoto(tile.photo)
                    : photos[index % Math.max(photos.length, 1)]
                  : undefined
              }
            />
          ))}
        </YearlyRecapScene>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    position: 'absolute',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hero: { backgroundColor: '#355F83' },
  titleRow: { flexDirection: 'row', gap: 5 },
  photo: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: '100%',
    height: '100%',
  },
  shade: { ...StyleSheet.absoluteFill, backgroundColor: '#14232354' },
  copy: {
    ...insightsText('semibold'),
    color: '#FFF',
    textAlign: 'center',
    includeFontPadding: false,
  },
});
