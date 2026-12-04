import React, { useMemo } from 'react';
import { Canvas, Group, RadialGradient, Rect, RoundedRect, Text as CanvasText, interpolateColors, matchFont } from '@shopify/react-native-skia';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect as SvgRect, Stop } from 'react-native-svg';
import Animated, { useAnimatedStyle, useDerivedValue, type SharedValue } from 'react-native-reanimated';
import { JOURNAL as J, journalPanelY } from './yearly-journal-motion';
import { keys, ramp } from './yearly-intro-motion';
import { workoutChatLayout, workoutChatScroll, workoutChatTypedCount, workoutChatZoom } from './yearly-workout-chat-motion';
import type { JournalStage } from './YearlyRecapJournal';

const QUESTION = ['How much did I lift this year,', 'and which muscles did I train most?'] as const;
const PLACEHOLDER = 'Ask about your workouts';
const INK = '#191921';
const BUBBLE = ['#E7EDF4', '#1455C7'];

function ChatQuestion({ clock, width, top }: { clock: SharedValue<number>; width: number; top: number }) {
  const pillWidth = width * 0.82;
  const surfaceHeight = width * 0.87;
  const y = surfaceHeight * 0.49;
  const baseHeight = width * 0.15;
  const lineHeight = width * 0.058;
  const inset = pillWidth * 0.075;
  const x = (width - pillWidth) / 2;
  const { font, advances, placeholderX } = useMemo(() => {
    const options = { fontFamily: Platform.OS === 'android' ? 'sans-serif' : 'System' };
    const initial = matchFont({ ...options, fontSize: width * 0.052 });
    const length = initial.getGlyphWidths(initial.getGlyphIDs(QUESTION[1])).reduce((sum, value) => sum + value, 0);
    const size = width * 0.052 * Math.min(1, (pillWidth - inset * 2 - 2) / length);
    const font = size < width * 0.052 ? matchFont({ ...options, fontSize: size }) : initial;
    const advances = QUESTION.map(line => {
      let total = 0;
      return [0, ...font.getGlyphWidths(font.getGlyphIDs(line)).map(advance => (total += advance))];
    });
    const placeholderX = (width - font.getGlyphWidths(font.getGlyphIDs(PLACEHOLDER)).reduce((sum, value) => sum + value, 0)) / 2;
    return { font, advances, placeholderX };
  }, [width, pillWidth, inset]);
  const typed = useDerivedValue(() => workoutChatTypedCount(clock.value, QUESTION[0].length + QUESTION[1].length));
  const firstCount = useDerivedValue(() => Math.min(typed.value, QUESTION[0].length));
  const secondCount = useDerivedValue(() => Math.max(0, typed.value - QUESTION[0].length));
  const first = useDerivedValue(() => QUESTION[0].slice(0, firstCount.value));
  const second = useDerivedValue(() => QUESTION[1].slice(0, secondCount.value));
  const focus = useDerivedValue(() => ramp(clock.value, 1039, 1048));
  const color = useDerivedValue(() => interpolateColors(focus.value, [0, 1], BUBBLE));
  const bubbleHeight = useDerivedValue(() => baseHeight + lineHeight * ramp(clock.value, 1050.5, 1053));
  const glow = useDerivedValue(() => keys(clock.value, [1038, 1041, 1046, 1073, 1081], [0, 0.2, 0.84, 0.7, 0]));
  const placeholder = useDerivedValue(() => 1 - ramp(clock.value, 1039, 1043));
  const cursorX = useDerivedValue(() => x + inset + (secondCount.value ? advances[1][secondCount.value] : advances[0][firstCount.value]) + 1);
  const cursorY = useDerivedValue(() => y + baseHeight * 0.27 + (secondCount.value ? lineHeight : 0));
  const cursorVisible = useDerivedValue(() => Number(clock.value >= 1043 && clock.value < 1061));
  const pillScale = useDerivedValue(() => keys(clock.value, [1014, 1015, 1016, 1017, 1019], [0.01, 0.15, 0.67, 0.92, 1]));
  const entrance = useAnimatedStyle(() => ({ opacity: Number(pillScale.value > 0.01), transform: [{ scale: pillScale.value }] }));

  return (
    <Animated.View style={[styles.absolute, { width, height: surfaceHeight, top: top - y }, entrance]}>
      <Canvas pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Group opacity={glow}>
          <Rect x={0} y={0} width={width} height={surfaceHeight}>
            <RadialGradient c={{ x: width * 0.53, y: surfaceHeight * 0.34 }} r={width * 0.295} colors={['#DC9DB791', '#DC9DB700']} />
          </Rect>
          <Rect x={0} y={0} width={width} height={surfaceHeight}>
            <RadialGradient c={{ x: width * 0.47, y: surfaceHeight * 0.68 }} r={width * 0.275} colors={['#8A80CB7D', '#8A80CB00']} />
          </Rect>
        </Group>
        <RoundedRect x={x} y={y} width={pillWidth} height={bubbleHeight} r={baseHeight * 0.48} color={color} />
        <CanvasText x={placeholderX} y={y + baseHeight * 0.62} text={PLACEHOLDER} font={font} color="#495464" opacity={placeholder} />
        <CanvasText x={x + inset} y={y + baseHeight * 0.62} text={first} font={font} color="#FFFFFF" />
        <CanvasText x={x + inset} y={y + baseHeight * 0.62 + lineHeight} text={second} font={font} color="#FFFFFF" />
        <Rect x={cursorX} y={cursorY} width={0.85} height={lineHeight * 0.8} color="#FFFFFF" opacity={cursorVisible} />
      </Canvas>
    </Animated.View>
  );
}

