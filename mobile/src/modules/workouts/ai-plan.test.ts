/** AI week suggestion: what is sent, and that any bad or failed answer keeps the on-device draft. */
import { hydrate } from '../../shared/storage';
import { getStore } from './store';
import { aiUsesLeft, getInstallId, readResponse, recordAiUse, safeCandidates, suggestWeek } from './ai-plan';
import type { Draft } from './types';

const WEEK = '2026-11-09';
const TODAY = '2026-11-09'; // Monday of WEEK: every day is still open

function ruleDraft(avoidRegions: Draft['profile']['avoidRegions'] = [], equipment: Draft['profile']['equipment'] = []) {
  const draft = getStore().generateDraft({ goal: 'habit', daysPerWeek: 3, minutes: 45, equipment, avoidRegions }, WEEK, 0);
  if (!draft) throw new Error('expected an on-device draft');
  return draft;
}

function fakeFetch(status: number, body: unknown) {
  const calls: { url: string; body: any; headers: Record<string, string> }[] = [];
  const impl = (async (url: string, init: RequestInit) => {
    calls.push({ url, body: JSON.parse(String(init.body)), headers: init.headers as Record<string, string> });
    return { ok: status >= 200 && status < 300, status, json: async () => body } as Response;
  }) as unknown as typeof fetch;
  return { impl, calls };
}

beforeEach(async () => {
  await hydrate(null);
});

test('candidates follow the same safety filter as the on-device draft', () => {
  const draft = ruleDraft(['knees']);
  const candidates = safeCandidates(getStore(), draft);
  expect(candidates.length).toBeGreaterThan(0);
  for (const c of candidates) {
    expect(c.regions).not.toContain('knees');
    expect(c.equipment).toEqual([]); // no equipment in this profile
  }
  // Every workout the rules picked is also offered to the AI.
  for (const s of draft.sessions) expect(candidates.map(c => c.id)).toContain(s.workoutId);
});

