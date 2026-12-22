import React, { type ComponentRef, useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  DeviceEventEmitter,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  requireNativeComponent,
  type ViewProps,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import Svg, { Path } from 'react-native-svg';
import { getReviews } from '../history/history';
import { ChatAtmosphere, ConnectionMarks, GeminiSpark } from './InsightsChatEffects';
import { InsightsReplyIndicator, type ReplyIndicatorMode, useReplyIndicatorImage } from './InsightsReplyIndicator';
import { ComposerGlow } from './InsightsComposerGlow';
import { InsightsChatWelcome } from './InsightsChatWelcome';
import { InsightsDictation } from './InsightsDictation';
import { insightsRounded, insightsText } from './insights-fonts';
import {
  askGemini,
  GeminiRequestError,
  getGeminiMode,
  askFitLensEnabled,
  insightsBackendUrl,
  monthlyGeminiContext,
  type GeminiMode,
} from './insights-gemini';
import {
  formatTimeTrained,
  type ActivityKind,
  type MonthlyRecapData,
} from './monthly-recap-model';
import { resolveDayMoment } from './sample-moments';

const AndroidKeyboardAnchor = Platform.OS === 'android'
  ? requireNativeComponent<ViewProps>('InsightsKeyboardAnchor')
  : null;

type RecapPhoto = {
  id: string;
  day: number;
  dateKey: string;
  monthName: string;
  year: number;
  title: string;
  kind: ActivityKind;
  durationSec: number;
  source: number | { uri: string };
  historyId?: string;
};

export function collectRecapPhotos(
  recap: MonthlyRecapData,
  sampleRecap: boolean,
): RecapPhoto[] {
  // Reviews are keyed by workout ID, so even a later check-in belongs to the original workout date.
  const reviewPhotos = new Map(
    sampleRecap
      ? []
      : getReviews().map(review => [review.historyId, review.photoUri]),
  );

  return recap.calendarDays.flatMap<RecapPhoto>(day => {
    const photos = day.items.flatMap<RecapPhoto>(item => {
      const uri =
        item.type === 'workout'
          ? reviewPhotos.get(item.id) ?? item.photoUri
          : item.photoUri;
      if (!uri || (!uri.startsWith('file://') && !uri.startsWith('content://')))
        return [];
      return [
        {
          id: `${item.type}-${item.id}`,
          day: day.day,
          dateKey: day.dateKey,
          monthName: recap.monthName,
          year: recap.year,
          title: item.title,
          kind: item.type === 'workout' ? ('gym' as const) : item.activityType,
          durationSec: item.durationSec,
          source: { uri },
          historyId: item.type === 'workout' ? item.id : undefined,
        },
      ];
    });
    if (photos.length || !sampleRecap || !day.primaryKind) return photos;

    const moment = resolveDayMoment(day, true);
    if (typeof moment?.photoSource !== 'number') return [];
    return [
      {
        id: `sample-${day.dateKey}`,
        day: day.day,
        dateKey: day.dateKey,
        monthName: recap.monthName,
        year: recap.year,
        title: moment.title,
        kind: day.primaryKind,
        durationSec: Math.max(0, ...day.items.map(item => item.durationSec)),
        source: moment.photoSource,
        historyId: undefined,
      },
    ];
  });
}

export function selectPhotoHighlights(
  candidates: readonly RecapPhoto[],
): RecapPhoto[] {
  const ranked = [...candidates].sort(
    (a, b) =>
      b.durationSec - a.durationSec || a.dateKey.localeCompare(b.dateKey),
  );
  const days = new Set<string>();
  const sources = new Set<number | string>();
  const highlights: RecapPhoto[] = [];
  for (const photo of ranked) {
    const source =
      typeof photo.source === 'number' ? photo.source : photo.source.uri;
    if (days.has(photo.dateKey) || sources.has(source)) continue;
    days.add(photo.dateKey);
    sources.add(source);
    highlights.push(photo);
    if (highlights.length === 3) break;
  }
  return highlights.sort((a, b) => a.dateKey.localeCompare(b.dateKey));
}

type Reply = { text: string; photos?: RecapPhoto[]; geminiMode?: GeminiMode; retryAt?: number };
type Turn = { id: number; question: string; reply: Reply | null; indicatorMode: ReplyIndicatorMode };
const GRADIENT_TEST_PROMPT = /^(?:test\s+)?gradient\s+(3|6)\s*s(?:\s+(vector|compare))?$/i;

function localQuestion(question: string) {
  const text = question.toLowerCase();
  return /\b(?:photos?|pictures?|images?|most active month)\b|ảnh|tháng.*(?:đều nhất|nhiều nhất)/.test(text)
    || /\b(?:how many|how much|how far|how long)\b.*\b(?:workouts?|sessions?|active days|running|run|training time|trained)\b|bao nhiêu buổi|chạy.*bao xa/.test(text)
    || /^(?:what contributed to my training time|which exercises contributed)/.test(text);
}

function geminiFailure(error: unknown): Reply {
  const failure = error instanceof GeminiRequestError ? error : new GeminiRequestError('offline');
  const seconds = Math.ceil(failure.retryAfterSeconds);
  const retryAt = Date.now() + seconds * 1000;
  switch (failure.code) {
    case 'rate_limited':
      return { text: `Gemini has reached its request limit.${seconds ? ` Try again in ${seconds}s.` : ' Try again in a moment.'}`, retryAt };
    case 'server_busy':
    case 'provider_busy':
      return { text: `Ask FitLens is temporarily busy.${seconds ? ` Try again in ${seconds}s.` : ''}`, retryAt };
    case 'provider_configuration':
    case 'not_configured':
      return { text: 'Gemini could not connect. Check the backend key and model in your preview setup.' };
    case 'response_blocked':
      return { text: 'Gemini could not answer that question. Try rephrasing it.' };
    case 'timeout':
      return { text: 'Gemini took too long to respond.', retryAt };
    default:
      return { text: 'Gemini is unavailable right now. Check your preview connection and try again.', retryAt };
  }
}
const MONTH_NAMES = [
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
];

export type InsightsChatContext = {
  title: string;
  detail: string;
  opening?: string;
  recap?: MonthlyRecapData;
  photos?: {
    candidates: RecapPhoto[];
    highlights: RecapPhoto[];
    sample: boolean;
  };
};

export function InsightPrompt({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={styles.insightPrompt}
    >
      <Text style={styles.link}>{label} ›</Text>
    </Pressable>
  );
}

function photoReply(
  photos: RecapPhoto[],
  month: string,
  running = false,
): Reply {
  const subject = running ? 'running' : 'check-in';
  if (!photos.length)
    return { text: `There are no ${subject} photos from ${month}.` };
  const count = photos.length;
  return {
    text: `${count === 1 ? 'Here’s' : 'Here are'} ${count} ${subject} photo${
      count === 1 ? '' : 's'
    } from ${month}.`,
    photos,
  };
}

function answerLocally(
  question: string,
  context: InsightsChatContext | undefined,
  recaps: readonly MonthlyRecapData[],
  currentMonthKey: string,
): Reply {
  const normalized = question.toLowerCase();
  const latest = [...recaps]
    .filter(item => item.totalSessions > 0)
    .sort((a, b) => b.monthKey.localeCompare(a.monthKey));
  const explicitYear = normalized.match(/\b20\d{2}\b/)?.[0];
  const currentYear = Number(currentMonthKey.slice(0, 4));
  const year =
    explicitYear ??
    String(
      /last year|năm ngoái/.test(normalized) ? currentYear - 1 : currentYear,
    );
  const monthNumber =
    Number(normalized.match(/tháng\s+(1[0-2]|[1-9])\b/)?.[1]) ||
    MONTH_NAMES.findIndex(name =>
      new RegExp(
        name === 'may' ? '\\bin may\\b|\\bmay\\s+20\\d{2}\\b' : `\\b${name}\\b`,
      ).test(normalized),
    ) + 1;
  const previousMonth = new Date(
    Number(currentMonthKey.slice(0, 4)),
    Number(currentMonthKey.slice(5)) - 2,
    1,
  );
  const previousMonthKey = `${previousMonth.getFullYear()}-${String(
    previousMonth.getMonth() + 1,
  ).padStart(2, '0')}`;
  const requestedMonthKey = monthNumber
    ? `${year}-${String(monthNumber).padStart(2, '0')}`
    : /last month|tháng trước/.test(normalized)
    ? previousMonthKey
    : /this month|tháng này/.test(normalized)
    ? currentMonthKey
    : null;
  const annual =
    !requestedMonthKey &&
    (/\b(?:year|annual)\b|năm/.test(normalized) || Boolean(explicitYear));
  const recap = requestedMonthKey
    ? recaps.find(item => item.monthKey === requestedMonthKey)
    : context?.recap ?? latest[0];
  const yearRecaps = latest.filter(item => String(item.year) === year);
  const running = /\brun(?:s|ning)?\b|chạy/.test(normalized);
  if (
    /most active month|active month|tháng.*(?:đều nhất|nhiều nhất)/.test(
      normalized,
    )
  ) {
    const ranked = [...yearRecaps]
      .filter(item => item.activeDays > 0)
      .sort((a, b) => b.activeDays - a.activeDays);
    const best = ranked[0];
    if (!best) return { text: `There are no logged active days in ${year}.` };
    const tied = ranked.filter(item => item.activeDays === best.activeDays);
    return {
      text:
        tied.length === 1
          ? `${best.monthName} was your most active month of ${year}, with ${best.activeDays} active days.`
          : `${tied
              .map(item => item.monthName)
              .join(', ')} tied for your most active month of ${year}, with ${
              best.activeDays
            } active days each.`,
    };
  }
  if (
    running &&
    /\b(distance|far|km|kilomet(?:er|re)s?)\b|bao xa/.test(normalized)
  ) {
    const scoped = annual ? yearRecaps : recap ? [recap] : [];
    const label = annual ? year : recap?.monthName ?? 'that month';
    const distance = scoped
      .flatMap(item => item.calendarDays)
      .flatMap(day => day.items)
      .reduce(
        (total, item) =>
          item.type === 'activity' && item.activityType === 'run'
            ? total + (item.distanceKm ?? 0)
            : total,
        0,
      );
    return {
      text:
        distance > 0
          ? `You logged ${new Intl.NumberFormat('en', {
              maximumFractionDigits: 1,
            }).format(distance)} km of running in ${label}.`
          : `There’s no recorded running distance for ${label}.`,
    };
  }
  if (/\b(photos?|pictures?|images?)\b|ảnh/.test(normalized)) {
    if (annual) {
      const photos = yearRecaps
        .flatMap(item => collectRecapPhotos(item, false))
        .filter(photo => !running || photo.kind === 'run');
      return photoReply(selectPhotoHighlights(photos), year, running);
    }
    if (!context && !requestedMonthKey && !annual) {
      for (const month of latest) {
        const photos = collectRecapPhotos(month, false).filter(
          photo => !running || photo.kind === 'run',
        );
        if (photos.length)
          return photoReply(
            selectPhotoHighlights(photos),
            month.monthName,
            running,
          );
      }
      return { text: 'There are no check-in photos saved on this device yet.' };
    }
    if (!recap) return { text: 'There are no check-in photos for that month.' };
    const candidates =
      context?.recap?.monthKey === recap.monthKey && context.photos
        ? context.photos.candidates
        : collectRecapPhotos(recap, false);
    return photoReply(
      selectPhotoHighlights(
        running ? candidates.filter(p => p.kind === 'run') : candidates,
      ),
      recap.monthName,
      running,
    );
  }
  if (
    /\b(?:time|duration|minutes|hours)\b|thời lượng|thời gian/.test(normalized)
  ) {
    if (annual) {
      const seconds = yearRecaps.reduce(
        (sum, item) => sum + item.durationSec,
        0,
      );
      return {
        text:
          seconds > 0
            ? `You logged ${
                formatTimeTrained(seconds).label
              } of training in ${year}.`
            : `There’s no recorded training time for ${year}.`,
      };
    }
    if (!recap)
      return { text: 'There’s no recorded training time for that month.' };
    const leading = recap.durationBreakdown.items[0];
    return {
      text: leading
        ? `You logged ${formatTimeTrained(recap.durationSec).label} in ${
            recap.monthName
          }. ${leading.label} accounted for the most time, at ${
            leading.durationLabel
          }.`
        : `There’s no recorded training time for ${recap.monthName}.`,
    };
  }
  if (
    /\b(?:workouts|sessions|active days)\b|số buổi|bao nhiêu buổi/.test(
      normalized,
    )
  ) {
    const workoutOnly = /\bworkouts\b/.test(normalized);
    if (annual) {
      const count = yearRecaps.reduce(
        (sum, item) =>
          sum + (workoutOnly ? item.workoutCount : item.totalSessions),
        0,
      );
      return {
        text: `You logged ${count} ${
          workoutOnly ? 'workouts' : 'sessions'
        } in ${year}.`,
      };
    }
    return {
      text: recap
        ? workoutOnly
          ? `You logged ${recap.workoutCount} workouts in ${recap.monthName}.`
          : `In ${recap.monthName}, you logged ${recap.totalSessions} sessions across ${recap.activeDays} active days.`
        : 'There are no logged sessions for that month.',
    };
  }
  if (
    context?.opening &&
    /\b(?:which exercises|muscles?|balance)\b|nhóm cơ|bài nào/.test(normalized)
  )
    return { text: context.opening };
  return {
    text: 'Try asking about workouts, active days, training time, running distance, or check-in photos.',
  };
}

export function InsightsChat({
  context,
  greeting = 'What would you like to know?',
  givenName,
  recaps = [],
  currentMonthKey,
  onClose,
  onOpenWorkoutRecap,
}: {
  context?: InsightsChatContext;
  greeting?: string;
  givenName?: string;
  recaps?: readonly MonthlyRecapData[];
  currentMonthKey: string;
  onClose: () => void;
  onOpenWorkoutRecap: (historyId: string) => void;
}) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState('');
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [showConnection, setShowConnection] = useState(false);
  const [geminiMode, setGeminiMode] = useState<GeminiMode | null>(null);
  const [geminiAnswered, setGeminiAnswered] = useState(false);
  const [answeringTurn, setAnsweringTurn] = useState<number | null>(null);
  const [keyboardOverlap, setKeyboardOverlap] = useState(0);
  const reducedMotion = useReducedMotion();
  const replyIndicatorImage = useReplyIndicatorImage();
  const [selectedPhoto, setSelectedPhoto] = useState<RecapPhoto | null>(null);
  const [detailSize, setDetailSize] = useState({ width: 0, height: 0 });
  const thread = useRef<ComponentRef<typeof ScrollView>>(null);
  const nextTurn = useRef(0);
  const pendingTest = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingRequest = useRef<AbortController | null>(null);
  const consent = useRef<GeminiMode | null>(null);
  const consentPrompt = useRef(false);
  const backendUrl = insightsBackendUrl();
  const chatEnabled = askFitLensEnabled();
  const { width } = useWindowDimensions();
  useEffect(() => () => {
    if (pendingTest.current !== null) clearTimeout(pendingTest.current);
    pendingRequest.current?.abort();
    pendingRequest.current = null;
  }, []);
  useEffect(() => {
    if (!backendUrl || !chatEnabled) return;
    const controller = new AbortController();
    getGeminiMode(backendUrl, controller.signal).then(
      mode => { if (!controller.signal.aborted) setGeminiMode(mode); },
      () => { if (!controller.signal.aborted) setGeminiMode(null); },
    );
    return () => controller.abort();
  }, [backendUrl, chatEnabled, showConnection]);
  useEffect(() => {
    const show = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      () => setKeyboardVisible(true),
    );
    const hide = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => setKeyboardVisible(false),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  useEffect(() => {
    if (!AndroidKeyboardAnchor) return;
    const subscription = DeviceEventEmitter.addListener('insightsKeyboardOverlap', setKeyboardOverlap);
    return () => subscription.remove();
  }, []);
  const photoWidth = Math.floor(
    (width - 2 * THREAD_PADDING - 2 * PHOTO_GAP) / 3,
  );
  const runningSuggestion = 'Show only running photos';
  const empty = !context && !turns.length;
  const waitingForReply = turns.at(-1)?.reply === null;
  const suggestions = empty
    ? [
        'gradient 6s compare',
        'How far did I run this year?',
        'Show my latest photo highlights',
      ]
    : [];
  const opening =
    context?.photos && context.recap
      ? photoReply(context.photos.highlights, context.recap.monthName)
      : context?.opening
      ? { text: context.opening }
      : null;
  const showSuggestion =
    !turns.length &&
    context?.photos?.candidates.some(photo => photo.kind === 'run');

  async function requestReply(id: number, question: string, mode: GeminiMode) {
    if (!backendUrl || pendingRequest.current) return;
    const controller = new AbortController();
    pendingRequest.current = controller;
    let reply: Reply;
    try {
      const history = turns
        .filter(turn => turn.id < id && turn.reply?.geminiMode === mode)
        .slice(-3)
        .map(turn => ({ question: turn.question, answer: turn.reply!.text }));
      const training = mode === 'training'
        ? monthlyGeminiContext(recaps, currentMonthKey, context?.recap?.monthKey ?? null)
        : undefined;
      reply = { text: await askGemini(backendUrl, question, history, training, controller.signal), geminiMode: mode };
    } catch (error) {
      reply = geminiFailure(error);
    }
    if (pendingRequest.current !== controller || controller.signal.aborted) return;
    pendingRequest.current = null;
    if (reply.geminiMode) setGeminiAnswered(true);
    setTurns(previous => previous.map(turn => turn.id === id ? { ...turn, reply } : turn));
  }

  function submit(question: string, test: RegExpExecArray | null, mode: GeminiMode | null) {
    if (pendingTest.current !== null || pendingRequest.current) return;

    const id = nextTurn.current++;
    const variant = test?.[2]?.toLowerCase();
    const indicatorMode = variant === 'vector' || variant === 'compare' ? variant : 'frames';
    setAnsweringTurn(reducedMotion ? null : id);
    setTurns(previous => [...previous, {
      id,
      question,
      indicatorMode,
      reply: test || mode ? null : answerLocally(question, context, recaps, currentMonthKey),
    }]);
    if (test) {
      const seconds = Number(test[1]);
      pendingTest.current = setTimeout(() => {
        pendingTest.current = null;
        setTurns(previous => previous.map(turn => turn.id === id ? {
          ...turn,
          reply: { text: `Gradient test complete. I waited ${seconds} seconds before replying.` },
        } : turn));
      }, seconds * 1000);
    } else if (mode) void requestReply(id, question, mode);
    setDraft('');
    Keyboard.dismiss();
  }

  function send(value: string) {
    const question = value.trim();
    if (!question || question.length > 2000 || pendingTest.current !== null
        || pendingRequest.current || consentPrompt.current) return;
    const test = GRADIENT_TEST_PROMPT.exec(question);
    if (test || !geminiMode || localQuestion(question)) {
      submit(question, test, null);
      return;
    }
    if (consent.current === geminiMode) {
      submit(question, null, geminiMode);
      return;
    }
    consentPrompt.current = true;
    Alert.alert(
      'Ask with Gemini?',
      geminiMode === 'training'
        ? 'This sends your question, recent Gemini turns and monthly training totals to Google for this chat. Photos and notes stay on your phone. Leave sensitive information out of your message.'
        : 'This sends your question and recent Gemini turns to Google for this chat. Leave personal or sensitive information out of your message. Training logs and photos stay on your phone.',
      [
        { text: 'Stay on device', style: 'cancel', onPress: () => {
          consentPrompt.current = false;
          submit(question, null, null);
        } },
        { text: 'Continue with Gemini', onPress: () => {
          consentPrompt.current = false;
          consent.current = geminiMode;
          submit(question, null, geminiMode);
        } },
      ],
      { cancelable: true, onDismiss: () => { consentPrompt.current = false; } },
    );
  }

  function retryReply(turn: Turn) {
    if (!geminiMode || consent.current !== geminiMode || pendingRequest.current || pendingTest.current !== null) return;
    const seconds = Math.ceil(((turn.reply?.retryAt ?? 0) - Date.now()) / 1000);
    if (seconds > 0) {
      Alert.alert('Please wait', `Try again in ${seconds}s.`);
      return;
    }
    setAnsweringTurn(reducedMotion ? null : turn.id);
    setTurns(previous => previous.map(item => item.id === turn.id ? { ...item, reply: null } : item));
    void requestReply(turn.id, turn.question, geminiMode);
  }

  const finishReply = useCallback((id: number) => {
    setAnsweringTurn(previous => previous === id ? null : previous);
  }, []);

  function dismiss() {
    if (selectedPhoto) setSelectedPhoto(null);
    else if (showConnection) setShowConnection(false);
    else onClose();
  }

  function renderReply(reply: Reply) {
    return (
      <View style={styles.reply}>
        <Text style={styles.bodyText}>{reply.text}</Text>
        {reply.photos && (
          <View style={styles.photos}>
            {reply.photos.map(photo => (
              <Pressable
                key={photo.id}
                accessibilityRole="button"
                accessibilityLabel={`View photo from ${photo.title} on ${photo.monthName} ${photo.day}`}
                onPress={() => {
                  Keyboard.dismiss();
                  if (!waitingForReply) setAnsweringTurn(null);
                  setSelectedPhoto(photo);
                }}
                style={{ width: photoWidth }}
              >
                <Image
                  source={photo.source}
                  resizeMode="cover"
                  style={[
                    styles.thumbnailImage,
                    { width: photoWidth, height: Math.round(photoWidth * 1.1) },
                  ]}
                />
                <Text style={styles.photoDate}>{`${photo.monthName.slice(
                  0,
                  3,
                )} ${photo.day}`}</Text>
                <Text style={styles.photoTitle} numberOfLines={2}>
                  {photo.title}
                </Text>
              </Pressable>
            ))}
          </View>
        )}
      </View>
    );
  }

  return (
    <Modal presentationStyle="fullScreen" animationType={reducedMotion ? 'none' : 'fade'}
      onRequestClose={dismiss}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.overlay}
      >
        <SafeAreaView
          edges={keyboardOverlap ? ['top', 'right', 'left'] : ['top', 'right', 'bottom', 'left']}
          style={styles.screen}
          accessibilityViewIsModal
        >
          <ChatAtmosphere
            welcome={empty}
            visible={!selectedPhoto && !showConnection}
          />
          <View style={styles.header}>
            <Pressable
              style={styles.close}
              accessibilityRole="button"
              accessibilityLabel={
                showConnection
                  ? 'Back to chat'
                  : selectedPhoto && context?.photos
                  ? 'Back to photo highlights'
                  : selectedPhoto
                  ? 'Back to chat'
                  : context?.photos
                  ? 'Close photo highlights'
                  : 'Close chat'
              }
              onPress={dismiss}
            >
              <Svg width={22} height={22} viewBox="0 0 24 24">
                <Path d="m14 6-6 6 6 6" fill="none" stroke="#232826"
                  strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
              </Svg>
            </Pressable>
            <View style={styles.headerText}>
              <Text accessibilityRole="header" style={styles.title}>
                {showConnection ? 'About Ask FitLens' : selectedPhoto?.title ?? context?.title ?? 'Ask FitLens'}
              </Text>
              {!showConnection && (selectedPhoto || context) ? (
                <Text style={styles.meta}>
                  {selectedPhoto
                    ? `${selectedPhoto.monthName} ${selectedPhoto.day}, ${selectedPhoto.year}`
                    : context?.detail}
                  {(
                    selectedPhoto
                      ? typeof selectedPhoto.source === 'number'
                      : context?.photos?.sample
                  )
                    ? ' (sample)'
                    : ''}
                </Text>
              ) : null}
            </View>
            {chatEnabled && !selectedPhoto && !showConnection && (
              <Pressable style={styles.aboutButton} accessibilityRole="button"
                accessibilityLabel="About the Gemini connection"
                onPress={() => {
                  Keyboard.dismiss();
                  if (!waitingForReply) setAnsweringTurn(null);
                  setShowConnection(true);
                }}>
                <GeminiSpark />
              </Pressable>
            )}
          </View>

          {showConnection ? (
            <View style={styles.connection}>
              <ConnectionMarks />
              <Text style={styles.connectionTitle}>{geminiMode ? 'Gemini available' : 'Gemini connection preview'}</Text>
              <Text style={styles.connectionCopy}>
                {geminiMode
                  ? 'Ask an open-ended question to try Gemini. Photos and quick stats are handled on your phone.'
                  : 'Ask FitLens currently answers using your local training data. Gemini isn’t connected yet.'}
              </Text>
            </View>
          ) : selectedPhoto ? (
            <View style={styles.photoDetail}>
              <View
                style={styles.detailImage}
                onLayout={({ nativeEvent }) => {
                  const { width: imageWidth, height: imageHeight } =
                    nativeEvent.layout;
                  setDetailSize({ width: imageWidth, height: imageHeight });
                }}
              >
                {detailSize.width > 0 && detailSize.height > 0 && (
                  <Image
                    source={selectedPhoto.source}
                    style={detailSize}
                    resizeMode="contain"
                  />
                )}
              </View>
              {selectedPhoto.historyId && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="View workout"
                  style={styles.suggestion}
                  onPress={() => {
                    if (selectedPhoto.historyId)
                      onOpenWorkoutRecap(selectedPhoto.historyId);
                  }}
                >
                  <Text style={styles.link}>View workout ›</Text>
                </Pressable>
              )}
            </View>
          ) : (
            <>
              <ScrollView
                ref={thread}
                contentContainerStyle={[
                  styles.thread,
                  empty && styles.emptyThread,
                ]}
                keyboardShouldPersistTaps="handled"
                onContentSizeChange={() => {
                  if (turns.length)
                    thread.current?.scrollToEnd({ animated: true });
                }}
              >
                {empty && (
                  <InsightsChatWelcome greeting={greeting} givenName={givenName}>
                    {suggestions.map(suggestion => (
                      <InsightPrompt
                        key={suggestion}
                        label={suggestion}
                        onPress={() => send(suggestion)}
                      />
                    ))}
                  </InsightsChatWelcome>
                )}
                {opening && renderReply(opening)}
                {turns.map(turn => {
                  const { id, question, reply, indicatorMode } = turn;
                  const canRetry = reply?.retryAt !== undefined && geminiMode
                    && consent.current === geminiMode && id === turns.at(-1)?.id;
                  return (
                    <View key={id} style={styles.turn}>
                      <Text style={[styles.bodyText, styles.question]}>
                        {question}
                      </Text>
                      <View>
                        {reply && (
                          <Animated.View
                            entering={answeringTurn === id && !reducedMotion
                              ? FadeIn.delay(70).duration(260).withCallback(finished => {
                                  'worklet';
                                  if (finished) scheduleOnRN(finishReply, id);
                                })
                              : undefined}
                          >
                            {renderReply(reply)}
                            {canRetry && <InsightPrompt label="Retry" onPress={() => retryReply(turn)} />}
                          </Animated.View>
                        )}
                        {(!reply || answeringTurn === id) && (
                          <InsightsReplyIndicator image={replyIndicatorImage}
                            complete={reply !== null} mode={indicatorMode} />
                        )}
                      </View>
                    </View>
                  );
                })}
              </ScrollView>
              {(chatEnabled || showSuggestion) && <View style={styles.footer}>
                {chatEnabled && <ComposerGlow keyboardOpen={keyboardVisible || keyboardOverlap > 0} />}
                {showSuggestion && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={runningSuggestion}
                    onPress={() => send(runningSuggestion)}
                    style={styles.suggestion}
                  >
                    <Text style={styles.link}>{runningSuggestion} ›</Text>
                  </Pressable>
                )}
                {chatEnabled && <View style={styles.composer}>
                  <TextInput
                    accessibilityLabel={
                      empty ? 'Ask about your training' : 'Ask a follow-up'
                    }
                    placeholder={
                      empty ? 'Ask about your training…' : 'Ask a follow-up…'
                    }
                    placeholderTextColor="#626D65"
                    value={draft}
                    maxLength={2000}
                    onChangeText={setDraft}
                    onSubmitEditing={() => send(draft)}
                    returnKeyType="send"
                    style={styles.input}
                  />
                  <InsightsDictation key={turns.length} onText={text => {
                    setDraft(previous => previous.trim() ? `${previous.trimEnd()} ${text}` : text);
                  }} />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Send question"
                    disabled={waitingForReply || !draft.trim()}
                    onPress={() => send(draft)}
                    hitSlop={4}
                    style={[styles.send, (waitingForReply || !draft.trim()) && styles.sendDisabled]}
                  >
                    <Text style={styles.sendText}>↑</Text>
                  </Pressable>
                </View>}
                {geminiAnswered && <Text style={styles.geminiCredit}>Powered by Gemini</Text>}
              </View>}
            </>
          )}
        </SafeAreaView>
        {keyboardOverlap > 0 && <View style={{ height: keyboardOverlap }} />}
        {AndroidKeyboardAnchor && <AndroidKeyboardAnchor pointerEvents="none" style={styles.keyboardAnchor} />}
      </KeyboardAvoidingView>
    </Modal>
  );
}

