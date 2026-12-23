/**
 * AI week suggestion (Gemini, through the FitLens backend) — OWNER: Hải.
 *
 * The on-device draft (draft-model.js) always comes first and is shown at once. This module then
 * asks the backend to re-arrange that week from the same safe workouts and, if the answer passes
 * the checks below, swaps the sessions and adds a short explanation. Any failure (offline, slow,
 * rate-limited, an answer that breaks a rule) returns null and the on-device draft stays.
 *
 * Privacy: only goal, experience, numbers, enum lists and workout names are sent. No name, no email.
 * Safety: workouts are filtered here, again on the server, and every answer is checked here again.
 * Lighter week: after a hard or pain check-in an answer heavier than the on-device week is dropped.
 */
import { AI_WEEKLY_LIMIT } from '../../shared/config';
import { EXPERIENCES } from '../../shared/constants';
import { weekStartOf } from '../../shared/dates';
import { KEYS, read, write } from '../../shared/storage';
import type { AppStore, Draft, Workout } from './types';

const WorkoutModel = require('../../../../prototype/workout-model.js');
const DraftModel = require('../../../../prototype/draft-model.js');

/**
 * Weekly allowance. Counted here (shown to the user, works offline) and again on the server
 * (stops anyone calling the API directly). Only valid AI answers use one up.
 */
type AiPlanState = { installId: string; week: string; used: number };

function randomId(): string {
  let id = '';
  while (id.length < 20) id += Math.random().toString(36).slice(2);
  return id.slice(0, 20);
}

function loadState(): AiPlanState {
  const raw = read<Partial<AiPlanState> | null>(KEYS.aiPlan, null);
  const installId = typeof raw?.installId === 'string' && /^[a-z0-9]{12,40}$/.test(raw.installId) ? raw.installId : randomId();
  const used = typeof raw?.used === 'number' && Number.isFinite(raw.used) ? Math.max(0, Math.floor(raw.used)) : 0;
  const state = { installId, week: typeof raw?.week === 'string' ? raw.week : '', used };
  if (!raw || raw.installId !== installId) write(KEYS.aiPlan, state);
  return state;
}

/** Anonymous random id for this install (no device or personal data). Sent so the server can count per phone. */
export function getInstallId(): string {
  return loadState().installId;
}

/** AI suggestions left in the week of `today` (YYYY-MM-DD). */
export function aiUsesLeft(today: string, limit = AI_WEEKLY_LIMIT): number {
  const s = loadState();
  const used = s.week === weekStartOf(today) ? s.used : 0;
  return Math.max(0, limit - used);
}

/** Counts one AI week. `serverLeft` (when the server says how many remain) wins if it is lower. */
export function recordAiUse(today: string, serverLeft?: number | null, limit = AI_WEEKLY_LIMIT): number {
  const s = loadState();
  const week = weekStartOf(today);
  let used = (s.week === week ? s.used : 0) + 1;
  if (typeof serverLeft === 'number' && Number.isFinite(serverLeft)) used = Math.max(used, limit - serverLeft);
  write(KEYS.aiPlan, { installId: s.installId, week, used: Math.min(limit, used) });
  return Math.max(0, limit - used);
}

/** The server says this week is used up (e.g. after a reinstall): match it locally. */
function markWeekUsedUp(today: string, limit = AI_WEEKLY_LIMIT) {
  const s = loadState();
  write(KEYS.aiPlan, { installId: s.installId, week: weekStartOf(today), used: limit });
}

export type AiSuggestion = {
  draft: Draft;
  summary: string;
  /** One short line per session date. */
  reasons: Record<string, string>;
  model: string;
  /** AI suggestions left this week after this one. */
  left: number;
};

type Candidate = {
  id: string;
  title: string;
  minutes: number;
  goals: string[];
  muscles: string[];
  regions: string[];
  equipment: string[];
  exercises: string[];
};

/** Steps the plan adds to this workout so it fills the user's minutes, as generateDraft does. */
function extraOf(w: Workout, draft: Draft): number {
  const { profile, adjust } = draft;
  const minutes = DraftModel.lightFor(adjust.reason) ? profile.minutes : adjust.minutes;
  return DraftModel.extraFor(w, minutes, profile.experience, adjust.reason);
}

// Candidates are goal-tagged plan workouts, and only templates carry goals.
const templateOf = (id: string) => (WorkoutModel.TEMPLATES as Workout[]).find(t => t.id === id);

