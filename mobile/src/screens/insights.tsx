/**
 * Insights Screen — OWNER: Thông.
 * Monthly Recaps & Insights flow.
 * Shows Training Focus, the rolling monthly recap carousel, and the yearly flipbook.
 */
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { useAppFocusEffect, useAppNavigation, useScopedBackHandler } from '../navigation';
import { cancelAnimation, Easing, useReducedMotion, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import {
  getCompletedMonths,
  getMonthlyRecap,
  getRecapCarouselMonths,
  type MonthSummary,
} from '../modules/insights/monthly-recap-model';
import { InsightsOverview } from '../modules/insights/InsightsOverview';
import { InsightsChat, type InsightsChatContext } from '../modules/insights/InsightsChat';
import { askFitLensEnabled } from '../modules/insights/insights-gemini';
import { MonthlyRecapDetail } from '../modules/insights/MonthlyRecapDetail';
import { TrainingFocusView } from '../modules/insights/TrainingFocusView';
import { YearlyFlipbookModal } from '../modules/insights/YearlyFlipbookModal';
import { buildYearlyMoments } from '../modules/insights/yearly-moments';
import { collectYearlyEnergy } from '../modules/insights/yearly-activity-chapters';
import { summarizeYearlyWorkouts } from '../modules/insights/yearly-workout-story';
import { getHistory } from '../modules/history/history';
import { getActivities } from '../modules/activity/activity';
import { getProfile } from '../modules/profile/profile';
import { buildFlipbookMoments } from '../modules/insights/sample-moments';
import { toDateKey, toLocalDate } from '../shared/dates';
import { useStore } from '../ui/use-store';
import {
  OCTOBER_SAMPLE_CARD,
  getOctoberSampleRecap,
  SAMPLE_DEC_HISTORY,
  SAMPLE_SEP_HISTORY,
  REFERENCE_07_FIXTURE_SUMMARY,
  REFERENCE_07_WORKOUTS,
  REFERENCE_07_ACTIVITIES,
} from './insights-fixture';

export interface InsightsScreenProps {
  fixtureMonth?: MonthSummary | null;
  /** Design previews only: the made-up October recap and yearly story. The app shows the user's own numbers. */
  sampleRecaps?: boolean;
}

export default function InsightsScreen({ fixtureMonth, sampleRecaps = false }: InsightsScreenProps = {}) {
  const storageVersion = useStore();
  const nav = useAppNavigation();

  const [selectedMonthKey, setSelectedMonthKey] = useState<string | null>(null);
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [showTrainingFocus, setShowTrainingFocus] = useState(false);
  const [flipbookVisible, setFlipbookVisible] = useState(false);
  const [chat, setChat] = useState<{
    context?: InsightsChatContext;
    greeting?: string;
    givenName?: string;
  } | null>(null);
  const welcomeIndex = useRef(0);
  const chatHint = useSharedValue(0);
  const reduceMotion = useReducedMotion();
  const chatEnabled = askFitLensEnabled();

  useAppFocusEffect(useCallback(() => {
    if (reduceMotion || !chatEnabled) return;
    chatHint.value = withSequence(
      withDelay(180, withTiming(1, { duration: 240, easing: Easing.bezier(0.24, 0.74, 0.24, 1) })),
      withDelay(1480, withTiming(0, { duration: 220, easing: Easing.bezier(0.3, 0.04, 0.24, 1) })),
    );
    return () => {
      cancelAnimation(chatHint);
      chatHint.value = 0;
    };
  }, [chatHint, chatEnabled, reduceMotion]));


  // Scoped hardware back button handling on Android
  useScopedBackHandler(
    useCallback(() => {
      if (showTrainingFocus) {
        setShowTrainingFocus(false);
        return true;
      }
      if (selectedMonthKey !== null) {
        setSelectedMonthKey(null);
        setSelectedDay(null);
        return true;
      }
      return false;
    }, [selectedMonthKey, showTrainingFocus]),
  );

  const todayKey = toDateKey(new Date());
  const currentMonthKey = todayKey.slice(0, 7);
  const currentYear = Number(todayKey.slice(0, 4));
  const now = useMemo(() => toLocalDate(todayKey, '00:00'), [todayKey]);
  // The synchronous getters read the shared store. Its revision invalidates this snapshot.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const { history, activities } = useMemo(() => ({ history: getHistory(), activities: getActivities() }), [storageVersion]);
  const completedMonths = useMemo(
    () => getCompletedMonths(history, activities, now),
    [history, activities, now],
  );
  const readMonthlyRecap = useCallback(
    (monthKey: string) => getMonthlyRecap(monthKey, history, activities, now),
    [history, activities, now],
  );
  const showOctoberSample = sampleRecaps && !fixtureMonth && !completedMonths.some(
    month => month.monthKey === OCTOBER_SAMPLE_CARD.monthKey,
  );
  const currentHasData = useMemo(
    () => (readMonthlyRecap(currentMonthKey)?.totalSessions ?? 0) > 0,
    [readMonthlyRecap, currentMonthKey],
  );
  const recapMonths = useMemo(() => {
    const months = getRecapCarouselMonths(currentMonthKey, completedMonths, fixtureMonth, currentHasData);
    if (!showOctoberSample) return months;
    if (!months.some(month => month.monthKey === OCTOBER_SAMPLE_CARD.monthKey)) {
      return [OCTOBER_SAMPLE_CARD, ...months];
    }
    return months.map(month =>
      month.monthKey === OCTOBER_SAMPLE_CARD.monthKey ? OCTOBER_SAMPLE_CARD : month,
    );
  }, [currentMonthKey, completedMonths, fixtureMonth, currentHasData, showOctoberSample]);
  const isOctoberSample = showOctoberSample && selectedMonthKey === OCTOBER_SAMPLE_CARD.monthKey;
  const useReferenceFixture = fixtureMonth === REFERENCE_07_FIXTURE_SUMMARY;
  const openChat = (context?: InsightsChatContext) => {
    cancelAnimation(chatHint);
    chatHint.value = 0;
    if (context) {
      setChat({ context });
      return;
    }
    const givenName = getProfile().name.trim().split(/\s+/).pop();
    const greetings = ['What’s on your mind?', 'What would you like to know?', 'What would you like to explore?'];
    const index = welcomeIndex.current % greetings.length;
    setChat({ greeting: greetings[index], givenName: index === 1 ? undefined : givenName });
    welcomeIndex.current += 1;
  };

  const currentRecap = useMemo(() => {
    if (!selectedMonthKey) return null;
    if (isOctoberSample) {
      return getOctoberSampleRecap();
    }
    if (selectedMonthKey === fixtureMonth?.monthKey) {
      if (useReferenceFixture) {
        return getMonthlyRecap(selectedMonthKey, REFERENCE_07_WORKOUTS, REFERENCE_07_ACTIVITIES, now);
      }
      if (selectedMonthKey === '2025-12') {
        return getMonthlyRecap(selectedMonthKey, SAMPLE_DEC_HISTORY, activities, now);
      }
      return getMonthlyRecap(selectedMonthKey, SAMPLE_SEP_HISTORY, activities, now);
    }
    return readMonthlyRecap(selectedMonthKey);
  }, [selectedMonthKey, fixtureMonth, isOctoberSample, useReferenceFixture, readMonthlyRecap, activities, now]);

  const { flipbookFrames, activityTotal, yearlyMoments, yearlyEnergy } = useMemo(() => {
    const keys = new Set<string>([
      currentMonthKey,
      ...completedMonths
        .filter((m) => m.year === currentYear)
        .map((m) => m.monthKey),
    ]);
    const recaps = Array.from(keys)
      .map((k) => {
        if (useReferenceFixture && k === '2026-09') {
          return getMonthlyRecap(k, REFERENCE_07_WORKOUTS, REFERENCE_07_ACTIVITIES, now);
        }
        return readMonthlyRecap(k);
      })
      .filter((r): r is NonNullable<typeof r> => r !== null);
    return {
      flipbookFrames: buildFlipbookMoments(recaps, sampleRecaps),
      yearlyMoments: buildYearlyMoments(recaps),
      yearlyEnergy: collectYearlyEnergy(recaps),
      activityTotal: recaps.reduce((total, recap) => total + recap.totalSessions, 0),
    };
  }, [currentMonthKey, currentYear, completedMonths, useReferenceFixture, readMonthlyRecap, now, sampleRecaps]);

  const yearlyWorkouts = useMemo(() => {
    if (!flipbookVisible) return undefined;
    // The yearly demo uses the same logged sets as the Monthly Recap examples.
    const sample = [...REFERENCE_07_WORKOUTS, ...SAMPLE_SEP_HISTORY, ...SAMPLE_DEC_HISTORY]
      .map(entry => ({ ...entry, date: `${currentYear}${entry.date.slice(4)}` }));
    return {
      personal: summarizeYearlyWorkouts(history.filter(entry => entry.date >= `${currentYear}-01-01` && entry.date <= todayKey), currentYear),
      sample: summarizeYearlyWorkouts(sample, currentYear),
    };
  }, [currentYear, todayKey, history, flipbookVisible]);

  const chatRecaps = useMemo(() => {
    if (!chat) return [];
    const available = new Set([currentMonthKey, ...completedMonths.map(month => month.monthKey)]);
    const contextRecap = chat.context?.recap;
    if (isOctoberSample && contextRecap) return [contextRecap];
    if (contextRecap) available.add(contextRecap.monthKey);
    return Array.from(available).map(key => key === contextRecap?.monthKey ? contextRecap : readMonthlyRecap(key))
      .filter((recap): recap is NonNullable<typeof recap> => recap !== null);
  }, [chat, completedMonths, currentMonthKey, isOctoberSample, readMonthlyRecap]);

  const chatModal = chat ? (
    <InsightsChat
      context={chat.context}
      greeting={chat.greeting}
      givenName={chat.givenName}
      currentMonthKey={currentMonthKey}
      recaps={chatRecaps}
      onClose={() => setChat(null)}
      onOpenWorkoutRecap={historyId => {
        setChat(null);
        nav.navigate('Recap', { history: historyId });
      }}
    />
  ) : null;

  if (showTrainingFocus) {
    return (
      <>
        <TrainingFocusView today={todayKey} onBack={() => setShowTrainingFocus(false)} onOpenChat={openChat} />
        {chatModal}
      </>
    );
  }

  if (selectedMonthKey && currentRecap) {
    return (
      <>
        <MonthlyRecapDetail
          recap={currentRecap}
          sampleRecap={isOctoberSample || selectedMonthKey === fixtureMonth?.monthKey}
          selectedDay={selectedDay}
          onSelectDay={(day) => {
            setSelectedDay((prev) => (prev === day ? null : day));
          }}
          onBack={() => {
            setSelectedMonthKey(null);
            setSelectedDay(null);
          }}
          onOpenWorkoutRecap={isOctoberSample ? undefined : historyId => {
            nav.navigate('Recap', { history: historyId });
          }}
          onOpenChat={openChat}
        />
        {chatModal}
      </>
    );
  }

  // The recap greets the user by given name (the last word, as in Vietnamese names); none set = generic.
  const recapName = getProfile().name.trim().split(/\s+/).pop() || undefined;
  return (
    <>
      <InsightsOverview
        year={currentYear}
        givenName={recapName}
        recapMonths={recapMonths}
        onSelectMonth={(mKey) => {
          setSelectedMonthKey(mKey);
          setSelectedDay(null);
        }}
        onOpenFlipbook={() => setFlipbookVisible(true)}
        onOpenTrainingFocus={() => setShowTrainingFocus(true)}
        onOpenChat={chatEnabled ? () => openChat() : undefined}
        chatHint={chatHint}
      />
      {chatModal}
      <YearlyFlipbookModal
        visible={flipbookVisible}
        year={currentYear}
        frames={flipbookFrames}
        activityTotal={activityTotal}
        moments={yearlyMoments}
        energy={yearlyEnergy}
        workouts={yearlyWorkouts}
        givenName={recapName}
        demoIntro={sampleRecaps}
        onClose={() => setFlipbookVisible(false)}
      />
    </>
  );
}
