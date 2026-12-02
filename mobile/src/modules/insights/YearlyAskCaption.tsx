import React, { useMemo } from 'react';
import { Canvas, Group, LinearGradient, Text, matchFont, type SkFont } from '@shopify/react-native-skia';
import { Platform } from 'react-native';
import { useDerivedValue, type SharedValue } from 'react-native-reanimated';
import { easeOut, keys, ramp } from './yearly-intro-motion';
import { HIGHLIGHTS } from './yearly-highlight-motion';
import { JOURNAL } from './yearly-journal-motion';

const WORDS = ['FitLens', 'got', 'a', 'whole', 'lot', 'smarter'];
const ACCENT = 'conversational';
const INK = '#181818';
const COLORS = ['#6B77CD', '#8A64AD', '#A85995', '#C04E7D'];

// First exposed frames of each word on the 24 fps reference timeline.
const WORD_STARTS = [918.5, 919.3, 920.2, 920.8, 923.6, 925.2];
const WORD_RISE = [1, 0.73, 0.51, 0.35, 0.24, 0.15, 0.09, 0.04, 0];
const WORD_RISE_FRAMES = WORD_RISE.map((_, index) => index);
const LEAD_FRAMES = [948, 949, 950, 951, 952, 953, 954, 955, 959];
const CAPTION_SCALE_FRAMES = [919, 940, 944, 945, 946, 947];
const LETTER_RISE_FRAMES = [0, 1, 2, 3, 5, 7, 10];
const LETTER_RISE = [1.63, 1.09, 0.78, 0.53, 0.24, 0.08, 0];

type Clock = SharedValue<number>;

function advance(font: SkFont, text: string) {
  return font.getGlyphWidths(font.getGlyphIDs(text)).reduce((sum, width) => sum + width, 0);
}

function RisingWord({ clock, font, word, index, x, baseline, size }: {
  clock: Clock; font: SkFont; word: string; index: number; x: number; baseline: number; size: number;
}) {
  const y = useDerivedValue(() => baseline + size * keys(clock.value - WORD_STARTS[index], WORD_RISE_FRAMES, WORD_RISE));
  return <Text x={x} y={y} text={word} font={font} color={INK} />;
}

function AccentLetter({ clock, font, letter, index, x, baseline, size, startX, endX }: {
  clock: Clock; font: SkFont; letter: string; index: number; x: number; baseline: number; size: number;
  startX: number; endX: number;
}) {
  const start = HIGHLIGHTS.closingAccent - 0.35 + index * 0.51;
  const rise = useDerivedValue(() => keys(clock.value - start, LETTER_RISE_FRAMES, LETTER_RISE));
  const y = useDerivedValue(() => baseline + size * rise.value);
  const left = useDerivedValue(() => x - size * 0.3 * rise.value);
  const opacity = useDerivedValue(() => easeOut(ramp(clock.value, start, start + 3.6)));
  return (
    <Text x={left} y={y} text={letter} font={font} opacity={opacity}>
      <LinearGradient start={{ x: startX, y: 0 }} end={{ x: endX, y: 0 }} colors={COLORS} />
    </Text>
  );
}

export function YearlyAskCaption({ clock, width, height, unit }: { clock: Clock; width: number; height: number; unit: number }) {
  const { font, size, words, leadX, accentX, glyphs, accentEnd } = useMemo(() => {
    const fontOptions = { fontFamily: Platform.OS === 'android' ? 'sans-serif' : 'System', fontWeight: '500' } as const;
    const naturalSize = Math.min(unit * 0.075, 54);
    const nativeFont = matchFont({ ...fontOptions, fontSize: naturalSize });
    const naturalWidth = advance(nativeFont, WORDS.join(' '));
    const size = Math.min(naturalSize, naturalSize * width * 0.88 / naturalWidth);
    const font = size === naturalSize ? nativeFont : matchFont({ ...fontOptions, fontSize: size });
    const space = advance(font, ' ');
    let next = (width - advance(font, WORDS.join(' '))) / 2;
    const words = WORDS.map(word => {
      const x = next;
      next += advance(font, word) + space;
      return { word, x };
    });
    const leadWidth = advance(font, 'and');
    const accentWidth = advance(font, ACCENT);
    const leadX = (width - leadWidth - space - accentWidth) / 2;
    const accentX = leadX + leadWidth + space;
    next = accentX;
    const glyphs = Array.from(ACCENT, letter => {
      const x = next;
      next += advance(font, letter);
      return { letter, x };
    });
    return { font, size, words, leadX, accentX, glyphs, accentEnd: next };
  }, [unit, width]);
  const baseline = size * 1.93;
  const firstVisible = useDerivedValue(() => Number(clock.value >= HIGHLIGHTS.closingTitle && clock.value < HIGHLIGHTS.closingCut));
  const secondVisible = useDerivedValue(() => Number(clock.value >= HIGHLIGHTS.closingCut && clock.value < JOURNAL.panelIn));
  const firstMotion = useDerivedValue(() => [{
    scale: keys(clock.value, CAPTION_SCALE_FRAMES, [1.047, 1.006, 1, 0.978, 0.9, 0.69]),
  }]);
  const leadMotion = useDerivedValue(() => {
    const frame = clock.value;
    return [
      { translateX: -width * 0.265 * (1 - keys(frame, LEAD_FRAMES, [0, 0.367, 0.653, 0.79, 0.875, 0.924, 0.958, 0.975, 1])) },
      { scale: keys(frame, LEAD_FRAMES, [1.9, 1.59, 1.29, 1.17, 1.1, 1.045, 1.02, 1.01, 1]) },
    ];
  });

  return (
    <Canvas pointerEvents="none" style={{ position: 'absolute', left: 0, top: height / 2 - size * 1.59, width, height: size * 4.5 }}>
      <Group opacity={firstVisible}>
        <Group origin={{ x: width / 2, y: baseline - size * 0.3 }} transform={firstMotion}>
          <Group clip={{ x: 0, y: 0, width, height: baseline + size * 0.23 }}>
            {words.map(({ word, x }, index) => <RisingWord key={word} {...{ clock, font, word, index, x, baseline, size }} />)}
          </Group>
        </Group>
      </Group>
      <Group opacity={secondVisible}>
        <Group origin={{ x: leadX, y: baseline }} transform={leadMotion}>
          <Text x={leadX} y={baseline} text="and" font={font} color={INK} />
        </Group>
        {glyphs.map(({ letter, x }, index) => (
          <AccentLetter key={index} {...{ clock, font, letter, index, x, baseline, size }} startX={accentX} endX={accentEnd} />
        ))}
      </Group>
    </Canvas>
  );
}
