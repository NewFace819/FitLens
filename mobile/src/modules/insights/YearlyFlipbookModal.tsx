/**
 * YearlyFlipbookModal — Locket Rewind / BeReal Recap inspired Yearly Flipbook Player.
 * Uses preloaded Skia textures + a single fullscreen Canvas (ambient blur + scaled unit squircle)
 * for zero-flicker 380ms frame switching.
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type ImageSourcePropType,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { insightsRounded, insightsText } from './insights-fonts';
import {
  playRecapMusic,
  RECAP_MUSIC_CREDIT,
  setRecapMusicMuted,
  stopRecapMusic,
} from './recap-audio';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
} from 'react-native-reanimated';
import {
  Blur,
  Canvas,
  Fill,
  Group,
  Image as SkiaImage,
  Path as SkiaPath,
  type SkImage,
} from '@shopify/react-native-skia';
import { LiquidGlassView } from 'react-native-liquid-glassmorphism';
import type { FlipbookMomentFrame } from './sample-moments';
import { YearlyRecapIntro } from './YearlyRecapIntro';
import type { collectYearlyEnergy } from './yearly-activity-chapters';
import {
  getPhotoSourceKey,
  resolveSkiaImageSource,
  SkiaPhotoPreloader,
  UNIT_SQUIRCLE_PATH,
} from './squircle-geometry';

import type { RecapMoment } from './yearly-moments';
import type { WorkoutStory } from './yearly-workout-story';

const MIN_FLIPBOOK_PHOTOS = 4;
const DEFAULT_FRAME_MS = 380;

export function YearlyFlipbookModal({
  visible,
  year,
  frames,
  onClose,
  frameIntervalMs = DEFAULT_FRAME_MS,
  demoIntro = false,
  activityTotal,
  moments,
  energy,
  workouts,
  givenName,
}: {
  visible: boolean;
  /** The user's given name for the recap greetings; absent = a generic greeting. */
  givenName?: string;
  year: number;
  frames: FlipbookMomentFrame[];
  onClose: () => void;
  frameIntervalMs?: number;
  demoIntro?: boolean;
  activityTotal: number;
  moments: RecapMoment[];
  energy?: ReturnType<typeof collectYearlyEnergy>;
  workouts?: { personal: WorkoutStory; sample: WorkoutStory };
}) {
  const { width, height } = useWindowDimensions();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [loadedImages, setLoadedImages] = useState<Record<string, SkImage>>({});
  const sampleRecap = demoIntro;
  const showIntro = visible && (sampleRecap || activityTotal > 0);
  // Demo photos only in the labelled sample; a real recap without photos goes on without them.
  const useDemoPhotos = sampleRecap;

  const cardScale = useSharedValue(1);

  const handleImageReady = useCallback((key: string, img: SkImage) => {
    setLoadedImages((prev) => (prev[key] === img ? prev : { ...prev, [key]: img }));
  }, []);

  const uniquePhotoEntries = useMemo(() => {
    const map = new Map<string, ImageSourcePropType>();
    for (const f of frames) {
      const k = getPhotoSourceKey(f.photoSource);
      if (k && !map.has(k)) {
        map.set(k, f.photoSource);
      }
    }
    return Array.from(map.entries());
  }, [frames]);

  useEffect(() => {
    if (!visible) {
      setIndex(0);
      setPaused(false);
    }
  }, [visible]);

  useEffect(() => {
    if (visible) {
      setRecapMusicMuted(false);
      setMuted(false);
      playRecapMusic();
      return () => {
        stopRecapMusic();
      };
    }
    stopRecapMusic();
  }, [visible]);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      setRecapMusicMuted(next);
      return next;
    });
  }, []);

  useEffect(() => {
    if (!visible || showIntro || paused || frames.length < MIN_FLIPBOOK_PHOTOS) return;
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % frames.length);
    }, frameIntervalMs);
    return () => clearInterval(timer);
  }, [visible, showIntro, paused, frames.length, frameIntervalMs]);

  useEffect(() => {
    if (!visible || frames.length === 0) return;
    cardScale.value = withSequence(
      withSpring(0.98, { damping: 20, stiffness: 380 }),
      withSpring(1, { damping: 18, stiffness: 280 }),
    );
  }, [index, visible, frames.length, cardScale]);

  const animatedCardStyle = useAnimatedStyle(() => ({
    transform: [{ scale: cardScale.value }],
  }));

  const current = frames[index] ?? null;
  const currentKey = current ? getPhotoSourceKey(current.photoSource) : null;
  const currentSkImage = currentKey ? (loadedImages[currentKey] ?? null) : null;
  const cardSize = Math.min(340, Math.max(240, width - 48));
  const halfCard = cardSize / 2;

  return (
    <Modal
      visible={visible}
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      {showIntro ? (
        <YearlyRecapIntro
          year={year}
          frames={frames}
          demo={useDemoPhotos}
          activityTotal={activityTotal}
          sampleRecap={sampleRecap}
          moments={moments}
          energy={energy}
          workouts={workouts}
          givenName={givenName}
          onClose={onClose}
        />
      ) : (
        <View style={styles.root}>
        {/* Preload all Flipbook images once for instant zero-flicker 380ms stepping */}
        {uniquePhotoEntries.map(([key, source]) => (
          <SkiaPhotoPreloader
            key={key}
            sourceKey={key}
            source={source}
            onReady={handleImageReady}
          />
        ))}

        {/* Single Fullscreen Ambient Blur Canvas */}
        <Canvas style={StyleSheet.absoluteFill}>
          <Fill color="#0E1117" />
          {currentSkImage ? (
            <Group>
              <SkiaImage
                image={currentSkImage}
                x={0}
                y={0}
                width={width}
                height={height}
                fit="cover"
              >
                <Blur blur={42} mode="clamp" />
              </SkiaImage>
              <Fill color="rgba(10, 12, 18, 0.42)" />
            </Group>
          ) : null}
        </Canvas>

        <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
          {/* Top Bar */}
          <View style={styles.topBar}>
            <View>
              <Text style={styles.eyebrow}>{`${year} YEAR IN MOTION`}</Text>
              <Text style={styles.counterText}>
                {frames.length >= MIN_FLIPBOOK_PHOTOS
                  ? `${index + 1} / ${frames.length}`
                  : activityTotal === 0 ? 'Nothing recorded yet' : 'Flipbook Locked'}
              </Text>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close flipbook"
              onPress={onClose}
              style={styles.closeBtn}
            >
              <Text style={styles.closeBtnText}>✕</Text>
            </Pressable>
          </View>

          {frames.length < MIN_FLIPBOOK_PHOTOS || !current ? (
            <View style={styles.thresholdCard}>
              <Text style={styles.thresholdTitle}>
                {activityTotal === 0 ? 'Your year starts with one workout' : 'Not enough workout photos'}
              </Text>
              <Text style={styles.thresholdBody}>
                {activityTotal === 0
                  ? 'Finish a workout or log an activity, and your year in motion shows up here with your own numbers.'
                  : `In order to generate your ${year} Flipbook video, you need at least ${MIN_FLIPBOOK_PHOTOS} post-workout photos logged across the year.`}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Ok"
                onPress={onClose}
                style={styles.thresholdBtn}
              >
                <Text style={styles.thresholdBtnText}>Got it</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.stage}>
              <Animated.View
                style={[
                  styles.cardWrap,
                  { width: cardSize, height: cardSize },
                  animatedCardStyle,
                ]}
              >
                <Canvas style={{ width: cardSize, height: cardSize }}>
                  {currentSkImage ? (
                    <Group
                      transform={[
                        { translateX: halfCard },
                        { translateY: halfCard },
                        { scale: halfCard - 2 },
                      ]}
                      clip={UNIT_SQUIRCLE_PATH}
                    >
                      <SkiaImage
                        image={currentSkImage}
                        x={-1}
                        y={-1}
                        width={2}
                        height={2}
                        fit="cover"
                      />
                      <SkiaPath
                        path={UNIT_SQUIRCLE_PATH}
                        color="rgba(255,255,255,0.22)"
                        style="stroke"
                        strokeWidth={0.012}
                      />
                    </Group>
                  ) : null}
                </Canvas>

                <LiquidGlassView
                  style={styles.timeGlassPill}
                  variant="clear"
                  borderRadius={16}
                  tintColor="rgba(255, 255, 255, 0.24)"
                  intensity={55}
                >
                  <Text style={styles.timeGlassText}>
                    {`${current.durationLabel} at ${current.timeLabel}`}
                  </Text>
                </LiquidGlassView>

                <View style={styles.dateOverlay}>
                  <Text style={styles.dateStampText}>{current.dateBadge}</Text>
                  <Text style={styles.workoutTitleText} numberOfLines={1}>
                    {current.title}
                  </Text>
                </View>

                <View style={styles.gestureZones}>
                  <Pressable
                    accessibilityLabel="Previous moment"
                    onPress={() =>
                      setIndex((prev) => (prev - 1 + frames.length) % frames.length)
                    }
                    onLongPress={() => setPaused(true)}
                    onPressOut={() => setPaused(false)}
                    style={styles.gestureHalf}
                  />
                  <Pressable
                    accessibilityLabel="Next moment"
                    onPress={() => setIndex((prev) => (prev + 1) % frames.length)}
                    onLongPress={() => setPaused(true)}
                    onPressOut={() => setPaused(false)}
                    style={styles.gestureHalf}
                  />
                </View>
              </Animated.View>

              <View style={styles.controlsRow}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={paused ? 'Play flipbook' : 'Pause flipbook'}
                  onPress={() => setPaused((p) => !p)}
                  style={styles.controlPill}
                >
                  <Text style={styles.controlPillText}>
                    {paused ? '▶ Play' : '⏸ Pause'}
                  </Text>
                </Pressable>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Restart flipbook"
                  onPress={() => {
                    setIndex(0);
                    setPaused(false);
                  }}
                  style={styles.controlPill}
                >
                  <Text style={styles.controlPillText}>↺ Replay</Text>
                </Pressable>
              </View>

              <Text style={styles.hintText}>
                Hold to pause. Tap either edge to change days.
              </Text>
            </View>
          )}
        </SafeAreaView>
        </View>
      )}
      <SafeAreaView pointerEvents="box-none" style={styles.audioOverlay} edges={['top']}>
        <Pressable
          testID="recap-audio-toggle"
          accessibilityRole="button"
          accessibilityLabel={muted ? 'Unmute recap music' : 'Mute recap music'}
          accessibilityHint={RECAP_MUSIC_CREDIT}
          hitSlop={10}
          onPress={toggleMute}
          style={({ pressed }) => [styles.audioBtn, pressed && styles.audioBtnPressed]}
        >
          <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
            <Path
              d="M11 5 6 9H3v6h3l5 4V5Z"
              stroke="#FFFFFF"
              strokeWidth={1.9}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {muted ? (
              <Path
                d="m22 9-6 6m0-6 6 6"
                stroke="#FFFFFF"
                strokeWidth={1.9}
                strokeLinecap="round"
              />
            ) : (
              <Path
                d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"
                stroke="#FFFFFF"
                strokeWidth={1.9}
                strokeLinecap="round"
              />
            )}
          </Svg>
        </Pressable>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#0E1117',
  },
  safeArea: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 24,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 12,
  },
  eyebrow: {
    ...insightsRounded('heavy'),
    fontSize: 12,
    letterSpacing: 1.1,
    color: 'rgba(255,255,255,0.72)',
  },
  counterText: {
    ...insightsRounded('bold'),
    fontSize: 15,
    color: '#FFFFFF',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  stage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 22,
  },
  cardWrap: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeGlassPill: {
    position: 'absolute',
    top: 16,
    left: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  timeGlassText: {
    ...insightsRounded('semibold'),
    fontSize: 13,
    color: '#FFFFFF',
  },
  dateOverlay: {
    position: 'absolute',
    left: 20,
    right: 20,
    bottom: 20,
  },
  dateStampText: {
    ...insightsRounded('heavy'),
    fontSize: 22,
    color: '#FFFFFF',
    letterSpacing: 0.5,
    textShadowColor: 'rgba(0,0,0,0.45)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
  workoutTitleText: {
    ...insightsText('medium'),
    fontSize: 14,
    color: 'rgba(255,255,255,0.92)',
    marginTop: 2,
  },
  gestureZones: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    flexDirection: 'row',
  },
  gestureHalf: {
    flex: 1,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  controlPill: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  controlPillText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  hintText: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.6)',
    fontWeight: '500',
  },
  thresholdCard: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    gap: 12,
    marginBottom: 80,
  },
  thresholdTitle: {
    ...insightsRounded('bold'),
    fontSize: 20,
    color: '#FFFFFF',
  },
  thresholdBody: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.78)',
    textAlign: 'center',
    lineHeight: 20,
  },
  thresholdBtn: {
    marginTop: 6,
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
  },
  thresholdBtnText: {
    color: '#111827',
    fontWeight: '700',
    fontSize: 14,
  },
  audioOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    alignItems: 'flex-start',
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  audioBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(17, 24, 39, 0.45)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  audioBtnPressed: {
    opacity: 0.72,
  },
});
