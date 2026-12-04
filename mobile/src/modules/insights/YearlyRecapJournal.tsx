import React from 'react';
import { Canvas, LinearGradient, Path } from '@shopify/react-native-skia';
import { Image, StyleSheet, Text, View } from 'react-native';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useDerivedValue,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, {
  Defs,
  LinearGradient as SvgLinearGradient,
  Path as SvgPath,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import { insightsRounded } from './insights-fonts';
import { keys, ramp } from './yearly-intro-motion';
import {
  JOURNAL as J,
  journalCoverProgress,
  journalPanelY,
  journalPanelZoom,
  journalPhotoEntry,
  journalTypedCount,
} from './yearly-journal-motion';
import { yearlyMomentColor, type RecapMoment } from './yearly-moments';

const INK = '#22392E';
const GREEN = '#397552';
const COVER_GOLD = '#F6C51B';
const PROMPT = ['Show me the moments', 'worth remembering.'];

export type JournalStage = {
  clock: SharedValue<number>;
  width: number;
  height: number;
  unit: number;
};

function Wash({ id }: { id: string }) {
  return (
    <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
      <Defs>
        <RadialGradient id={`${id}Green`} cx="18%" cy="20%" rx="66%" ry="72%">
          <Stop offset="0" stopColor="#C4DFAD" />
          <Stop offset="1" stopColor="#C4DFAD" stopOpacity="0" />
        </RadialGradient>
        <RadialGradient id={`${id}Pink`} cx="92%" cy="5%" rx="60%" ry="67%">
          <Stop offset="0" stopColor="#F4C5AF" />
          <Stop offset="1" stopColor="#F4C5AF" stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${id}Green)`} />
      <Rect width="100%" height="100%" fill={`url(#${id}Pink)`} />
    </Svg>
  );
}

export function MomentPhoto({
  moment,
  style,
}: {
  moment?: RecapMoment;
  style?: React.ComponentProps<typeof View>['style'];
}) {
  const color = moment ? yearlyMomentColor(moment.kind) : GREEN;
  return (
    <View style={[styles.photo, { backgroundColor: color }, style]}>
      {moment?.photo ? (
        <Image
          source={moment.photo}
          fadeDuration={0}
          resizeMode="cover"
          style={styles.photoImage}
        />
      ) : (
        moment && (
          <Text
            allowFontScaling={false}
            numberOfLines={2}
            style={styles.photoLabel}
          >
            {moment.title}
          </Text>
        )
      )}
    </View>
  );
}

function PromptLine({
  clock,
  index,
  size,
}: {
  clock: SharedValue<number>;
  index: number;
  size: number;
}) {
  const text = PROMPT[index];
  const charWidth = size * 0.602;
  const motion = useAnimatedStyle(() => {
    const frame = clock.value;
    const second = frame >= J.wrap;
    const count =
      index === 0
        ? journalTypedCount(frame, text.length)
        : Math.floor(text.length * ramp(frame, J.wrap - 1, J.typed));
    const active = frame >= J.caret && frame < 1061 && second === (index === 1);
    return {
      width:
        (index === 0 && second ? text.length : count) * charWidth +
        (active ? 1 : 0),
      height:
        size * 1.24 * (index === 0 ? 1 : ramp(frame, J.wrap - 1, J.wrap + 1)),
      borderRightWidth: active ? 1 : 0,
    };
  });
  return (
    <Animated.View style={[styles.typedMask, motion]}>
      <Text
        allowFontScaling={false}
        numberOfLines={1}
        style={[
          styles.typedText,
          { width: text.length * charWidth + 3, fontSize: size },
        ]}
      >
        {text}
      </Text>
    </Animated.View>
  );
}

function Prompt({
  clock,
  width,
  top,
}: {
  clock: SharedValue<number>;
  width: number;
  top: number;
}) {
  const bubbleWidth = width * 0.82;
  const fontSize = bubbleWidth * 0.067;
  const glow = useAnimatedStyle(() => ({
    opacity: keys(
      clock.value,
      [1038, 1040, 1046, 1073, 1080],
      [0, 0.2, 0.82, 0.72, 0],
    ),
  }));
  const bubble = useAnimatedStyle(() => {
    const frame = clock.value;
    const focus = ramp(frame, J.focus, 1047);
    return {
      opacity: Number(frame >= J.prompt),
      backgroundColor: interpolateColor(focus, [0, 1], ['#E9F0E4', '#DDE96C']),
      height: fontSize * (2.8 + 1.15 * ramp(frame, J.wrap - 1, J.wrap + 2)),
      transform: [
        {
          scale: keys(
            frame,
            [1014, 1015, 1016, 1017, 1019],
            [0, 0.15, 0.67, 0.92, 1],
          ),
        },
      ],
    };
  });
  const hint = useAnimatedStyle(() => ({
    opacity: 1 - ramp(clock.value, J.focus, J.caret),
  }));
  const typed = useAnimatedStyle(() => ({
    opacity: Number(clock.value >= J.caret),
  }));
  return (
    <View style={[styles.prompt, { top, width: bubbleWidth }]}>
      <Animated.View style={[styles.glow, glow]}>
        <Wash id="prompt" />
      </Animated.View>
      <Animated.View style={[styles.bubble, bubble]}>
        <Animated.Text
          allowFontScaling={false}
          style={[styles.hint, { fontSize }, hint]}
        >
          Look back at your year
        </Animated.Text>
        <Animated.View style={[styles.typed, typed]}>
          <PromptLine clock={clock} index={0} size={fontSize} />
          <PromptLine clock={clock} index={1} size={fontSize} />
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const PHOTO_STARTS = [
  J.photoRight,
  J.photoCenter,
  J.photoLeft,
  1104,
  1106,
  1108,
];

function JournalTile({
  clock,
  index,
  moment,
  width,
  height,
  left,
  top,
}: {
  clock: SharedValue<number>;
  index: number;
  moment?: RecapMoment;
  width: number;
  height: number;
  left: number;
  top: number;
}) {
  const start = PHOTO_STARTS[index];
  const reveal = useAnimatedStyle(() => {
    const progress = journalPhotoEntry(clock.value, start);
    return {
      opacity: Number(clock.value >= start),
      transform: [
        { translateY: height * 0.48 * (1 - progress) },
        { scale: Math.max(0.015, progress) },
      ],
    };
  });
  return (
    <Animated.View
      style={[styles.absolute, { width, height, left, top }, reveal]}
    >
      <MomentPhoto moment={moment} style={StyleSheet.absoluteFill} />
    </Animated.View>
  );
}

function JournalGallery({
  clock,
  width,
  height,
  moments,
}: {
  clock: SharedValue<number>;
  width: number;
  height: number;
  moments: RecapMoment[];
}) {
  const tileWidth = width * 0.29;
  const tileHeight = height * 0.25;
  const half = tileHeight * 0.475;
  const scroll = useAnimatedStyle(() => ({
    transform: [
      {
        translateX:
          width *
          keys(
            clock.value,
            [1097, 1100, 1104, 1108, 1112, 1120, 1143],
            [0, 0.06, 0.23, 0.48, 0.65, 0.78, 0.83],
          ),
      },
    ],
  }));
  const reveal = useAnimatedStyle(() => ({
    opacity: ramp(clock.value, J.response - 0.5, 1104),
    width: width * 0.82 * ramp(clock.value, J.response - 0.5, 1114),
  }));
  const specs = [
    [0.63, 0, tileWidth, tileHeight],
    [0.32, 0, tileWidth, tileHeight],
    [0.01, 0, tileWidth, tileHeight],
    [-0.3, 0, tileWidth, half],
    [-0.3, tileHeight - half, tileWidth, half],
    [-0.61, 0, tileWidth, tileHeight],
  ];
  return (
    <View
      style={[
        styles.absolute,
        { top: height * 0.55, width, height: tileHeight * 1.55 },
      ]}
    >
      <Animated.View style={[StyleSheet.absoluteFill, scroll]}>
        {specs.map(([x, top, w, h], index) => (
          <JournalTile
            key={index}
            clock={clock}
            index={index}
            moment={moments[index % Math.max(1, moments.length)]}
            left={width * x}
            top={top}
            width={w}
            height={h}
          />
        ))}
      </Animated.View>
      <Animated.View
        style={[
          styles.response,
          { left: width * 0.08, top: tileHeight + height * 0.035 },
          reveal,
        ]}
      >
        <Text
          allowFontScaling={false}
          style={[
            styles.copy,
            { width: width * 0.82, fontSize: width * 0.048 },
          ]}
        >
          A few moments that made this year yours.
        </Text>
      </Animated.View>
    </View>
  );
}

function JournalPanel({
  stage,
  moments,
  givenName,
}: {
  stage: JournalStage;
  moments: RecapMoment[];
  givenName?: string;
}) {
  const { clock, width, height } = stage;
  const portrait = height > width;
  const panelWidth = Math.min(width * (portrait ? 0.75 : 0.43), height * 0.72);
  const panelHeight = height * (portrait ? 0.68 : 0.87);
  const font = panelWidth * 0.079;
  const panel = useAnimatedStyle(() => ({
    opacity: Number(clock.value >= J.panelIn && clock.value < J.title),
    transform: [
      { translateY: height * journalPanelY(clock.value) },
      {
        scale: 1 + (journalPanelZoom(clock.value) - 1) * (portrait ? 0.45 : 1),
      },
    ],
  }));
  const scroll = useAnimatedStyle(() => ({
    transform: [
      {
        translateY:
          -panelHeight *
          keys(
            clock.value,
            [1088, 1090, 1093, 1096, 1100, 1113, 1143],
            [0, 0.035, 0.15, 0.3, 0.41, 0.41, 0.435],
          ),
      },
    ],
  }));
  const mark = useAnimatedStyle(() => {
    const frame = clock.value;
    return {
      opacity: ramp(frame, J.mark - 0.5, 996),
      transform: [
        {
          scale: keys(
            frame,
            [991, 992, 994, 996, 999],
            [0, 0.05, 0.35, 0.85, 1],
          ),
        },
      ],
    };
  });
  const eyebrow = useAnimatedStyle(() => ({
    opacity: ramp(clock.value, J.eyebrow - 0.5, 999),
  }));
  const headline = useAnimatedStyle(() => ({
    width:
      panelWidth *
      keys(
        clock.value,
        [1002, 1003, 1005, 1007, 1009, 1011, 1013],
        [0, 0.18, 0.29, 0.42, 0.54, 0.67, 0.88],
      ),
  }));
  return (
    <Animated.View
      style={[
        styles.paper,
        {
          left: (width - panelWidth) / 2,
          top: height * (portrait ? 0.17 : 0.13),
          width: panelWidth,
          height: panelHeight,
          borderRadius: panelWidth * 0.095,
        },
        panel,
      ]}
    >
      <Animated.View style={[StyleSheet.absoluteFill, scroll]}>
        <View
          style={[
            styles.absolute,
            { width: panelWidth, height: panelHeight * 0.44 },
          ]}
        >
          <Wash id="panel" />
        </View>
        <Animated.View
          style={[
            styles.mark,
            {
              top: panelHeight * 0.12,
              width: panelWidth * 0.16,
              height: panelWidth * 0.15,
            },
            mark,
          ]}
        >
          <Svg width="100%" height="100%" viewBox="0 0 64 64">
            <Defs>
              <SvgLinearGradient id="gemini" x1="0%" y1="100%" x2="100%" y2="0%">
                <Stop offset="0" stopColor="#9055DD" />
                <Stop offset="0.49" stopColor="#5489FF" />
                <Stop offset="1" stopColor="#64C8FF" />
              </SvgLinearGradient>
            </Defs>
            <SvgPath
              d="M32 0C35 18 46 29 64 32C46 35 35 46 32 64C29 46 18 35 0 32C18 29 29 18 32 0Z"
              fill="url(#gemini)"
            />
          </Svg>
        </Animated.View>
        <Animated.Text
          allowFontScaling={false}
          style={[
            styles.eyebrow,
            styles.headlineAnchor,
            { top: panelHeight * 0.28, fontSize: font * 0.59 },
            eyebrow,
          ]}
        >
          {givenName ? `Hi, ${givenName}` : 'Hi there'}
        </Animated.Text>
        <View style={[styles.headlineAnchor, { top: panelHeight * 0.34 }]}>
          <Animated.View style={[styles.typedMask, headline]}>
            <Text
              allowFontScaling={false}
              numberOfLines={1}
              style={[
                styles.copy,
                { width: panelWidth * 0.88, fontSize: font * 0.78 },
              ]}
            >
              What stayed with you?
            </Text>
          </Animated.View>
        </View>
        <Prompt clock={clock} width={panelWidth} top={panelHeight * 0.44} />
        <View
          style={[
            styles.absolute,
            { top: panelHeight * 0.05, width: panelWidth },
          ]}
        >
          <JournalGallery
            clock={clock}
            width={panelWidth}
            height={panelHeight}
            moments={moments}
          />
        </View>
      </Animated.View>
    </Animated.View>
  );
}

function JournalHandoff({ clock, width, height, unit }: JournalStage) {
  const size = unit * 0.061;
  const waveWidth = width * 0.4;
  const waveHeight = size * 0.66;
  const travel = useAnimatedStyle(() => ({
    opacity: Number(clock.value >= J.title && clock.value < J.waveGone),
    transform: [
      {
        translateX:
          width *
          keys(
            clock.value,
            [1144, 1159, 1163, 1166, 1168, 1171, 1174],
            [0, 0, -0.08, -0.23, -0.62, -0.88, -1.15],
          ),
      },
    ],
  }));
  const title = useAnimatedStyle(() => ({
    transform: [
      { translateY: size * (1 - ramp(clock.value, J.title - 1, J.title + 3)) },
    ],
  }));
  const accent = useAnimatedStyle(() => ({
    opacity: Number(clock.value >= J.titleAccent),
    transform: [
      {
        translateY:
          size * (1 - ramp(clock.value, J.titleAccent - 1, J.titleAccent + 3)),
      },
    ],
  }));
  const trace = useDerivedValue(() =>
    keys(
      clock.value,
      [1150, 1152, 1157, 1161, 1164, 1168, 1171],
      [0, 0.008, 0.065, 0.18, 0.46, 0.85, 1],
    ),
  );
  const path =
    `M 1 ${waveHeight * 0.56} ` +
    Array.from({ length: 4 }, (_, index) => {
      const span = (waveWidth - 2) / 4;
      const start = 1 + index * span;
      return `C ${start + span * 0.28} 1 ${start + span * 0.72} ${
        waveHeight - 1
      } ${start + span} ${waveHeight * 0.56}`;
    }).join(' ');
  return (
    <Animated.View
      style={[
        styles.handoff,
        { top: height * 0.45, left: width * 0.13, gap: size * 0.25 },
        travel,
      ]}
    >
      <Animated.Text
        allowFontScaling={false}
        style={[styles.copy, { fontSize: size }, title]}
      >
        This was
      </Animated.Text>
      <Animated.Text
        allowFontScaling={false}
        style={[styles.eyebrow, { fontSize: size }, accent]}
      >
        your year
      </Animated.Text>
      <Canvas style={{ width: waveWidth, height: waveHeight }}>
        <Path
          path={path}
          end={trace}
          style="stroke"
          strokeWidth={2}
          strokeCap="round"
        >
          <LinearGradient
            start={{ x: 0, y: 0 }}
            end={{ x: waveWidth, y: 0 }}
            colors={['#4F966D', '#B4C64E', '#E38068']}
          />
        </Path>
      </Canvas>
    </Animated.View>
  );
}

function YearDigits({ year, size }: { year: number; size: number }) {
  const digits = String(year);
  return (
    <View style={styles.yearLines}>
      {[digits.slice(0, 2), digits.slice(2)].map((line, index) => (
        <Text key={index} allowFontScaling={false}
          style={[styles.year, { fontSize: size, lineHeight: size * 0.88 }]}>
          {line}
        </Text>
      ))}
    </View>
  );
}

function YearCover({
  stage,
  year,
  moments,
  milestoneCover,
}: {
  stage: JournalStage;
  year: number;
  moments: RecapMoment[];
  milestoneCover?: RecapMoment;
}) {
  const { clock, width, height, unit } = stage;
  const portrait = height > width;
  const previewWidth = Math.min(
    width * (portrait ? 0.80 : 0.33),
    height * 0.65,
  );
  const previewHeight = height * (portrait ? 0.6 : 0.88);
  const previewTop = (height - previewHeight) / 2;
  const inset = previewWidth * 0.057;
  const header = previewWidth * 0.23;
  const tileWidth = previewWidth * 0.51;
  const tileHeight = previewHeight * 0.40;
  const tileCenterX = (width - previewWidth) / 2 + inset + tileWidth / 2;
  const tileCenterY = previewTop + inset + header + tileHeight / 2;
  const preview = useAnimatedStyle(() => ({
    opacity: Number(clock.value >= J.preview && clock.value < J.coverFull),
    transform: [
      {
        translateX:
          width *
          keys(
            clock.value,
            [1167, 1168, 1169, 1171, 1174, 1177],
            [0.46, 0.26, 0.15, 0.064, 0.017, 0],
          ),
      },
    ],
  }));
  const progress = useDerivedValue(() => journalCoverProgress(clock.value));
  const cover = useAnimatedStyle(() => {
    const p = progress.value;
    return {
      opacity: Number(clock.value >= J.cover && clock.value <= J.end),
      transform: [
        { translateX: (tileCenterX - width / 2) * (1 - p) },
        { translateY: (tileCenterY - height / 2) * (1 - p) },
        { scaleX: tileWidth / width + (1 - tileWidth / width) * p },
        { scaleY: tileHeight / height + (1 - tileHeight / height) * p },
      ],
    };
  });
  const coverDetails = useAnimatedStyle(() => ({ opacity: ramp(progress.value, 0.06, 0.55) }));
  const font = Math.min(unit * (portrait ? 0.61 : 0.44), height * 0.30);
  const photoWidth = unit * 0.28;
  const interactiveCover = !!milestoneCover;
  const photoVisibility = useAnimatedStyle(() => ({
    opacity: interactiveCover ? Number(clock.value < J.end) : 1,
  }));
  const coverMoment = milestoneCover ??
    moments.find(moment => moment.photo && moment.kind !== 'gym') ?? moments[0];
  return (
    <>
      <Animated.View
        style={[
          styles.paper,
          styles.preview,
          {
            left: (width - previewWidth) / 2,
            top: previewTop,
            width: previewWidth,
            height: previewHeight,
            padding: inset,
          },
          preview,
        ]}
      >
        <View style={[styles.previewHeader, { height: header }]}>
          <Text allowFontScaling={false} style={[styles.eyebrow, { fontSize: previewWidth * 0.05 }]}>FitLens</Text>
          <Text allowFontScaling={false} style={[styles.copy, { fontSize: previewWidth * 0.097 }]}>Your year in motion</Text>
        </View>
        <View
          style={[
            styles.previewPhotos,
            { height: tileHeight, gap: inset * 0.48, marginBottom: inset * 0.48 },
          ]}
        >
          <View style={[styles.previewFeatured, { width: tileWidth }]}>
            <YearDigits year={year} size={Math.min(tileWidth * 0.69, tileHeight * 0.50)} />
          </View>
          <MomentPhoto moment={coverMoment} style={styles.flex} />
        </View>
        <View
          style={[
            styles.previewPhotos,
            { flex: 1, gap: inset * 0.48 },
          ]}
        >
          <MomentPhoto moment={moments[1] ?? coverMoment} style={styles.flex} />
          <MomentPhoto moment={moments[2] ?? moments[1] ?? coverMoment} style={styles.flex} />
        </View>
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, styles.cover, cover]}>
        <Animated.View style={[StyleSheet.absoluteFill, coverDetails]}>
          <Text
            allowFontScaling={false}
            style={[
              styles.coverCaption,
              { top: height * 0.13, fontSize: unit * 0.047 },
            ]}
          >
            FitLens Yearly Recap
          </Text>
        </Animated.View>
        <View style={[styles.digits, { top: height * 0.47 - font * 0.88 }]}>
          <YearDigits year={year} size={font} />
        </View>
        <Animated.View style={[StyleSheet.absoluteFill, coverDetails]}>
          <Animated.View
            style={[
              styles.coverPhoto,
              {
                width: photoWidth,
                height: photoWidth * 1.34,
                left: (width - photoWidth) / 2,
                top: height * 0.47 - photoWidth * 0.62,
              },
              photoVisibility,
            ]}
          >
            <MomentPhoto moment={coverMoment} style={StyleSheet.absoluteFill} />
          </Animated.View>
        </Animated.View>
      </Animated.View>
    </>
  );
}

export function YearlyRecapJournal({
  stage,
  year,
  moments,
  skipPanel = false,
  milestoneCover,
  givenName,
}: {
  stage: JournalStage;
  year: number;
  givenName?: string;
  moments: RecapMoment[];
  skipPanel?: boolean;
  milestoneCover?: RecapMoment;
}) {
  const picked = React.useMemo(() => {
    const photographed = moments.filter(moment => moment.photo);
    return (photographed.length ? photographed : moments).slice(0, 6);
  }, [moments]);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {!skipPanel && <JournalPanel stage={stage} moments={picked} givenName={givenName} />}
      <JournalHandoff {...stage} />
      <YearCover stage={stage} year={year} moments={picked} milestoneCover={milestoneCover} />
    </View>
  );
}

