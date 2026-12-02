/**
 * Isolated Screenshot Fixture for Insights & Long Month Names.
 * Used for visual verification of long month names (e.g. September) without polluting normal Insights history.
 */
import React, { useState } from 'react';
import { InsightsOverview } from '../modules/insights/InsightsOverview';
import { MonthlyRecapDetail } from '../modules/insights/MonthlyRecapDetail';
import { getMonthlyRecap, getRecapCarouselMonths, type MonthSummary } from '../modules/insights/monthly-recap-model';
import type { HistoryEntry } from '../modules/history/history';

export const LONG_MONTH_FIXTURE: MonthSummary = {
  monthKey: '2026-09',
  year: 2026,
  month: 9,
  monthName: 'September',
  workoutCount: 14,
  durationSec: 34800,
  activeDays: 12,
};

export const SEP_2025_FIXTURE: MonthSummary = {
  monthKey: '2025-09',
  year: 2025,
  month: 9,
  monthName: 'September',
  workoutCount: 14,
  durationSec: 34800,
  activeDays: 12,
};

export const PAST_YEAR_FIXTURE: MonthSummary = {
  monthKey: '2025-12',
  year: 2025,
  month: 12,
  monthName: 'December',
  workoutCount: 16,
  durationSec: 41200,
  activeDays: 14,
};

export const SAMPLE_DEC_HISTORY: HistoryEntry[] = [
  {
    id: 'hs-dec-fix-1',
    sessionId: null,
    workoutId: 'tpl-upper',
    date: '2025-12-08',
    durationSec: 2700,
    stoppedByPain: false,
    sets: [{ exerciseId: 'bench-press', kg: 50, reps: 10 }],
  },
  {
    id: 'hs-dec-fix-2',
    sessionId: null,
    workoutId: 'tpl-lower',
    date: '2025-12-15',
    durationSec: 2400,
    stoppedByPain: false,
    sets: [{ exerciseId: 'goblet-squat', kg: 16, reps: 12 }],
  },
];

export const SAMPLE_SEP_HISTORY: HistoryEntry[] = [
  {
    id: 'hs-sep-fix-1',
    sessionId: null,
    workoutId: 'tpl-upper',
    date: '2026-09-07',
    durationSec: 2700,
    stoppedByPain: false,
    sets: [{ exerciseId: 'bench-press', kg: 50, reps: 10 }],
  },
  {
    id: 'hs-sep-fix-2',
    sessionId: null,
    workoutId: 'tpl-lower',
    date: '2026-09-14',
    durationSec: 2400,
    stoppedByPain: false,
    sets: [{ exerciseId: 'goblet-squat', kg: 16, reps: 12 }],
  },
  {
    id: 'hs-sep-fix-3',
    sessionId: null,
    workoutId: 'tpl-full',
    date: '2026-09-21',
    durationSec: 2100,
    stoppedByPain: false,
    sets: [{ exerciseId: 'push-up', kg: null, reps: 15 }],
  },
];

// REFERENCE-07 SPECIFIC FIXTURE:
// Exact match to task requirements:
// - 9 active days
// - 6 workouts · 5 activities (11 sessions total)
// - Day 9 has BOTH gym and walk
// - 1,210 m elevation (exact match to G06)
// - 24.5 km distance (exact match to GD)
// - Top exercises: Goblet squat (4x), Bench press (4x), Dumbbell row (3x)
export const REFERENCE_07_FIXTURE_SUMMARY: MonthSummary = {
  monthKey: '2026-09',
  year: 2026,
  month: 9,
  monthName: 'September',
  workoutCount: 6,
  activityCount: 5,
  durationSec: 28800,
  activeDays: 9,
};

