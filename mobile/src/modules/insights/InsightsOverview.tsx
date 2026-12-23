import React, { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { type SharedValue, useAnimatedStyle } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { ClipPath, Defs, G, LinearGradient, Path, Stop, Text as SvgText } from 'react-native-svg';
import { TrainingGuides } from './TrainingGuides';
import { GeminiSpark } from './InsightsChatEffects';
import { insightsRounded, insightsText } from './insights-fonts';
import type { RecapCarouselMonth } from './monthly-recap-model';
import { FOCUS_CORAL_PALETTE } from './training-focus-model';
import { SQUIRCLE_PATH } from './year-paths';
import { YearlyRecapCover } from './YearlyRecapCover';

const SIDE_INSET = 20;
const CARD_GAP = 12;
const NEXT_CARD_PEEK = 16;
const MONTH_CARD_WIDTH = 352;
const MONTH_CARD_HEIGHT = 180;
const YEARLY_CARD_EXTRA_HEIGHT = 12;
const MONTH_COVER_SOURCE_HEIGHT = 200;
const MONTH_COVER_CORNER_WIDTH = 45;
const MONTH_COVER_CORNER_HEIGHT = 40;
const FOCUS_CARD_TITLE = 'Muscle Map';
// January through December. Keep the title side light and concentrate the color behind the year.
const MONTH_CARD_PALETTE = [
  ['#E4F5FF', '#8ECCFF', '#256AB7'],
  ['#F0E9FF', '#BDA3FF', '#6642B8'],
  ['#E2FFF1', '#83E3BE', '#08765F'],
  ['#EFFADB', '#B3E477', '#52750E'],
  ['#FFF8D5', '#FFDF70', '#976000'],
  ['#FFF0D2', '#FFC367', '#A45013'],
  ['#FFEBDA', '#FFA978', '#AE4D29'],
  ['#FFE8F0', '#FF9CBB', '#B32D62'],
  ['#FFF0D9', '#FFC18A', '#A45A2B'],
  ['#FFE9DE', '#F3A48F', '#A14739'],
  ['#F9E7FF', '#D9A7F7', '#8746A9'],
  ['#E1FAFF', '#89DCEC', '#1B728D'],
] as const;

// Contours from the Training Focus prototype, drawn in a 400 by 160 view box.
const FOCUS_ARTWORK_LAYERS = [
  {
    fill: '#FDEEE9',
    d: 'M321 0C329 27 291 34 288 65C285 97 229 101 201 122C179 140 101 151 48 160L136 160C188 150 248 132 270 113C295 96 308 87 311 65C315 43 333 26 336 0Z',
  },
  {
    fill: '#FFE5DF',
    d: 'M336 0C333 26 315 43 311 65C308 87 295 96 270 113C248 132 188 150 136 160L222 160C262 148 309 135 315 113C320 96 341 82 337 63C332 41 350 25 351 0Z',
  },
  {
    fill: FOCUS_CORAL_PALETTE[1],
    d: 'M351 0C350 25 332 41 337 63C341 82 320 96 315 113C309 135 262 148 222 160L302 160C338 145 331 131 346 112C364 90 356 80 360 61C365 39 369 21 366 0Z',
  },
  {
    fill: FOCUS_CORAL_PALETTE[2],
    d: 'M366 0C369 21 365 39 360 61C356 80 364 90 346 112C331 131 338 145 302 160L375 160C366 142 384 131 380 111C375 90 391 76 385 59C378 39 385 20 381 0Z',
  },
  {
    fill: FOCUS_CORAL_PALETTE[3],
    d: 'M381 0C385 20 378 39 385 59C391 76 375 90 380 111C384 131 366 142 375 160H400V0Z',
  },
];

function resizeCoverCoordinate(value: number, sourceLength: number, length: number, edge: number) {
  if (value <= edge) return value;
  const farEdge = sourceLength - edge;
  if (value >= farEdge) return value + (length - sourceLength);

  return edge + (value - edge) * (length - 2 * edge) / (sourceLength - 2 * edge);
}

function RecapCardBackground({
  fill,
  outline,
  coverScale,
  showFocusArtwork = false,
}: {
  fill: string;
  outline?: string;
  coverScale: number;
  showFocusArtwork?: boolean;
}) {
  const [size, setSize] = useState({ width: MONTH_CARD_WIDTH, height: MONTH_CARD_HEIGHT });
  const { width, height } = size;
  const verticalRatio = MONTH_CARD_HEIGHT / MONTH_COVER_SOURCE_HEIGHT;
  const scale = Math.min(
    coverScale,
    width / (2 * MONTH_COVER_CORNER_WIDTH),
    height / (2 * MONTH_COVER_CORNER_HEIGHT * verticalRatio),
  );
  const verticalScale = scale * verticalRatio;
  const coverWidth = width / scale;
  const coverHeight = height / verticalScale;

  // The cover path uses absolute x,y pairs. Resize its middle spans while preserving each corner.
  const path = SQUIRCLE_PATH.replace(/([\d.]+),([\d.]+)/g, (_, x: string, y: string) => {
    const cardX = resizeCoverCoordinate(Number(x), MONTH_CARD_WIDTH, coverWidth, MONTH_COVER_CORNER_WIDTH);
    const cardY = resizeCoverCoordinate(Number(y), MONTH_COVER_SOURCE_HEIGHT, coverHeight, MONTH_COVER_CORNER_HEIGHT);
    return `${cardX * scale},${cardY * verticalScale}`;
  });

  return (
    <View
      style={StyleSheet.absoluteFill}
      onLayout={({ nativeEvent: { layout } }) => {
        if (layout.width > 0 && layout.height > 0) {
          setSize((previous) =>
            previous.width === layout.width && previous.height === layout.height
              ? previous
              : { width: layout.width, height: layout.height },
          );
        }
      }}
      aria-hidden={true}
      importantForAccessibility="no"
      pointerEvents="none"
    >
      <Svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`}>
        <Path d={path} fill={fill} />
        {showFocusArtwork ? (
          <>
            <Defs>
              <ClipPath id="training-focus-cover">
                <Path d={path} />
              </ClipPath>
            </Defs>
            <G clipPath="url(#training-focus-cover)">
              <G transform={`scale(${width / 400}, ${height / 160})`}>
                {FOCUS_ARTWORK_LAYERS.map((layer) => (
                  <Path key={layer.fill} d={layer.d} fill={layer.fill} />
                ))}
              </G>
            </G>
          </>
        ) : null}
        {outline ? <Path d={path} fill="none" stroke={outline} /> : null}
      </Svg>
    </View>
  );
}

function MonthlyCard({
  month,
  width,
  onSelectMonth,
}: {
  month: RecapCarouselMonth;
  width: number;
  onSelectMonth: (monthKey: string) => void;
}) {
  const label = `${month.monthName} ${month.year} Monthly`;
  const clipId = `recap-${month.monthKey}`;
  const [coverTop, coverBase, yearColor] = MONTH_CARD_PALETTE[Number(month.monthKey.slice(5, 7)) - 1];
  const gradientId = `${clipId}-color`;
  const coverTransform = `scale(1, ${MONTH_CARD_HEIGHT / MONTH_COVER_SOURCE_HEIGHT})`;
  const contents = (
    <>
      <View
        style={StyleSheet.absoluteFill}
        aria-hidden={true}
        importantForAccessibility="no"
        pointerEvents="none"
      >
        <Svg
          width="100%"
          height="100%"
          viewBox={`0 0 ${MONTH_CARD_WIDTH} ${MONTH_CARD_HEIGHT}`}
          preserveAspectRatio="none"
        >
          <Defs>
            <ClipPath id={clipId}>
              <Path d={SQUIRCLE_PATH} transform={coverTransform} />
            </ClipPath>
            <LinearGradient id={gradientId} x1="4%" y1="0%" x2="100%" y2="100%">
              <Stop offset="0%" stopColor={coverTop} />
              <Stop offset="100%" stopColor={coverBase} />
            </LinearGradient>
          </Defs>
          {!month.hasData && <Path d={SQUIRCLE_PATH} transform={coverTransform} fill="#FFFFFF" />}
          <Path
            d={SQUIRCLE_PATH}
            transform={coverTransform}
            fill={`url(#${gradientId})`}
            fillOpacity={month.hasData ? 1 : 0.68}
          />
          <G clipPath={`url(#${clipId})`}>
            <SvgText
              x={164}
              y={182}
              fill={yearColor}
              fillOpacity={month.hasData ? 0.57 : 0.24}
              fontSize={174}
              fontFamily="SFProRounded-Bold"
              fontWeight={Platform.OS === 'android' ? undefined : 'bold'}
              letterSpacing={-3}
            >
              {String(month.year).slice(-2)}
            </SvgText>
          </G>
        </Svg>
      </View>
      <Text style={styles.monthTopLabel}>
        {month.sample ? 'Sample recap' : !month.hasData ? 'No activity' : month.soFar ? 'So far' : 'Monthly'}
      </Text>
      <Text
        style={styles.monthName}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.75}
      >
        {month.monthName}
      </Text>
    </>
  );
  const layout = [styles.monthCard, { width }];

  return month.hasData ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={month.sample ? `${label}, sample recap` : label}
      onPress={() => onSelectMonth(month.monthKey)}
      style={({ pressed }) => [layout, pressed && styles.pressed]}
    >
      {contents}
    </Pressable>
  ) : (
    <View accessible accessibilityLabel={`${label}, no activity`} style={layout}>
      {contents}
    </View>
  );
}

