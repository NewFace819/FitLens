/** Owner: npdwuy. "Your month in motion", one calculation for both History and Recap. */
import type { DateKey } from '../../shared/dates';
import { getActivities } from '../activity/activity';
import { getMarkedDoneSessions } from '../rhythm/rhythm';
import { getHistory } from './history';
import { monthTotals } from './history-summary';

export type MonthInMotion = {
  /** "December" */
  month: string;
  /** Recorded workouts with at least one set, plus plan sessions marked as done by hand. */
  workouts: number;
  /** Runs, walks and other activities. */
  activities: number;
  durationSec: number;
  volumeKg: number;
};

/** Everything done in the calendar month that contains `date`. */
export function getMonthInMotion(date: DateKey): MonthInMotion {
  const inMonth = (row: { date: DateKey }) => row.date.startsWith(date.slice(0, 7));
  const recorded = monthTotals(getHistory(), date);
  const activities = getActivities().filter(inMonth);
  return {
    month: recorded.month,
    workouts: recorded.sessions + getMarkedDoneSessions().filter(inMonth).length,
    activities: activities.length,
    durationSec: recorded.durationSec + activities.reduce((sum, a) => sum + a.durationSec, 0),
    volumeKg: recorded.volumeKg,
  };
}