export function YearlyWorkoutChat({ stage, givenName }: { stage: JournalStage; givenName?: string }) {
  const { clock, width, height } = stage;
  const { left, top, panelWidth, panelHeight, promptTop, maxZoom } = workoutChatLayout(width, height);
  const starSize = panelWidth * 0.184;
  const zoom = useDerivedValue(() => workoutChatZoom(clock.value));
  const arrival = useDerivedValue(() => journalPanelY(clock.value));
  const visible = useDerivedValue(() => Number(clock.value >= J.panelIn) * (1 - ramp(clock.value, J.title, J.title + 6)));
  const scrollY = useDerivedValue(() => -panelHeight * workoutChatScroll(clock.value));
  const camera = useAnimatedStyle(() => {
    const progress = zoom.value;
    const scale = 1 + (maxZoom - 1) * progress;
    const focusOffset = promptTop + panelWidth * 0.075 - panelHeight / 2;
    return {
      opacity: visible.value,
      transform: [
        { translateY: height * arrival.value - height * 0.078 * progress - focusOffset * (scale - 1) },
        { scale },
      ],
    };
  });
  const scroll = useAnimatedStyle(() => ({ transform: [{ translateY: scrollY.value }] }));
  const star = useAnimatedStyle(() => ({
    opacity: ramp(clock.value, 992, 996),
    transform: [{ scale: keys(clock.value, [991, 993, 996, 999], [0.01, 0.18, 0.86, 1]) }],
  }));
  const greeting = useAnimatedStyle(() => ({ opacity: ramp(clock.value, 994, 999) }));
  const headline = useAnimatedStyle(() => ({
    opacity: ramp(clock.value, 1003, 1007),
    transform: [{ translateY: 4 * (1 - ramp(clock.value, 1003, 1014)) }],
  }));

  return (
    <Animated.View pointerEvents="none" style={[styles.panel, { left, top, width: panelWidth, height: panelHeight, borderRadius: panelWidth * 0.107 }, camera]}>
      <Animated.View style={[StyleSheet.absoluteFill, scroll]}>
        <View style={[styles.absolute, { width: panelWidth, height: panelHeight * 0.37 }]}>
          <Svg width="100%" height="100%">
            <Defs>
              <LinearGradient id="askHeader" x1="0%" y1="0%" x2="100%" y2="0%">
                <Stop offset="0" stopColor="#B8C7EE" /><Stop offset="1" stopColor="#EBBFD4" />
              </LinearGradient>
              <LinearGradient id="askHeaderFade" x1="0%" y1="0%" x2="0%" y2="100%">
                <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0" />
                <Stop offset="1" stopColor="#FFFFFF" stopOpacity="1" />
              </LinearGradient>
            </Defs>
            <SvgRect width="100%" height="100%" fill="url(#askHeader)" />
            <SvgRect width="100%" height="100%" fill="url(#askHeaderFade)" />
          </Svg>
        </View>
        <Animated.View style={[styles.star, { width: starSize, height: starSize, top: panelHeight * 0.115 }, star]}>
          <Svg width="100%" height="100%" viewBox="0 0 64 64">
            <Defs><LinearGradient id="askStar" x1="0%" y1="100%" x2="100%" y2="0%">
              <Stop offset="0" stopColor="#4B8CF0" /><Stop offset="0.54" stopColor="#7162BC" /><Stop offset="1" stopColor="#D33B75" />
            </LinearGradient></Defs>
            <Path d="M32 0C35 18 46 29 64 32C46 35 35 46 32 64C29 46 18 35 0 32C18 29 29 18 32 0Z" fill="url(#askStar)" />
          </Svg>
        </Animated.View>
        <Animated.Text allowFontScaling={false} style={[styles.centeredText, { top: panelHeight * 0.315, fontSize: panelWidth * 0.059, color: '#427ADB' }, greeting]}>
          {givenName ? <>Hi, <Text style={{ color: '#BC3F72' }}>{givenName}</Text></> : 'Hi there'}
        </Animated.Text>
        <Animated.Text allowFontScaling={false} numberOfLines={1} style={[styles.centeredText, { top: panelHeight * 0.42, fontSize: panelWidth * 0.068 }, headline]}>
          What can I help you with?
        </Animated.Text>
        <ChatQuestion clock={clock} width={panelWidth} top={promptTop} />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  absolute: { position: 'absolute' },
  panel: { position: 'absolute', backgroundColor: '#FFFFFF', borderColor: '#E2DFE6', borderWidth: 1, overflow: 'hidden' },
  star: { position: 'absolute', alignSelf: 'center' },
  centeredText: { position: 'absolute', left: 5, right: 5, textAlign: 'center', color: INK, includeFontPadding: false },
});