export const REFERENCE_07_WORKOUTS: HistoryEntry[] = [
  {
    id: 'ref07-w-1',
    sessionId: null,
    workoutId: 'tpl-upper',
    date: '2026-09-02',
    completedAt: '2026-09-02T08:30:00Z',
    durationSec: 2400, // 40m
    stoppedByPain: false,
    sets: [
      { exerciseId: 'bench-press', kg: 50, reps: 10 },
      { exerciseId: 'dumbbell-row', kg: 16, reps: 10 },
    ],
  },
  {
    id: 'ref07-w-2',
    sessionId: null,
    workoutId: 'tpl-lower',
    date: '2026-09-04',
    completedAt: '2026-09-04T08:30:00Z',
    durationSec: 2700, // 45m
    stoppedByPain: false,
    sets: [
      { exerciseId: 'goblet-squat', kg: 20, reps: 12 },
      { exerciseId: 'dumbbell-row', kg: 16, reps: 10 },
    ],
  },
  {
    id: 'ref07-w-3',
    sessionId: null,
    workoutId: 'tpl-full',
    date: '2026-09-09', // Day 9 has BOTH gym and walk!
    completedAt: '2026-09-09T08:30:00Z',
    durationSec: 2700, // 45m
    stoppedByPain: false,
    sets: [
      { exerciseId: 'goblet-squat', kg: 20, reps: 12 },
      { exerciseId: 'bench-press', kg: 50, reps: 10 },
    ],
  },
  {
    id: 'ref07-w-4',
    sessionId: null,
    workoutId: 'tpl-upper',
    date: '2026-09-16',
    completedAt: '2026-09-16T08:30:00Z',
    durationSec: 2700, // 45m
    stoppedByPain: false,
    sets: [
      { exerciseId: 'bench-press', kg: 52, reps: 8 },
      { exerciseId: 'dumbbell-row', kg: 18, reps: 10 },
    ],
  },
  {
    id: 'ref07-w-5',
    sessionId: null,
    workoutId: 'tpl-lower',
    date: '2026-09-23',
    completedAt: '2026-09-23T08:30:00Z',
    durationSec: 2400, // 40m
    stoppedByPain: false,
    sets: [
      { exerciseId: 'goblet-squat', kg: 20, reps: 12 },
    ],
  },
  {
    id: 'ref07-w-6',
    sessionId: null,
    workoutId: 'tpl-full',
    date: '2026-09-28',
    completedAt: '2026-09-28T08:30:00Z',
    durationSec: 2700, // 45m
    stoppedByPain: false,
    sets: [
      { exerciseId: 'goblet-squat', kg: 20, reps: 12 },
      { exerciseId: 'bench-press', kg: 50, reps: 10 },
    ],
  },
  // Previous year baseline (September 2025) for Duration comparison badge
  {
    id: 'ref07-prev-w-1',
    sessionId: null,
    workoutId: 'tpl-upper',
    date: '2025-09-12',
    completedAt: '2025-09-12T08:30:00Z',
    durationSec: 18000, // 5h 0m
    stoppedByPain: false,
    sets: [{ exerciseId: 'bench-press', kg: 45, reps: 10 }],
  },
];