test('a valid answer replaces the sessions and keeps the rest of the draft', async () => {
  const draft = ruleDraft();
  const ids = safeCandidates(getStore(), draft).map(c => c.id);
  const { impl, calls } = fakeFetch(200, {
    source: 'gemini',
    model: 'gemini-test',
    summary: 'Three easy sessions with rest days between.',
    sessions: [
      { workout_id: ids[0], date: '2026-11-13', reason: 'Finish the week.' },
      { workout_id: ids[0], date: '2026-11-09', reason: 'Start fresh.' },
      { workout_id: ids[1] ?? ids[0], date: '2026-11-11', reason: 'Midweek.' },
    ],
  });
  const result = await suggestWeek({ today: TODAY, baseUrl: 'https://api.test/', store: getStore(), draft, experience: 'intermediate', fetchImpl: impl });
  expect(calls[0].url).toBe('https://api.test/v1/plan');
  const sent = calls[0].body;
  expect(sent.profile).toEqual({ goal: 'habit', experience: 'intermediate', days_per_week: 3, minutes: 45, equipment: [], avoid_regions: [] });
  expect(JSON.stringify(sent)).not.toMatch(/name"|email/i);
  expect(result).not.toBeNull();
  expect(result!.draft.sessions.map(s => s.date)).toEqual(['2026-11-09', '2026-11-11', '2026-11-13']);
  expect(result!.draft.adjust).toEqual(draft.adjust);
  expect(result!.reasons['2026-11-09']).toBe('Start fresh.');
  expect(result!.model).toBe('gemini-test');
});

test('an answer with too many days in a row is dropped for a beginner, allowed up to 3 for others', async () => {
  const answer = (draft: Draft) => {
    const id = safeCandidates(getStore(), draft)[0].id;
    return fakeFetch(200, {
      summary: 'Three days in a row.',
      sessions: ['2026-11-09', '2026-11-10', '2026-11-11'].map(date => ({ workout_id: id, date, reason: '' })),
    }).impl;
  };
  const beginner = ruleDraft(); // no experience given → treated as a beginner
  expect(await suggestWeek({ today: TODAY, baseUrl: 'https://api.test', store: getStore(), draft: beginner, fetchImpl: answer(beginner) })).toBeNull();
  const regular = getStore().generateDraft({ goal: 'habit', experience: 'intermediate', daysPerWeek: 3, minutes: 45, equipment: [], avoidRegions: [] }, WEEK, 0)!;
  const result = await suggestWeek({ today: TODAY, baseUrl: 'https://api.test', store: getStore(), draft: regular, experience: 'intermediate', fetchImpl: answer(regular) });
  expect(result?.draft.sessions.map(s => s.date)).toEqual(['2026-11-09', '2026-11-10', '2026-11-11']);
});

test.each([
  ['server error', 503, { detail: 'busy' }],
  ['unknown workout', 200, { summary: 'x', sessions: [{ workout_id: 'tpl-made-up', date: '2026-11-09', reason: '' }] }],
  ['wrong number of sessions', 200, { summary: 'x', sessions: [] }],
  ['date outside the week', 200, { summary: 'x', sessions: [{ workout_id: 'tpl-full', date: '2026-11-20', reason: '' }] }],
  ['not JSON-shaped', 200, 'oops'],
])('%s → null (keep the on-device draft)', async (_label, status, body) => {
  const { impl } = fakeFetch(status, body);
  expect(await suggestWeek({ today: TODAY, baseUrl: 'https://api.test', store: getStore(), draft: ruleDraft(), fetchImpl: impl })).toBeNull();
});

test('network failure or no backend URL → null, never throws', async () => {
  const failing = (async () => { throw new Error('offline'); }) as unknown as typeof fetch;
  expect(await suggestWeek({ today: TODAY, baseUrl: 'https://api.test', store: getStore(), draft: ruleDraft(), fetchImpl: failing })).toBeNull();
  const { impl, calls } = fakeFetch(200, {});
  expect(await suggestWeek({ today: TODAY, baseUrl: '', store: getStore(), draft: ruleDraft(), fetchImpl: impl })).toBeNull();
  expect(calls).toHaveLength(0);
});

test('a slow backend is cut off by the timeout', async () => {
  const hanging = ((_url: string, init: RequestInit) =>
    new Promise((_resolve, reject) => init.signal!.addEventListener('abort', () => reject(new Error('aborted'))))) as unknown as typeof fetch;
  expect(await suggestWeek({ today: TODAY, baseUrl: 'https://api.test', store: getStore(), draft: ruleDraft(), fetchImpl: hanging, timeoutMs: 10 })).toBeNull();
});


describe('weekly allowance (3 AI weeks per calendar week)', () => {
  const validBody = (draft: Draft, left?: number) => {
    const id = safeCandidates(getStore(), draft)[0].id;
    return {
      summary: 'ok',
      model: 'm',
      sessions: ['2026-11-09', '2026-11-11', '2026-11-13'].map(date => ({ workout_id: id, date, reason: 'r' })),
      ...(left === undefined ? {} : { left_this_week: left }),
    };
  };

  test('three valid answers use up the week; the fourth is not even sent', async () => {
    const draft = ruleDraft();
    const { impl, calls } = fakeFetch(200, validBody(draft));
    const lefts = [];
    for (let i = 0; i < 3; i++) {
      lefts.push((await suggestWeek({ today: TODAY, baseUrl: 'https://api.test', store: getStore(), draft, fetchImpl: impl }))!.left);
    }
    expect(lefts).toEqual([2, 1, 0]);
    expect(aiUsesLeft(TODAY)).toBe(0);
    expect(await suggestWeek({ today: TODAY, baseUrl: 'https://api.test', store: getStore(), draft, fetchImpl: impl })).toBeNull();
    expect(calls).toHaveLength(3);
  });

  test('failed or rejected answers do not use one up', async () => {
    const { impl } = fakeFetch(503, { detail: 'busy' });
    await suggestWeek({ today: TODAY, baseUrl: 'https://api.test', store: getStore(), draft: ruleDraft(), fetchImpl: impl });
    expect(aiUsesLeft(TODAY)).toBe(3);
  });

  test('the allowance resets on Monday', () => {
    recordAiUse(TODAY);
    recordAiUse(TODAY);
    recordAiUse(TODAY);
    expect(aiUsesLeft('2026-11-15')).toBe(0); // Sunday, same week
    expect(aiUsesLeft('2026-11-16')).toBe(3); // next Monday
  });

  test('the server count wins when it is lower (e.g. after reinstalling the app)', async () => {
    const draft = ruleDraft();
    const { impl } = fakeFetch(200, validBody(draft, 0));
    const result = await suggestWeek({ today: TODAY, baseUrl: 'https://api.test', store: getStore(), draft, fetchImpl: impl });
    expect(result!.left).toBe(0);
    expect(aiUsesLeft(TODAY)).toBe(0);
  });

  test('a weekly_limit answer from the server marks the week as used up', async () => {
    const { impl } = fakeFetch(429, { detail: 'weekly_limit' });
    expect(await suggestWeek({ today: TODAY, baseUrl: 'https://api.test', store: getStore(), draft: ruleDraft(), fetchImpl: impl })).toBeNull();
    expect(aiUsesLeft(TODAY)).toBe(0);
  });

  test('a plain 429 (too many per minute) does not', async () => {
    const { impl } = fakeFetch(429, { detail: 'Too many requests. Try again in a minute.' });
    await suggestWeek({ today: TODAY, baseUrl: 'https://api.test', store: getStore(), draft: ruleDraft(), fetchImpl: impl });
    expect(aiUsesLeft(TODAY)).toBe(3);
  });

  test('the same anonymous install id is sent every time', async () => {
    const draft = ruleDraft();
    const { impl, calls } = fakeFetch(200, validBody(draft));
    await suggestWeek({ today: TODAY, baseUrl: 'https://api.test', store: getStore(), draft, fetchImpl: impl });
    await suggestWeek({ today: TODAY, baseUrl: 'https://api.test', store: getStore(), draft, fetchImpl: impl });
    const id = getInstallId();
    expect(id).toMatch(/^[a-z0-9]{20}$/);
    expect(calls.map(c => c.headers['X-FitLens-Install'])).toEqual([id, id]);
  });
});

test('midweek the server is told which days are over, past days are rejected, and the training time is kept', async () => {
  const wed = '2026-11-11';
  const draft = getStore().generateDraft({ goal: 'habit', daysPerWeek: 3, minutes: 45, equipment: [], avoidRegions: [] }, WEEK, 0, { fromDate: wed, time: '07:00' })!;
  const ids = safeCandidates(getStore(), draft).map(c => c.id);
  const ok = fakeFetch(200, {
    summary: 'Three sessions from today.',
    sessions: [
      { workout_id: ids[0], date: '2026-11-11', reason: 'Today.' },
      { workout_id: ids[0], date: '2026-11-13', reason: 'Friday.' },
      { workout_id: ids[0], date: '2026-11-15', reason: 'Sunday.' },
    ],
  });
  const result = await suggestWeek({ today: wed, baseUrl: 'https://api.test', store: getStore(), draft, fetchImpl: ok.impl });
  expect(ok.calls[0].body.first_day_offset).toBe(2);
  expect(ok.calls[0].body.adjust.days_per_week).toBe(3);
  expect(result!.draft.sessions.map(s => s.time)).toEqual(['07:00', '07:00', '07:00']);

  const past = fakeFetch(200, {
    summary: 'x',
    sessions: [
      { workout_id: ids[0], date: '2026-11-09', reason: 'Monday is over.' },
      { workout_id: ids[0], date: '2026-11-13', reason: 'x' },
      { workout_id: ids[0], date: '2026-11-15', reason: 'x' },
    ],
  });
  expect(await suggestWeek({ today: wed, baseUrl: 'https://api.test', store: getStore(), draft, fetchImpl: past.impl })).toBeNull();
});

test('late in the week only the sessions that fit are asked for', async () => {
  const sat = '2026-11-14';
  const draft = getStore().generateDraft({ goal: 'habit', daysPerWeek: 3, minutes: 45, equipment: [], avoidRegions: [] }, WEEK, 0, { fromDate: sat })!;
  const { impl, calls } = fakeFetch(503, { detail: 'busy' });
  await suggestWeek({ today: sat, baseUrl: 'https://api.test', store: getStore(), draft, fetchImpl: impl });
  expect(calls[0].body.first_day_offset).toBe(5);
  expect(calls[0].body.adjust.days_per_week).toBe(2);
});

test('the AI only gets workouts close to the chosen minutes, and its sessions are as long as the on-device ones', () => {
  const draft = getStore().generateDraft({ goal: 'habit', daysPerWeek: 3, minutes: 45, equipment: [], avoidRegions: [] }, WEEK)!;
  const candidates = safeCandidates(getStore(), draft);
  expect(candidates.map(c => c.id)).not.toContain('tpl-bodyweight'); // 15 minutes at most for a beginner
  expect(candidates.every(c => c.goals.length > 0 && c.minutes >= 20)).toBe(true);
  const first = draft.sessions[0];
  const body = { summary: 'A week.', sessions: draft.sessions.map(s => ({ workout_id: s.workoutId, date: s.date, reason: '' })) };
  expect(readResponse(body, draft, candidates, getStore().weekDates(WEEK))!.draft.sessions[0].extra).toBe(first.extra);
});

describe('lighter week: an AI answer heavier than the on-device week is dropped', () => {
  const profile = { goal: 'habit' as const, daysPerWeek: 3 as const, minutes: 45, equipment: [], avoidRegions: [] };
  const dates = ['2026-11-09', '2026-11-11', '2026-11-13'];
  const answer = (ids: string[]) => ({ summary: 'A week.', sessions: ids.map((workout_id, i) => ({ workout_id, date: dates[i], reason: '' })) });
  const read = (draft: Draft, ids: string[]) =>
    readResponse(answer(ids), draft, safeCandidates(getStore(), draft), getStore().weekDates(WEEK));

  test.each([[-0.2, 'hard'], [-0.3, 'pain']])('loadAdjust %s (%s)', (loadAdjust, reason) => {
    const draft = getStore().generateDraft(profile, WEEK, loadAdjust)!;
    expect(draft.adjust.reason).toBe(reason);
    const mine = draft.sessions.map(s => s.workoutId);
    const longer = Array(mine.length).fill('tpl-home-full'); // the longest workout, every day
    // The same workouts in another order are as light as the on-device week: accepted.
    const ok = read(draft, [...mine].reverse());
    expect(ok).not.toBeNull();
    expect(ok!.draft.adjust).toEqual(draft.adjust); // so applyDraft still takes the sets off
    // Longer workouts make the week heavier than the on-device one: dropped, the on-device week stays.
    expect(read(draft, longer.slice(0, mine.length))).toBeNull();
  });

  test('a normal or easy week is not limited', () => {
    for (const loadAdjust of [0, 0.1]) {
      const draft = getStore().generateDraft(profile, WEEK, loadAdjust)!;
      expect(read(draft, ['tpl-walk', 'tpl-cardio', 'tpl-walk'])).not.toBeNull();
    }
  });
});
