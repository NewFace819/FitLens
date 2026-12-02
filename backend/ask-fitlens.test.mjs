import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { createAskFitLensServer } from './ask-fitlens.mjs';

const answer = (text = 'Keep your sessions short and consistent.') => Response.json({
  candidates: [{ content: { parts: [{ text: 'hidden reasoning', thought: true }, { text }] } }],
});

async function start(t, options) {
  const server = createAskFitLensServer({ apiKey: 'test-key', ...options });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => {
    server.close();
    server.closeAllConnections();
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  return {
    base,
    post: (body, extra = {}) => fetch(`${base}/v1/ask`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body), ...extra,
    }),
  };
}

test('keeps the key in the upstream header, omits disabled training context and returns visible text only', async t => {
  const { post } = await start(t, { fetchImpl: async (url, options) => {
    assert.match(url, /^https:\/\/generativelanguage\.googleapis\.com\//);
    assert.equal(options.headers['x-goog-api-key'], 'test-key');
    assert.ok(!options.body.includes('private context'));
    const body = JSON.parse(options.body);
    assert.deepEqual(body.contents.map(turn => turn.role), ['user', 'model', 'user']);
    return answer();
  } });
  const response = await post({
    question: 'How can I train regularly?',
    history: [{ question: 'How do I get started?', answer: 'Start small.' }],
    training: { private: 'private context' },
  });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { answer: 'Keep your sessions short and consistent.' });
});

test('accepts only the allowlisted monthly figures when training context is enabled', async t => {
  const { post } = await start(t, { allowTrainingContext: true, fetchImpl: async (_, { body }) => {
    assert.ok(body.includes('durationSeconds'));
    assert.ok(!body.includes('private-note'));
    return answer();
  } });
  const training = {
    currentMonth: '2026-12', selectedMonth: null,
    months: [{ month: '2026-11', workouts: 4, sessions: 4, activeDays: 4,
      durationSeconds: 4200, runningKm: 0, notes: 'private-note' }],
  };
  assert.equal((await post({ question: 'Summarize this', training })).status, 200);
  training.months[0].runningKm = -2;
  assert.equal((await post({ question: 'Summarize this', training })).status, 400);
});

test('rejects browser, invalid, and oversized requests before contacting Gemini', async t => {
  let attempts = 0;
  const { post } = await start(t, { fetchImpl: async () => { attempts++; return answer(); } });
  assert.equal((await post({ question: '' })).status, 400);
  assert.equal((await post({ question: 'x'.repeat(100_000) })).status, 413);
  assert.equal((await post({ question: 'Hello' }, { headers: {
    'content-type': 'application/json', origin: 'https://example.com',
  } })).status, 403);
  assert.equal(attempts, 0);
});

test('reports a missing key without spending a request', async t => {
  const { base, post } = await start(t, { apiKey: '' });
  assert.deepEqual(await fetch(`${base}/health`).then(res => res.json()), { ready: false, trainingContext: false });
  const response = await post({ question: 'Hello' });
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: 'not_configured' });
});

test('sheds excess concurrent work and releases the slot afterwards', async t => {
  let finish;
  let enter;
  const started = new Promise(resolve => { enter = resolve; });
  const { post } = await start(t, { maxInFlight: 1, fetchImpl: () => new Promise(resolve => {
    finish = resolve;
    enter();
  }) });
  const first = post({ question: 'First question' });
  await started;
  try {
    const next = await post({ question: 'Second question' });
    assert.equal(next.status, 503);
    assert.equal(next.headers.get('retry-after'), '2');
    assert.deepEqual(await next.json(), { error: 'server_busy' });
  } finally {
    finish(answer());
  }
  assert.equal((await first).status, 200);
  assert.equal((await post({ question: '' })).status, 400);
});

test('honors rate-limit cooldown for every new request without retrying Google', async t => {
  let attempts = 0;
  const { post } = await start(t, { fetchImpl: async () => {
    attempts++;
    return Response.json({ error: { details: [
      { '@type': 'type.googleapis.com/google.rpc.RetryInfo', retryDelay: '17s' },
    ] } }, { status: 429 });
  } });
  for (let turn = 0; turn < 2; turn++) {
    const response = await post({ question: 'Hello' });
    assert.equal(response.status, 429);
    assert.equal(response.headers.get('retry-after'), '17');
    assert.deepEqual(await response.json(), { error: 'rate_limited' });
  }
  assert.equal(attempts, 1);
});

test('retries transient 503 once and counts both calls against the minute budget', async t => {
  let attempts = 0;
  const { post } = await start(t, { maxRequestsPerMinute: 2, fetchImpl: async () => {
    attempts++;
    return attempts === 1 ? Response.json({}, { status: 503 }) : answer();
  } });
  assert.equal((await post({ question: 'Hello' })).status, 200);
  assert.equal((await post({ question: 'Hello again' })).status, 429);
  assert.equal(attempts, 2);
});

test('times out an unresponsive upstream and allows the next request', async t => {
  let aborted = false;
  const { post } = await start(t, { exchangeTimeout: 70, maxInFlight: 1,
    fetchImpl: (_, { signal }) => new Promise((_, reject) => {
      signal.addEventListener('abort', () => { aborted = true; reject(signal.reason); }, { once: true });
    }),
  });
  const result = await post({ question: 'Hello' });
  assert.equal(result.status, 504);
  assert.equal(aborted, true);
  assert.equal((await post({ question: '' })).status, 400);
});

test('returns a safe error for blocked responses', async t => {
  const { post } = await start(t, { fetchImpl: async () =>
    Response.json({ candidates: [{ finishReason: 'SAFETY', content: { parts: [{ text: 'Blocked text' }] } }] }),
  });
  const response = await post({ question: 'Hello' });
  assert.equal(response.status, 422);
  assert.deepEqual(await response.json(), { error: 'response_blocked' });
});

test('aborts Gemini when the phone disconnects and frees capacity', { timeout: 3000 }, async t => {
  const started = Promise.withResolvers();
  const ended = Promise.withResolvers();
  const { post } = await start(t, { maxInFlight: 1, fetchImpl: (_, { signal }) => new Promise((_, reject) => {
    started.resolve();
    signal.addEventListener('abort', () => {
      ended.resolve();
      reject(signal.reason);
    }, { once: true });
  }) });
  const controller = new AbortController();
  const result = post({ question: 'A request that I will cancel' }, { signal: controller.signal });
  await started.promise;
  controller.abort();
  await assert.rejects(result, { name: 'AbortError' });
  await ended.promise;
  assert.equal((await post({ question: '' })).status, 400);
});
