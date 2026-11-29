import { NUDGE_BANK, formatPhrase, pickPhrase, type NudgeTier } from './nudge-bank';
import { DEFAULT_SMART_NUDGE_PREFS, clampQuietHours, planSmartNudges } from './smart-nudges';
import type { Reminder } from './reminder-model';

const defOn: Reminder = { id: 'rm-default', sessionId: null, enabled: true, minutesBefore: 15 };

test('nudge bank has all 240 curated phrases and no medical claims', () => {
  const tiers: NudgeTier[] = ['upcoming', 'overdue', 'missed', 'inactive3', 'inactive7', 'pain'];
  const all = tiers.flatMap((t) => [...NUDGE_BANK[t].S, ...NUDGE_BANK[t].A, ...NUDGE_BANK[t].B]);
  expect(all).toHaveLength(240);
  for (const phrase of all) {
    expect(phrase).not.toMatch(/\b(guaranteed?|diagnos(e|is)|cures?|heals?|prescription|rehab|therapy)\b/i);
    expect(phrase.toLowerCase()).not.toContain('not medical advice');
  }
});

test('formatPhrase handles mins=0 cleanly without saying "0 mins"', () => {
  const allUpcoming = [...NUDGE_BANK.upcoming.S, ...NUDGE_BANK.upcoming.A, ...NUDGE_BANK.upcoming.B];
  for (const template of allUpcoming) {
    const rendered = formatPhrase(template, { workout: 'Upper Body', mins: 0 });
    expect(rendered).not.toMatch(/\{workout\}|\{mins\}/);
    expect(rendered).not.toMatch(/\b0\s*mins\b/i);
  }
  expect(pickPhrase('upcoming', '2026-11-29:upcoming:ss-1', 'warm')).not.toBe('');
});

test('clampQuietHours shifts late night and early morning to 08:30', () => {
  const late = clampQuietHours(new Date(2026, 10, 29, 22, 15));
  expect(late.getDate()).toBe(30);
  expect(late.getHours()).toBe(8);
  expect(late.getMinutes()).toBe(30);

  const early = clampQuietHours(new Date(2026, 10, 29, 6, 45));
  expect(early.getDate()).toBe(29);
  expect(early.getHours()).toBe(8);
  expect(early.getMinutes()).toBe(30);

  const daytime = new Date(2026, 10, 29, 14, 0);
  expect(clampQuietHours(daytime).getTime()).toBe(daytime.getTime());
});

test('planSmartNudges schedules overdue (+45m), missed (>=2), and day 3/7 inactivity with max 1 per day', () => {
  const now = new Date(2026, 10, 26, 12, 0); // Thu 2026-11-26
  const sessions = [
    { id: 'ss-m1', date: '2026-11-23', time: '18:00', status: 'planned', title: 'Upper Body' }, // missed Mon
    { id: 'ss-m2', date: '2026-11-24', time: '18:00', status: 'planned', title: 'Lower Body' }, // missed Tue
    { id: 'ss-today', date: '2026-11-26', time: '18:00', status: 'planned', title: 'Core' },   // today 18:00 -> overdue 18:45
  ];
  const plan = planSmartNudges(
    {
      sessions,
      reminders: [defOn],
      paused: false,
      lastStoppedByPain: false,
      lastActivityDate: '2026-11-25',
      prefs: DEFAULT_SMART_NUDGE_PREFS,
    },
    now,
  );

  // Max 1 nudge per calendar day
  const days = plan.map((n) => `${n.at.getFullYear()}-${n.at.getMonth() + 1}-${n.at.getDate()}`);
  expect(new Set(days).size).toBe(days.length);

  expect(plan.some((n) => n.sessionId === 'nudge:overdue:ss-today')).toBe(true);
  expect(plan.some((n) => n.sessionId.startsWith('nudge:missed:'))).toBe(true);
  expect(plan.some((n) => n.sessionId.startsWith('nudge:inactive3:'))).toBe(true);
  expect(plan.some((n) => n.sessionId.startsWith('nudge:inactive7:'))).toBe(true);
});

test('planSmartNudges respects paused rhythm and post-pain override', () => {
  const now = new Date(2026, 10, 26, 12, 0);
  const pausedPlan = planSmartNudges(
    {
      sessions: [],
      reminders: [defOn],
      paused: true,
      lastStoppedByPain: false,
      lastActivityDate: '2026-11-20',
      prefs: DEFAULT_SMART_NUDGE_PREFS,
    },
    now,
  );
  expect(pausedPlan).toEqual([]);

  const painPlan = planSmartNudges(
    {
      sessions: [{ id: 'ss-1', date: '2026-11-26', time: '18:00', status: 'planned', title: 'Legs' }],
      reminders: [defOn],
      paused: false,
      lastStoppedByPain: true,
      lastActivityDate: '2026-11-26',
      prefs: DEFAULT_SMART_NUDGE_PREFS,
    },
    now,
  );
  expect(painPlan).toHaveLength(1);
  expect(painPlan[0].sessionId).toContain('nudge:pain:');
});
