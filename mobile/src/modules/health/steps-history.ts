/**
 * Persistent daily step history synced from Health Connect.
 * Stored as a compact `{ [YYYY-MM-DD]: steps }` map under `fitlens.steps`
 * and automatically pruned to the last 90 days so device storage stays tiny.
 */
import { addDays, isDateKey, toDateKey, type DateKey } from '../../shared/dates';
import { KEYS, read, write } from '../../shared/storage';
import type { DailyStepsRecord, HealthConnectAdapter } from './health-connect';

const MAX_STORED_DAYS = 90;

export type StepsByDate = Record<DateKey, number>;

function parseStepsMap(data: unknown): StepsByDate {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return {};
  const out: StepsByDate = {};
  for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
    if (!isDateKey(key)) continue;
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) continue;
    out[key] = Math.round(value);
  }
  return out;
}

/** Synchronous read of locally cached daily step counts. */
export function getStoredSteps(): StepsByDate {
  return read(KEYS.steps, {} as StepsByDate, { parse: parseStepsMap });
}

/**
 * Merges new daily step readings into `fitlens.steps`, keeping older cached days
 * within the 90-day retention window. Writes only when the stored map actually changes.
 */
export function saveStepsBatch(
  records: readonly DailyStepsRecord[],
  today: DateKey = toDateKey(new Date()),
): StepsByDate {
  const current = getStoredSteps();
  const cutoff = addDays(today, -(MAX_STORED_DAYS - 1));
  const next: StepsByDate = {};

  for (const [date, count] of Object.entries(current)) {
    if (date >= cutoff && date <= today) {
      next[date] = count;
    }
  }

  for (const record of records) {
    if (!isDateKey(record.date)) continue;
    if (record.date < cutoff || record.date > today) continue;
    if (!Number.isFinite(record.steps) || record.steps < 0) continue;
    const count = Math.round(record.steps);
    // Keep the larger reading for the same day in case a provider sync temporarily lags.
    next[record.date] = Math.max(next[record.date] ?? 0, count);
  }

  const prevKeys = Object.keys(current).sort();
  const nextKeys = Object.keys(next).sort();
  const changed =
    prevKeys.length !== nextKeys.length ||
    nextKeys.some((k, i) => k !== prevKeys[i] || next[k] !== current[k]);

  if (changed) {
    write(KEYS.steps, next);
  }
  return next;
}

/**
 * Syncs up to `days` days of step counts from Health Connect into local storage.
 * Never throws; returns the latest locally cached map if Health Connect is unavailable.
 */
export async function syncStepsHistory(
  adapter: HealthConnectAdapter,
  days = 30,
  now: Date = new Date(),
): Promise<StepsByDate> {
  const today = toDateKey(now);
  try {
    if ((await adapter.getSdkStatus()) !== 'available') return getStoredSteps();
    if (!(await adapter.checkPermission())) return getStoredSteps();

    const batch: DailyStepsRecord[] = [];
    if (typeof adapter.getStepsHistory === 'function') {
      const history = await adapter.getStepsHistory(days);
      batch.push(...history);
    }
    const todayResult = await adapter.getTodaySteps();
    if (todayResult.hasData && typeof todayResult.steps === 'number') {
      batch.push({ date: today, steps: Math.max(0, Math.round(todayResult.steps)) });
    }
    return saveStepsBatch(batch, today);
  } catch {
    return getStoredSteps();
  }
}

/** Average daily steps across days with recorded movement (> 0), or null if none. */
export function averageDailySteps(map: StepsByDate, excludeDate?: DateKey): number | null {
  const values = Object.entries(map)
    .filter(([date, count]) => date !== excludeDate && count > 0)
    .map(([, count]) => count);
  if (values.length === 0) return null;
  return Math.round(values.reduce((sum, n) => sum + n, 0) / values.length);
}