const styles = StyleSheet.create({
  absolute: { position: 'absolute' },
  paper: {
    position: 'absolute',
    backgroundColor: '#FFFFFC',
    borderWidth: 1,
    borderColor: '#CBD8C8',
    overflow: 'hidden',
  },
  mark: {
    position: 'absolute',
    alignSelf: 'center',
  },
  eyebrow: {
    ...insightsRounded('semibold'),
    color: GREEN,
    includeFontPadding: false,
  },
  copy: {
    ...insightsRounded('semibold'),
    color: INK,
    includeFontPadding: false,
  },
  headlineAnchor: { position: 'absolute', left: '9%' },
  prompt: { position: 'absolute', alignSelf: 'center' },
  glow: {
    position: 'absolute',
    left: '-16%',
    right: '-16%',
    top: -44,
    bottom: -31,
    borderRadius: 60,
    overflow: 'hidden',
  },
  bubble: {
    borderRadius: 14,
    paddingHorizontal: '7%',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  hint: {
    position: 'absolute',
    left: '7%',
    color: INK,
    ...insightsRounded('medium'),
    includeFontPadding: false,
  },
  typed: { position: 'absolute', left: '7%' },
  typedMask: { overflow: 'hidden', borderRightColor: INK },
  typedText: { color: INK, fontFamily: 'monospace', includeFontPadding: false },
  response: { position: 'absolute', overflow: 'hidden' },
  photo: { overflow: 'hidden', borderRadius: 9, justifyContent: 'center' },
  photoImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
  },
  photoLabel: {
    ...insightsRounded('semibold'),
    color: 'white',
    fontSize: 10,
    paddingHorizontal: 5,
    textAlign: 'center',
  },
  handoff: { position: 'absolute', alignItems: 'center', flexDirection: 'row' },
  previewPhotos: { flexDirection: 'row' },
  previewHeader: { justifyContent: 'center', gap: 4 },
  preview: { borderRadius: 18 },
  flex: { flex: 1 },
  previewFeatured: {
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COVER_GOLD,
  },
  cover: { overflow: 'hidden', backgroundColor: COVER_GOLD },
  coverCaption: {
    position: 'absolute',
    width: '100%',
    textAlign: 'center',
    color: INK,
    ...insightsRounded('semibold'),
  },
  digits: { position: 'absolute', alignSelf: 'center', alignItems: 'center' },
  yearLines: { alignItems: 'center' },
  year: {
    ...insightsRounded('heavy'),
    includeFontPadding: false,
    color: '#FFFFFF',
  },
  coverPhoto: {
    transform: [{ rotate: '-7deg' }],
    position: 'absolute',
    borderWidth: 3,
    borderColor: '#FFFFEE',
    borderRadius: 9,
    overflow: 'hidden',
  },
});