export const REFERENCE_07_ACTIVITIES = [
  {
    id: 'ref07-a-1',
    type: 'run' as const,
    name: 'Morning Run',
    date: '2026-09-06',
    completedAt: '2026-09-06T07:15:00Z',
    durationSec: 1800, // 30m
    distanceKm: 4.5,
    elevationM: 35,
    note: 'Fresh morning breeze',
    effort: 'steady' as const,
    at: '2026-09-06T07:15:00Z',
    source: 'manual' as const,
  },
  {
    id: 'ref07-a-2',
    type: 'walk' as const,
    name: 'Evening Walk',
    date: '2026-09-09', // Day 9 has BOTH gym and walk!
    completedAt: '2026-09-09T18:45:00Z',
    durationSec: 1800, // 30m
    distanceKm: 2.5,
    elevationM: 20,
    note: 'Sunset cool down',
    effort: 'easy' as const,
    at: '2026-09-09T18:45:00Z',
    source: 'manual' as const,
  },
  {
    id: 'ref07-a-3',
    type: 'cycle' as const,
    name: 'Mountain Ascent Ride',
    date: '2026-09-13',
    completedAt: '2026-09-13T09:00:00Z',
    durationSec: 5400, // 1h 30m
    distanceKm: 14.0,
    elevationM: 1007, // 1,007m matching G06 primary peak
    note: 'Steep hill interval training',
    effort: 'hard' as const,
    at: '2026-09-13T09:00:00Z',
    source: 'manual' as const,
  },
  {
    id: 'ref07-a-4',
    type: 'walk' as const,
    name: 'Park Walk',
    date: '2026-09-20',
    completedAt: '2026-09-20T16:00:00Z',
    durationSec: 2400, // 40m (walk total 1h 10m -> separates orange cycle and pink run)
    distanceKm: 2.0,
    elevationM: 53, // 53m matching G06 secondary climb
    note: 'Recovery walk with friends',
    effort: 'easy' as const,
    at: '2026-09-20T16:00:00Z',
    source: 'manual' as const,
  },
  {
    id: 'ref07-a-5',
    type: 'run' as const,
    name: 'Trail Tempo Run',
    date: '2026-09-20',
    completedAt: '2026-09-20T08:00:00Z',
    durationSec: 1800, // 30m (run total 1h)
    distanceKm: 1.5,
    elevationM: 95,
    note: 'Final interval pace check',
    effort: 'hard' as const,
    at: '2026-09-20T08:00:00Z',
    source: 'manual' as const,
  },
  // Previous year baseline (September 2025) for Duration comparison badge (total 10h 15m)
  {
    id: 'ref07-prev-a-1',
    type: 'cycle' as const,
    name: 'Autumn Endurance Ride',
    date: '2025-09-14',
    completedAt: '2025-09-14T09:00:00Z',
    durationSec: 18900, // 5h 15m
    distanceKm: 42.0,
    elevationM: 650,
    note: 'Baseline comparison session',
    effort: 'steady' as const,
    at: '2025-09-14T09:00:00Z',
    source: 'manual' as const,
  },
];

export const OCTOBER_SAMPLE_CARD = {
  monthKey: '2026-10',
  monthName: 'October',
  year: 2026,
  hasData: true,
  sample: true,
};

function toOctober(date: string) {
  return date.replace(/^(\d{4})-09-/, '$1-10-');
}

// Reuse the designed recap and its previous-year baseline at the October demo dates.
export const OCTOBER_SAMPLE_WORKOUTS = REFERENCE_07_WORKOUTS.map(entry => ({
  ...entry,
  date: toOctober(entry.date),
  completedAt: entry.completedAt ? toOctober(entry.completedAt) : undefined,
}));

export const OCTOBER_SAMPLE_ACTIVITIES = REFERENCE_07_ACTIVITIES.map(entry => ({
  ...entry,
  date: toOctober(entry.date),
  at: toOctober(entry.at),
  completedAt: toOctober(entry.completedAt),
}));

export function InsightsLongMonthFixtureScreen({
  onSelectMonth,
}: {
  onSelectMonth?: (monthKey: string) => void;
} = {}) {
  const [selectedMonthKey, setSelectedMonthKey] = useState<string | null>(null);
  const [selectedDay, setSelectedDay] = useState<number | null>(null);

  const currentRecap = selectedMonthKey
    ? getMonthlyRecap(selectedMonthKey, SAMPLE_SEP_HISTORY)
    : null;

  if (selectedMonthKey && currentRecap) {
    return (
      <MonthlyRecapDetail
        recap={currentRecap}
        selectedDay={selectedDay}
        onSelectDay={(day) => setSelectedDay((prev) => (prev === day ? null : day))}
        onBack={() => {
          setSelectedMonthKey(null);
          setSelectedDay(null);
        }}
        onOpenWorkoutRecap={() => {}}
      />
    );
  }

  return (
    <InsightsOverview
      year={LONG_MONTH_FIXTURE.year}
      recapMonths={getRecapCarouselMonths('2026-10', [], LONG_MONTH_FIXTURE)}
      onSelectMonth={(mKey) => {
        if (onSelectMonth) {
          onSelectMonth(mKey);
        } else {
          setSelectedMonthKey(mKey);
          setSelectedDay(null);
        }
      }}
    />
  );
}
