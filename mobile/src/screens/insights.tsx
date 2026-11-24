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
} from '../modules/insights/monthly-recap-model';
import { InsightsOverview } from '../modules/insights/InsightsOverview';
import { MonthlyRecapDetail } from '../modules/insights/MonthlyRecapDetail';
import { useStore } from '../ui/use-store';

export default function InsightsScreen() {
  useStore();
  const nav = useAppNavigation();

  const [selectedMonthKey, setSelectedMonthKey] = useState<string | null>(null);
  const [selectedDay, setSelectedDay] = useState<number | null>(null);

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

  const latestMonth = completedMonths[0] ?? null;
  const pastMonths = completedMonths.slice(1);

  const currentRecap = useMemo(() => {
    if (!selectedMonthKey) return null;
    return getMonthlyRecap(selectedMonthKey);
  }, [selectedMonthKey]);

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
    <InsightsOverview
      thisMonth={thisMonth}
      latestMonth={latestMonth}
      pastMonths={pastMonths}
      onSelectMonth={(mKey) => {
        setSelectedMonthKey(mKey);
        setSelectedDay(null);
      }}
    />
  );
}