/** Same safety filter as generateDraft: goal-tagged plan workouts the profile can safely do. */
export function safeCandidates(store: Pick<AppStore, 'listWorkouts' | 'estimateMinutes' | 'exerciseName'>, draft: Draft): Candidate[] {
  const have = draft.profile.equipment ?? [];
  const avoid = draft.profile.avoidRegions ?? [];
  const candidates = store
    .listWorkouts()
    .filter((w: Workout) => Array.isArray(w.goals) && w.items.length > 0)
    .map((w: Workout) => ({
      w,
      equipment: WorkoutModel.equipmentOf(w) as string[],
      regions: WorkoutModel.regionsOf(w) as string[],
    }))
    .filter(({ equipment, regions }) =>
      equipment.every(e => (have as string[]).includes(e)) && !regions.some(r => (avoid as string[]).includes(r)))
    // Gentle workouts carry no goal: they are the fallback for when nothing for a goal is safe (as in generateDraft).
    .filter(({ w }, _i, all) => (w.goals ?? []).length > 0 || all.every(c => !c.w.goals?.length))
    .slice(0, 40)
    .map(({ w, equipment, regions }) => ({
      id: w.id,
      title: w.title.slice(0, 80),
      minutes: Math.max(1, store.estimateMinutes(DraftModel.extendWorkout(w, extraOf(w, draft)))),
      goals: w.goals ?? [],
      muscles: WorkoutModel.musclesOf(w) as string[],
      regions,
      equipment,
      exercises: w.items.slice(0, 20).map(i => store.exerciseName(i.exerciseId)),
    }));
  // Offer only workouts close to the chosen minutes (the same 60% rule as generateDraft), so a 45-minute
  // week does not come back with a 15-minute session. With fewer than two of those, or after a hard or pain
  // week (short on purpose), offer everything.
  if (DraftModel.lightFor(draft.adjust.reason)) return candidates;
  const onGoal = candidates.filter(c => c.goals.includes(draft.profile.goal));
  const longest = Math.max(0, ...(onGoal.length ? onGoal : candidates).map(c => c.minutes));
  const near = candidates.filter(c => c.minutes >= longest * 0.6);
  return near.length >= 2 ? near : candidates;
}


/** First weekday (0 = Monday) still open in the draft's week: days before today are over. */
export function firstDayOffset(weekDates: string[], today: string): number {
  if (!weekDates.length || today <= weekDates[0]) return 0;
  const i = weekDates.indexOf(today);
  return i < 0 ? 6 : i;
}

export function buildRequest(draft: Draft, experience: string | undefined, candidates: Candidate[], firstDay = 0) {
  return {
    week_start: draft.weekStart,
    first_day_offset: firstDay,
    profile: {
      goal: draft.profile.goal,
      experience: (EXPERIENCES as readonly string[]).includes(experience ?? '') ? experience : 'beginner',
      days_per_week: draft.profile.daysPerWeek,
      minutes: Math.min(120, Math.max(10, Math.round(draft.profile.minutes))),
      equipment: draft.profile.equipment,
      avoid_regions: draft.profile.avoidRegions,
    },
    adjust: {
      reason: draft.adjust.reason,
      // Only as many sessions as the on-device draft could fit (fewer late in the week).
      days_per_week: draft.sessions.length,
      minutes: Math.min(120, Math.max(10, Math.round(draft.adjust.minutes))),
    },
    candidates,
  };
}

/** Total load of a week as its sessions run, with `light` sets taken off each (draft-model.js loadOf). null = unknown workout. */
function weekLoad(sessions: Draft['sessions'], light: 1 | 2): { seconds: number; effort: number } | null {
  const total = { seconds: 0, effort: 0 };
  for (const s of sessions) {
    const w = templateOf(s.workoutId);
    if (!w) return null;
    const load = DraftModel.loadOf(DraftModel.sessionWorkout(w, { extra: s.extra, light })) as { seconds: number; effort: number };
    total.seconds += load.seconds;
    total.effort += load.effort;
  }
  return total;
}

