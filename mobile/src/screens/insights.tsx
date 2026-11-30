/**
 * Insights Screen — OWNER: Thông.
 * Monthly Recaps & Insights flow.
 * Provides month-to-date summary, featured latest completed month recap,
 * vertical archive of past recaps, expandable training days calendar,
 * and seamless navigation to Workout Recap for logged sessions.
 */
import React, { useCallback, useMemo, useState } from 'react';
import { useAppNavigation, useScopedBackHandler } from '../navigation';
import {
  getCompletedMonths,
  getMonthlyRecap,
  getThisMonthSummary,
  type MonthSummary,
} from '../modules/insights/monthly-recap-model';
import { InsightsOverview } from '../modules/insights/InsightsOverview';
import { MonthlyRecapDetail } from '../modules/insights/MonthlyRecapDetail';
import { YearlyFlipbookModal } from '../modules/insights/YearlyFlipbookModal';
import { buildFlipbookMoments } from '../modules/insights/sample-moments';
import { read, write } from '../shared/storage';
import { useStore } from '../ui/use-store';
import {
  LONG_MONTH_FIXTURE,
  PAST_YEAR_FIXTURE,
  SEP_2025_FIXTURE,
  SAMPLE_DEC_HISTORY,
  SAMPLE_SEP_HISTORY,
  REFERENCE_07_FIXTURE_SUMMARY,
  REFERENCE_07_WORKOUTS,
  REFERENCE_07_ACTIVITIES,
} from './insights-fixture';

export interface InsightsScreenProps {
  fixtureMonth?: MonthSummary | null;
}

export default function InsightsScreen({ fixtureMonth }: InsightsScreenProps = {}) {
  useStore();
  const nav = useAppNavigation();

  const [selectedMonthKey, setSelectedMonthKey] = useState<string | null>(null);
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [flipbookVisible, setFlipbookVisible] = useState(false);

  // Fixture toggle for isolated screenshot captures of long month names and alternate years
  const [fixtureMode, setFixtureMode] = useState<string | null>(() => {
    return read<string | null>('fitlens.insights.fixture', null);
  });

  const handleToggleFixture = useCallback(() => {
    setFixtureMode((prev) => {
      // Cycle: null (October 2026) -> 'september' (September 2026) -> 'september-2025' (September 2025) -> 'december-2025' -> 'reference-07' -> null
      let next: string | null = null;
      if (prev === null) {
        next = 'september';
      } else if (prev === 'september') {
        next = 'september-2025';
      } else if (prev === 'september-2025') {
        next = 'december-2025';
      } else if (prev === 'december-2025') {
        next = 'reference-07';
      } else {
        next = null;
      }
      write('fitlens.insights.fixture', next);
      return next;
    });
  }, []);

  // Scoped hardware back button handling on Android
  useScopedBackHandler(
    useCallback(() => {
      if (selectedMonthKey !== null) {
        setSelectedMonthKey(null);
        setSelectedDay(null);
        return true;
      }
      return false;
    }, [selectedMonthKey]),
  );

  const thisMonth = useMemo(() => getThisMonthSummary(), []);
  const completedMonths = useMemo(() => getCompletedMonths(), []);

  // In fixture mode, show isolated fixture month without polluting normal history
  const isFixture = fixtureMonth !== undefined
    ? fixtureMonth !== null
    : fixtureMode !== null;

  const latestMonth = useMemo(() => {
    if (fixtureMonth !== undefined) return fixtureMonth;
    if (fixtureMode === 'september') return LONG_MONTH_FIXTURE;
    if (fixtureMode === 'september-2025') return SEP_2025_FIXTURE;
    if (fixtureMode === 'december-2025') return PAST_YEAR_FIXTURE;
    if (fixtureMode === 'reference-07') return REFERENCE_07_FIXTURE_SUMMARY;
    return completedMonths[0] ?? null;
  }, [fixtureMonth, fixtureMode, completedMonths]);

  const pastMonths = useMemo(() => {
    if (isFixture && latestMonth) {
      return completedMonths.filter((m) => m.monthKey !== latestMonth.monthKey);
    }
    return completedMonths.slice(1);
  }, [completedMonths, isFixture, latestMonth]);

  const currentRecap = useMemo(() => {
    if (!selectedMonthKey) return null;
    if (isFixture && latestMonth && selectedMonthKey === latestMonth.monthKey) {
      if (fixtureMode === 'reference-07') {
        return getMonthlyRecap(selectedMonthKey, REFERENCE_07_WORKOUTS, REFERENCE_07_ACTIVITIES);
      }
      if (selectedMonthKey === '2025-12') {
        return getMonthlyRecap(selectedMonthKey, SAMPLE_DEC_HISTORY);
      }
      return getMonthlyRecap(selectedMonthKey, SAMPLE_SEP_HISTORY);
    }
    return getMonthlyRecap(selectedMonthKey);
  }, [selectedMonthKey, isFixture, latestMonth, fixtureMode]);

  const flipbookFrames = useMemo(() => {
    const keys = new Set<string>([
      thisMonth.monthKey,
      ...completedMonths
        .filter((m) => m.year === thisMonth.year)
        .map((m) => m.monthKey),
    ]);
    const recaps = Array.from(keys)
      .map((k) => {
        if (fixtureMode === 'reference-07' && k === '2026-09') {
          return getMonthlyRecap(k, REFERENCE_07_WORKOUTS, REFERENCE_07_ACTIVITIES);
        }
        return getMonthlyRecap(k);
      })
      .filter((r): r is NonNullable<typeof r> => r !== null);
    return buildFlipbookMoments(recaps, true);
  }, [thisMonth.monthKey, thisMonth.year, completedMonths, fixtureMode]);

  if (selectedMonthKey && currentRecap) {
    return (
      <MonthlyRecapDetail
        recap={currentRecap}
        selectedDay={selectedDay}
        onSelectDay={(day) => {
          setSelectedDay((prev) => (prev === day ? null : day));
        }}
        onBack={() => {
          setSelectedMonthKey(null);
          setSelectedDay(null);
        }}
        onOpenWorkoutRecap={(historyId) => {
          nav.navigate('Recap', { history: historyId });
        }}
      />
    );
  }

  return (
    <>
      <InsightsOverview
        thisMonth={thisMonth}
        latestMonth={latestMonth}
        pastMonths={pastMonths}
        onSelectMonth={(mKey) => {
          setSelectedMonthKey(mKey);
          setSelectedDay(null);
        }}
        onToggleFixture={handleToggleFixture}
        onOpenFlipbook={() => setFlipbookVisible(true)}
        flipbookCount={flipbookFrames.length}
      />
      <YearlyFlipbookModal
        visible={flipbookVisible}
        year={thisMonth.year}
        frames={flipbookFrames}
        onClose={() => setFlipbookVisible(false)}
      />
    </>
  );
}
