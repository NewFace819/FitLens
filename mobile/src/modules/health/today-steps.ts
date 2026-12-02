/**
 * Today's step count for Home, read from Health Connect (the native module already exists).
 * Never throws: anything that goes wrong becomes a state the card can explain.
 */
import type { HealthConnectAdapter } from './health-connect';

export type TodaySteps =
  | { status: 'loading' }
  | { status: 'steps'; steps: number }
  /** Connected, but Health Connect has no step record for today yet. */
  | { status: 'no-data' }
  /** Health Connect is on this phone but FitLens may not read steps. */
  | { status: 'not-connected' }
  /** No Health Connect on this phone (or it needs an update), or reading failed. */
  | { status: 'unavailable' };

export async function readTodaySteps(adapter: HealthConnectAdapter): Promise<TodaySteps> {
  try {
    if ((await adapter.getSdkStatus()) !== 'available') return { status: 'unavailable' };
    if (!(await adapter.checkPermission())) return { status: 'not-connected' };
    const result = await adapter.getTodaySteps();
    return result.hasData && typeof result.steps === 'number'
      ? { status: 'steps', steps: Math.max(0, Math.round(result.steps)) }
      : { status: 'no-data' };
  } catch {
    return { status: 'unavailable' };
  }
}
