import { NativeModules } from 'react-native';
import type { MonthlyRecapData } from './monthly-recap-model';

export type GeminiMode = 'text' | 'training';
export type GeminiTurn = { question: string; answer: string };

// Chat with the trainer is out of scope (team decision 2026-11-14), so the Ask FitLens button and
// the question box are hidden. Photo highlights and the recap follow-ups still open, read-only.
// The chat code stays in place; return true here to show it again.
export function askFitLensEnabled(): boolean {
  return false;
}

export function insightsBackendUrl(): string | undefined {
  return NativeModules.InsightsBackendConfig?.url || undefined;
}

export class GeminiRequestError extends Error {
  constructor(
    readonly code: string,
    readonly retryAfterSeconds = 0,
  ) {
    super(code);
  }
}

async function request(
  url: string,
  options: RequestInit,
  signal: AbortSignal,
  timeout: number,
) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (signal.aborted) abort();
  else signal.addEventListener('abort', abort, { once: true });
  const deadline = setTimeout(abort, timeout);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    const result = await response.json().catch(() => null);
    if (!response.ok) {
      const retry = Number(response.headers.get('retry-after'));
      throw new GeminiRequestError(
        typeof result?.error === 'string' ? result.error : 'provider_unavailable',
        Number.isFinite(retry) && retry > 0 ? retry : 0,
      );
    }
    return result;
  } catch (error) {
    if (error instanceof GeminiRequestError) throw error;
    throw new GeminiRequestError(controller.signal.aborted ? 'timeout' : 'offline');
  } finally {
    clearTimeout(deadline);
    signal.removeEventListener('abort', abort);
  }
}

export async function getGeminiMode(url: string, signal: AbortSignal): Promise<GeminiMode | null> {
  const status = await request(`${url}/health`, {}, signal, 2200);
  return status?.ready === true ? (status.trainingContext === true ? 'training' : 'text') : null;
}

export function monthlyGeminiContext(
  recaps: readonly MonthlyRecapData[],
  currentMonth: string,
  selectedMonth: string | null,
) {
  const months = [...recaps]
    .sort((a, b) => a.monthKey === selectedMonth
      ? -1 : b.monthKey === selectedMonth ? 1 : b.monthKey.localeCompare(a.monthKey))
    .slice(0, 24)
    .map(month => ({
      month: month.monthKey,
      workouts: month.workoutCount,
      sessions: month.totalSessions,
      activeDays: month.activeDays,
      durationSeconds: month.durationSec,
      runningKm: month.calendarDays.flatMap(day => day.items).reduce(
        (sum, item) => item.type === 'activity' && item.activityType === 'run'
          ? sum + (item.distanceKm ?? 0) : sum,
        0,
      ),
    }));
  return { currentMonth, selectedMonth, months };
}

export async function askGemini(
  url: string,
  question: string,
  history: GeminiTurn[],
  training: ReturnType<typeof monthlyGeminiContext> | undefined,
  signal: AbortSignal,
): Promise<string> {
  const result = await request(`${url}/v1/ask`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question, history, training }),
  }, signal, 23_000);
  if (typeof result?.answer !== 'string' || !result.answer.trim()) {
    throw new GeminiRequestError('empty_response');
  }
  return result.answer;
}