export function InsightsOverview({
  year,
  recapMonths,
  onSelectMonth,
  onOpenFlipbook,
  onOpenTrainingFocus,
  onOpenChat,
  chatHint,
  givenName,
}: {
  year: number;
  /** Shown on the yearly recap cover; absent = "Your Activity Recap". */
  givenName?: string;
  recapMonths: RecapCarouselMonth[];
  onSelectMonth: (monthKey: string) => void;
  onOpenFlipbook?: () => void;
  onOpenTrainingFocus?: () => void;
  onOpenChat?: () => void;
  chatHint?: SharedValue<number>;
}) {
  const { width: windowWidth, fontScale } = useWindowDimensions();
  const expandedWidth = Math.max(44, Math.min(windowWidth * 0.49, 72 + 84 * fontScale));
  const chatShellMotion = useAnimatedStyle(() => ({
    width: 44 + (expandedWidth - 44) * (chatHint?.value ?? 0),
  }));
  const chatLabelMotion = useAnimatedStyle(() => ({
    opacity: Math.max(0, ((chatHint?.value ?? 0) - 0.32) / 0.68),
  }));
  const cardWidth = Math.max(1, windowWidth - SIDE_INSET - CARD_GAP - NEXT_CARD_PEEK);
  const coverScale = cardWidth / MONTH_CARD_WIDTH;
  const yearlyCardHeight = MONTH_CARD_HEIGHT * coverScale + YEARLY_CARD_EXTRA_HEIGHT;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.heading}>
          <Text accessibilityRole="header" style={styles.title}>Insights</Text>
          {onOpenChat && (
            <View pointerEvents="box-none" style={[styles.chatAnchor, { width: expandedWidth }]}>
              <Animated.View style={[styles.chatShell, chatShellMotion]}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Ask FitLens"
                  onPress={onOpenChat}
                  style={({ pressed }) => [styles.chatButton, pressed && styles.pressed]}
                >
                  <Animated.Text
                    accessible={false}
                    numberOfLines={1}
                    style={[styles.chatLabel, chatLabelMotion]}
                  >
                    Ask FitLens
                  </Animated.Text>
                  <View style={styles.chatIcon} pointerEvents="none">
                    <GeminiSpark size={24} />
                  </View>
                </Pressable>
              </Animated.View>
            </View>
          )}
        </View>

        {onOpenTrainingFocus ? (
          <View style={styles.insetSection}>
            <Text accessibilityRole="header" style={styles.sectionTitle}>Training Focus</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={FOCUS_CARD_TITLE}
              onPress={onOpenTrainingFocus}
              style={({ pressed }) => [styles.focusCard, pressed && styles.pressed]}
            >
              <RecapCardBackground
                fill="#FFFAF8"
                outline="#FADFD7"
                coverScale={coverScale}
                showFocusArtwork
              />
              <Text style={styles.focusTitle}>{FOCUS_CARD_TITLE}</Text>
            </Pressable>
          </View>
        ) : null}

        <View>
          <Text accessibilityRole="header" style={[styles.sectionTitle, styles.carouselTitle]}>
            My Activity Recaps
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            decelerationRate="fast"
            snapToInterval={cardWidth + CARD_GAP}
            contentContainerStyle={styles.carouselContent}
          >
            {onOpenFlipbook && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${givenName ? `${givenName}’s` : 'Your'} Activity Recap ${year}`}
                onPress={onOpenFlipbook}
                style={({ pressed }) => [{ width: cardWidth, height: yearlyCardHeight }, pressed && styles.pressed]}
              >
                <YearlyRecapCover year={year} givenName={givenName} width={MONTH_CARD_WIDTH} height={MONTH_CARD_HEIGHT + YEARLY_CARD_EXTRA_HEIGHT} />
              </Pressable>
            )}
            {recapMonths.map((month) => (
              <MonthlyCard key={month.monthKey} month={month} width={cardWidth} onSelectMonth={onSelectMonth} />
            ))}
          </ScrollView>
        </View>
        <TrainingGuides />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F0F2EB',
  },
  scrollContent: {
    gap: 22,
    paddingTop: 16,
    paddingBottom: 20,
  },
  title: {
    ...insightsRounded('bold'),
    color: '#27362D',
    fontSize: 32,
    lineHeight: 38,
    letterSpacing: 0.1,
  },
  heading: {
    marginHorizontal: SIDE_INSET,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  chatAnchor: { height: 44 },
  chatShell: {
    position: 'absolute',
    right: 0,
    top: 0,
    height: 44,
    overflow: 'hidden',
    borderRadius: 22,
    backgroundColor: '#E5EBDD',
  },
  chatButton: { flex: 1, justifyContent: 'center' },
  chatIcon: { position: 'absolute', right: 0, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  chatLabel: { ...insightsText('semibold'), color: '#27362D', fontSize: 14, marginLeft: 13, marginRight: 42, includeFontPadding: false },
  insetSection: {
    marginHorizontal: SIDE_INSET,
  },
  sectionTitle: {
    ...insightsRounded('semibold'),
    fontSize: 16.5,
    letterSpacing: 0.3,
    color: '#27362D',
    marginBottom: 10,
  },
  carouselTitle: {
    marginHorizontal: SIDE_INSET,
  },
  carouselContent: {
    alignItems: 'flex-end',
    paddingHorizontal: SIDE_INSET,
    gap: CARD_GAP,
  },
  monthCard: {
    aspectRatio: MONTH_CARD_WIDTH / MONTH_CARD_HEIGHT,
  },
  monthTopLabel: {
    ...insightsText('medium'),
    position: 'absolute',
    top: 17,
    left: 21,
    color: '#26302A',
    fontSize: 15,
    includeFontPadding: false,
  },
  monthName: {
    ...insightsRounded('bold'),
    position: 'absolute',
    bottom: 15,
    left: 21,
    maxWidth: '85%',
    color: '#000000',
    fontSize: 44,
    lineHeight: 50,
    letterSpacing: 0.4,
    includeFontPadding: false,
  },
  pressed: {
    opacity: 0.88,
  },
  focusCard: {
    minHeight: 94,
    justifyContent: 'center',
    paddingHorizontal: 19,
    paddingVertical: 15,
  },
  focusTitle: {
    ...insightsRounded('semibold'),
    color: '#1C231E',
    fontSize: 19,
    letterSpacing: 0.2,
    maxWidth: '72%',
    transform: [{ translateY: -4 }],
  },
});
