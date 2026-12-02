import {
  buildTrainingFocusSummary,
  FOCUS_CORAL_PALETTE,
  formatFocusRangeLabel,
  getFocusPeriodRange,
  getHeatLevel,
  pickDefaultFocusAnchor,
  shiftFocusAnchor,
} from './training-focus-model';
import type { HistoryEntry } from '../history/history-model';

const SAMPLE_ENTRIES: HistoryEntry[] = [
  {
    id: 'h-1',
    sessionId: null,
    workoutId: 'tpl-upper',
    date: '2026-10-14',
    durationSec: 2400,
    stoppedByPain: false,
    sets: [
      { exerciseId: 'bench-press', kg: 60, reps: 8 },
      { exerciseId: 'bench-press', kg: 60, reps: 8 },
      { exerciseId: 'lat-pulldown', kg: 50, reps: 10 },
    ],
  },
  {
    id: 'h-2',
    sessionId: null,
    workoutId: 'tpl-lower',
    date: '2026-10-16',
    durationSec: 2600,
    stoppedByPain: false,
    sets: [
      { exerciseId: 'goblet-squat', kg: 24, reps: 10 },
      { exerciseId: 'romanian-deadlift', kg: 60, reps: 8 },
      { exerciseId: 'romanian-deadlift', kg: 60, reps: 8 },
    ],
  },
];

describe('training-focus-model', () => {
  test('computes week, month, and year period ranges and step shifts', () => {
    expect(getFocusPeriodRange('2026-10-14', 'week')).toEqual({
      start: '2026-10-12',
      end: '2026-10-19',
    });
    expect(getFocusPeriodRange('2026-10-14', 'month')).toEqual({
      start: '2026-10-01',
      end: '2026-11-01',
    });
    expect(getFocusPeriodRange('2026-10-14', 'year')).toEqual({
      start: '2026-01-01',
      end: '2027-01-01',
    });

    expect(shiftFocusAnchor('2026-10-14', 'week', -1)).toBe('2026-10-07');
    expect(shiftFocusAnchor('2026-10-14', 'month', 1)).toBe('2026-11-01');
    expect(shiftFocusAnchor('2026-10-14', 'year', -1)).toBe('2025-01-01');
  });

  test('formats range labels cleanly without middle dots', () => {
    expect(formatFocusRangeLabel('2026-10-14', 'week')).toBe('12 – 18 Oct 2026');
    expect(formatFocusRangeLabel('2026-10-14', 'month')).toBe('October 2026');
    expect(formatFocusRangeLabel('2026-10-14', 'year')).toBe('2026');
  });

  test('aggregates 17 muscle groups with 1.0 main and 0.5 supporting weights and normalized zone shares', () => {
    const summary = buildTrainingFocusSummary(SAMPLE_ENTRIES, '2026-10-14', 'week');
    expect(summary.totalSets).toBe(6);
    expect(summary.sessions).toBe(2);

    // Glutes: 1 goblet-squat + 2 romanian-deadlift = 3 direct
    expect(summary.muscles.glutes.direct).toBe(3);
    expect(summary.muscles.glutes.supporting).toBe(0);
    expect(summary.muscles.glutes.score).toBe(3);
    expect(summary.muscles.glutes.level).toBe(4);

    // Triceps: supporting from 2 bench-press sets = 1.0 score
    expect(summary.muscles.triceps.direct).toBe(0);
    expect(summary.muscles.triceps.supporting).toBe(2);
    expect(summary.muscles.triceps.score).toBe(1);

    const pctSum = summary.zoneShares.reduce((acc, z) => acc + z.pct, 0);
    expect(pctSum).toBe(100);
    expect(FOCUS_CORAL_PALETTE).toHaveLength(5);
    expect(getHeatLevel(0, 3)).toBe(0);
  });

  test('picks latest populated date when current week is empty', () => {
    expect(pickDefaultFocusAnchor(SAMPLE_ENTRIES, '2026-11-30')).toBe('2026-10-16');
    expect(pickDefaultFocusAnchor(SAMPLE_ENTRIES, '2026-10-15')).toBe('2026-10-15');
  });
});