const THREAD_PADDING = 20;
const PHOTO_GAP = 8;

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  keyboardAnchor: { position: 'absolute', bottom: 0, left: 0, width: 1, height: 1 },
  screen: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingTop: 8,
    paddingBottom: 10,
  },
  headerText: { flex: 1, gap: 3 },
  title: { ...insightsRounded('bold'), color: '#232826', fontSize: 19 },
  meta: { ...insightsText('regular'), color: '#626D65', fontSize: 13 },
  close: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    shadowColor: '#25263B',
    shadowOpacity: 0.13,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 4,
    elevation: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  aboutButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  connection: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 34, paddingBottom: 48 },
  connectionTitle: { ...insightsText('semibold'), color: '#202124', fontSize: 21, textAlign: 'center' },
  connectionCopy: { ...insightsText('regular'), color: '#555962', fontSize: 15, lineHeight: 22, marginTop: 8, textAlign: 'center' },
  thread: {
    paddingHorizontal: THREAD_PADDING,
    paddingTop: 10,
    paddingBottom: 16,
    gap: 16,
  },
  emptyThread: { flexGrow: 1, justifyContent: 'center' },
  insightPrompt: {
    minHeight: 36,
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  reply: { gap: 12 },
  bodyText: {
    ...insightsText('regular'),
    fontSize: 16,
    lineHeight: 23,
    color: '#23332B',
  },
  photos: { flexDirection: 'row', gap: PHOTO_GAP },
  thumbnailImage: {
    borderRadius: 11,
    backgroundColor: '#E8ECE6',
  },
  photoDate: {
    ...insightsText('regular'),
    fontSize: 12,
    color: '#626D65',
    marginTop: 6,
  },
  photoTitle: {
    ...insightsText('medium'),
    fontSize: 13,
    color: '#23332B',
    marginTop: 2,
  },
  turn: { gap: 12 },
  question: {
    alignSelf: 'flex-end',
    maxWidth: '86%',
    backgroundColor: '#F0F2EF',
    borderRadius: 16,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },
  footer: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 10 },
  geminiCredit: { ...insightsText('regular'), color: '#626D65', fontSize: 11, textAlign: 'center', marginTop: 6 },
  suggestion: {
    minHeight: 44,
    alignSelf: 'flex-start',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  link: { ...insightsText('semibold'), color: '#365C47', fontSize: 14 },
  composer: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    borderWidth: 1,
    borderColor: '#DCE3DA',
    borderRadius: 27,
    paddingLeft: 14,
    paddingRight: 6,
    backgroundColor: '#FFFFFF',
  },
  input: {
    ...insightsText('regular'),
    color: '#23332B',
    flex: 1,
    fontSize: 16,
    minHeight: 48,
    paddingHorizontal: 0,
  },
  send: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#365C47',
  },
  sendDisabled: { backgroundColor: '#E8EEE5' },
  sendText: { ...insightsText('bold'), color: '#FFFFFF', fontSize: 22 },
  photoDetail: { flex: 1, gap: 12, paddingHorizontal: 20, paddingBottom: 10 },
  detailImage: { flex: 1, borderRadius: 12, overflow: 'hidden' },
});