/** Checks the server answer against the request again; returns null if anything is off. */
export function readResponse(body: unknown, draft: Draft, candidates: Candidate[], weekDates: string[], firstDay = 0): AiSuggestion | null {
  if (!body || typeof body !== 'object') return null;
  const b = body as { summary?: unknown; model?: unknown; sessions?: unknown };
  if (typeof b.summary !== 'string' || !b.summary.trim() || !Array.isArray(b.sessions)) return null;
  const ids = new Set(candidates.map(c => c.id));
  const sessions: Draft['sessions'] = [];
  const reasons: Record<string, string> = {};
  for (const raw of b.sessions) {
    const s = raw as { workout_id?: unknown; date?: unknown; reason?: unknown };
    if (typeof s.workout_id !== 'string' || !ids.has(s.workout_id)) return null;
    if (typeof s.date !== 'string' || !weekDates.slice(firstDay).includes(s.date) || reasons[s.date] !== undefined) return null;
    reasons[s.date] = typeof s.reason === 'string' ? s.reason.trim().slice(0, 120) : '';
    // Same training time as the on-device draft (Build my week's "When do you usually train?").
    const template = templateOf(s.workout_id);
    const extra = template ? extraOf(template, draft) : 0;
    sessions.push({ workoutId: s.workout_id, date: s.date, time: draft.sessions[0]?.time ?? null, ...(extra ? { extra } : {}) });
  }
  if (sessions.length !== draft.sessions.length) return null;
  // Same rest-day rule as the on-device draft: a beginner never trains more than 2 days in a row.
  const offsets = sessions.map(s => weekDates.indexOf(s.date));
  if (DraftModel.longestRun(offsets) > DraftModel.maxRunFor(draft.profile.experience)) return null;
  // After a hard or pain week the on-device draft is the lighter week: the workouts of a normal week,
  // each with fewer sets. The AI may pick other workouts. If its week (with the same sets taken off)
  // is heavier than the on-device one, in time or in sets x level, the on-device week stays.
  const light = DraftModel.lightFor(draft.adjust.reason);
  if (light) {
    const mine = weekLoad(draft.sessions, light);
    const theirs = weekLoad(sessions, light);
    if (!mine || !theirs || theirs.seconds > mine.seconds || theirs.effort > mine.effort) return null;
  }
  sessions.sort((a, z) => (a.date < z.date ? -1 : 1));
  return {
    draft: { ...draft, sessions },
    summary: b.summary.trim().slice(0, 240),
    reasons,
    model: typeof b.model === 'string' ? b.model : 'gemini',
    left: 0, // set by suggestWeek once the use is recorded
  };
}

export type SuggestOptions = {
  baseUrl: string;
  store: Pick<AppStore, 'listWorkouts' | 'estimateMinutes' | 'exerciseName' | 'weekDates'>;
  draft: Draft;
  experience?: string;
  fetchImpl?: typeof fetch;
  /** The backend may tell Gemini to try a second model, so allow a little time. */
  timeoutMs?: number;
  /** Today (YYYY-MM-DD), for the weekly allowance. */
  today: string;
};

/**
 * Fire-and-forget ping when Plan opens, so the serverless function is warm by the time the user
 * taps Preview (saves the few seconds of a cold start). Never throws.
 */
export function wakeBackend(baseUrl: string, fetchImpl: typeof fetch = fetch): void {
  if (!baseUrl) return;
  fetchImpl(`${baseUrl.replace(/\/+$/, '')}/health`).catch(() => {});
}

/** Never throws. null = keep the on-device draft. */
export async function suggestWeek(opts: SuggestOptions): Promise<AiSuggestion | null> {
  const { baseUrl, store, draft, experience, fetchImpl = fetch, timeoutMs = 30000, today } = opts;
  if (!baseUrl || !draft.sessions.length || aiUsesLeft(today) <= 0) return null;
  const candidates = safeCandidates(store, draft);
  if (!candidates.length) return null;
  const weekDates = store.weekDates(draft.weekStart);
  const firstDay = firstDayOffset(weekDates, today);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(`${baseUrl.replace(/\/+$/, '')}/v1/plan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-FitLens-Install': getInstallId() },
      body: JSON.stringify(buildRequest(draft, experience, candidates, firstDay)),
      signal: controller.signal,
    });
    if (!res.ok) {
      if (res.status === 429) {
        const detail = await res.json().then((j: { detail?: unknown }) => j?.detail).catch(() => null);
        if (detail === 'weekly_limit') markWeekUsedUp(today);
      }
      return null;
    }
    const body = (await res.json()) as { left_this_week?: unknown };
    const result = readResponse(body, draft, candidates, weekDates, firstDay);
    if (!result) return null;
    const serverLeft = typeof body.left_this_week === 'number' ? body.left_this_week : null;
    return { ...result, left: recordAiUse(today, serverLeft) };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
