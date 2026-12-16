/**
 * Phone screens redrawn from the real app (public/screens/*.png): same paper background, SF Pro,
 * eyebrow labels, "dot" headlines, soft cards, coral muscle tags, dark pill buttons, floating tab bar.
 * Simplified and animated rather than pixel copies, and each one spotlights what the voice is saying.
 */
import React from 'react';
import { Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { Mascot } from './Mascot';
import { at } from './timeline';
import { C, EFFORT, F, LEVEL } from './tokens';
import { AppPhone, Card, DarkButton, DotTitle, Eyebrow, Icon, ICON, Spot, Tag, useSpring } from './ui';

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

const TopBar: React.FC<{ title: string }> = ({ title }) => (
  <div style={{ display: 'flex', alignItems: 'center', height: 46, position: 'relative' }}>
    <div style={{ width: 40, height: 40, borderRadius: '50%', backgroundColor: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 6px rgba(39,54,45,0.06)' }}>
      <Icon d={ICON.back} size={18} />
    </div>
    <div style={{ position: 'absolute', left: 0, right: 0, textAlign: 'center' }}>
      <Eyebrow center size={11}>{title}</Eyebrow>
    </div>
  </div>
);

const Chip: React.FC<{ on: boolean; children: React.ReactNode; tone?: 'accent' | 'danger' }> = ({ on, children, tone = 'accent' }) => {
  const bg = tone === 'danger' ? C.danger : C.accent;
  return (
    <span
      style={{
        padding: '7px 12px',
        borderRadius: 999,
        backgroundColor: on ? bg : '#FFFFFF',
        border: `1.5px solid ${on ? bg : C.line}`,
        color: on ? '#FFF' : C.ink,
        fontFamily: F.text,
        fontWeight: 600,
        fontSize: 12.5,
        display: 'inline-flex',
        alignItems: 'center',
        gap: 4,
      }}
    >
      {on && <Icon d={tone === 'danger' ? ICON.shield : ICON.check} size={12} w={2.6} color="#FFF" />}
      {children}
    </span>
  );
};

/* ── 01 Setup ── */
export const SetupScreen: React.FC = () => {
  const frame = useCurrentFrame();
  const goal = at('setup', 'goal');
  const level = at('setup', 'level');
  const gear = at('setup', 'gear');
  const protect = at('setup', 'protect');
  const knees = at('setup', 'knees');
  const never = at('setup', 'never');
  return (
    <AppPhone>
      <div style={{ padding: '6px 18px', display: 'flex', flexDirection: 'column', gap: 11 }}>
        <TopBar title="Your profile" />
        <Eyebrow>FitLens / About you</Eyebrow>
        <DotTitle text="Train your way" size={32} />
        <Spot on={goal} off={level}>
          <Card>
            <Eyebrow size={10}>Goal</Eyebrow>
            <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
              <Chip on={frame >= goal + 6}>Get stronger</Chip>
              <Chip on={false}>Lose weight</Chip>
              <Chip on={false}>Stay active</Chip>
            </div>
          </Card>
        </Spot>
        <Spot on={level} off={protect}>
          <Card>
            <Eyebrow size={10}>Level & equipment</Eyebrow>
            <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
              <Chip on={frame >= level + 6}>Beginner</Chip>
              <Chip on={false}>Intermediate</Chip>
            </div>
            <div style={{ display: 'flex', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
              <Chip on={frame >= gear + 6}>No equipment</Chip>
              <Chip on={false}>Dumbbells</Chip>
              <Chip on={false}>Gym</Chip>
            </div>
          </Card>
        </Spot>
        <Spot on={protect} color={C.danger}>
          <Card>
            <Eyebrow size={10} color={C.danger}>Areas to avoid</Eyebrow>
            <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
              <Chip on={frame >= knees + 3} tone="danger">Knees</Chip>
              <Chip on={false}>Lower back</Chip>
              <Chip on={false}>Shoulders</Chip>
              <Chip on={false}>Wrists</Chip>
            </div>
          </Card>
        </Spot>
        <div style={{ opacity: interpolate(frame, [never - 4, never + 8], [0, 1], clamp), display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px', borderRadius: 16, backgroundColor: C.accentSoft }}>
          <Icon d={ICON.check} size={16} w={2.4} color={C.accent} />
          <span style={{ fontFamily: F.text, fontWeight: 600, fontSize: 12.5, color: C.accent }}>Saved. Every plan will skip knee strain.</span>
        </div>
        <DarkButton style={{ marginTop: 4 }}>Build my week</DarkButton>
      </div>
    </AppPhone>
  );
};

/* ── 02 Plan: body map + week ── */
type Region = 'shoulders' | 'chest' | 'core' | 'arms' | 'forearms' | 'quads' | 'calves' | 'upperBack' | 'lowerBack' | 'glutes' | 'hams' | 'triceps';

const BodyFigure: React.FC<{ side: 'front' | 'back'; heat: Partial<Record<Region, number>>; p: number }> = ({ side, heat, p }) => {
  const col = (r: Region) => {
    const lvl = Math.round((heat[r] ?? 0) * p);
    return C.heat[Math.max(0, Math.min(4, lvl))];
  };
  const base = '#E4E4DC';
  const front = side === 'front';
  return (
    <svg width="96" height="200" viewBox="0 0 100 210">
      <circle cx="50" cy="14" r="10" fill={base} />
      <rect x="45" y="22" width="10" height="8" rx="3" fill={base} />
      <ellipse cx="31" cy="37" rx="8.5" ry="6.5" fill={col('shoulders')} />
      <ellipse cx="69" cy="37" rx="8.5" ry="6.5" fill={col('shoulders')} />
      {front ? (
        <>
          <rect x="36" y="33" width="13.5" height="17" rx="5" fill={col('chest')} />
          <rect x="50.5" y="33" width="13.5" height="17" rx="5" fill={col('chest')} />
          <rect x="39" y="52" width="22" height="25" rx="6" fill={col('core')} />
        </>
      ) : (
        <>
          <path d="M37 32 L63 32 L60 58 L40 58 Z" fill={col('upperBack')} />
          <rect x="40" y="59" width="20" height="18" rx="5" fill={col('lowerBack')} />
        </>
      )}
      <rect x="19.5" y="43" width="9" height="27" rx="4.5" fill={col(front ? 'arms' : 'triceps')} />
      <rect x="71.5" y="43" width="9" height="27" rx="4.5" fill={col(front ? 'arms' : 'triceps')} />
      <rect x="17" y="72" width="8" height="26" rx="4" fill={col('forearms')} />
      <rect x="75" y="72" width="8" height="26" rx="4" fill={col('forearms')} />
      <rect x="37" y="78" width="26" height="14" rx="6" fill={front ? base : col('glutes')} />
      <rect x="37" y="93" width="12" height="42" rx="6" fill={col(front ? 'quads' : 'hams')} />
      <rect x="51" y="93" width="12" height="42" rx="6" fill={col(front ? 'quads' : 'hams')} />
      <rect x="38" y="138" width="10" height="38" rx="5" fill={col('calves')} />
      <rect x="52" y="138" width="10" height="38" rx="5" fill={col('calves')} />
      <ellipse cx="43" cy="182" rx="6" ry="3.5" fill={base} />
      <ellipse cx="57" cy="182" rx="6" ry="3.5" fill={base} />
    </svg>
  );
};

export const PlanScreen: React.FC = () => {
  const frame = useCurrentFrame();
  const plans = at('plan', 'plans');
  const muscle = at('plan', 'muscle');
  const rest = at('plan', 'rest');
  const map = at('plan', 'map');
  const heatP = interpolate(frame, [muscle - 6, muscle + 24], [0, 1], clamp);
  const days = [
    { d: 'Mon', date: 'Dec 7', t: 'Upper Body', sub: '36 min · 18:00', tags: ['Shoulders', 'Upper back'], level: 'medium' as const },
    { d: 'Tue', date: 'Dec 8', t: 'Rest', rest: true },
    { d: 'Wed', date: 'Dec 9', t: 'Lower Body', sub: '30 min · 18:00', tags: ['Glutes', 'Hamstrings'], level: 'easy' as const },
    { d: 'Thu', date: 'Dec 10', t: 'Rest', rest: true },
  ];
  return (
    <AppPhone tab="Plan">
      <div style={{ padding: '6px 18px', display: 'flex', flexDirection: 'column', gap: 9 }}>
        <TopBar title="Plan" />
        <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 30, color: C.ink, letterSpacing: '-0.02em' }}>‹ This week ›</div>
        <div style={{ fontFamily: F.text, fontSize: 12.5, color: C.muted }}>Dec 7 – 13 · 4 sessions · 150 min planned</div>
        <div style={{ display: 'flex', gap: 4 }}>
          {Array.from({ length: 8 }).map((_, i) => {
            const on = frame >= plans + i * 3;
            return <div key={i} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: on ? '#7E957F' : '#E2E4DA' }} />;
          })}
        </div>
        <Spot on={map} radius={22}>
          <Card style={{ padding: '12px 14px 10px' }}>
            <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 16, color: C.ink }}>This week works</div>
            <div style={{ fontFamily: F.text, fontSize: 11, color: C.muted, marginTop: 2 }}>Darker = more sets planned for that muscle</div>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 26, marginTop: 6 }}>
              <div style={{ textAlign: 'center' }}>
                <BodyFigure side="front" p={heatP} heat={{ shoulders: 3, chest: 3, core: 2, arms: 2, forearms: 1, quads: 4, calves: 2 }} />
                <div style={{ fontFamily: F.text, fontSize: 11, color: C.muted }}>Front</div>
              </div>
              <div style={{ textAlign: 'center' }}>
                <BodyFigure side="back" p={heatP} heat={{ shoulders: 3, upperBack: 3, lowerBack: 1, triceps: 2, forearms: 1, glutes: 4, hams: 3, calves: 2 }} />
                <div style={{ fontFamily: F.text, fontSize: 11, color: C.muted }}>Back</div>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5, marginTop: 4, fontFamily: F.text, fontSize: 10.5, color: C.muted }}>
              Less {C.heat.map(h => <span key={h} style={{ width: 16, height: 6, borderRadius: 3, backgroundColor: h }} />)} More
            </div>
          </Card>
        </Spot>
        {days.map((d, i) => {
          const p = interpolate(frame, [plans + 6 + i * 5, plans + 16 + i * 5], [0, 1], clamp);
          const row = d.rest ? (
            <div style={{ display: 'flex', gap: 16, padding: '7px 6px', borderBottom: `1px solid ${C.line}`, fontFamily: F.text, fontSize: 14 }}>
              <span style={{ fontWeight: 700, color: C.ink, width: 52 }}>{d.d}</span>
              <span style={{ color: C.faint, fontWeight: 600 }}>Rest</span>
            </div>
          ) : (
            <Card style={{ padding: '9px 12px', display: 'flex', gap: 12, borderLeft: `5px solid ${LEVEL[d.level!].bar}` }}>
              <div style={{ width: 46 }}>
                <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 16, color: C.ink }}>{d.d}</div>
                <div style={{ fontFamily: F.text, fontSize: 10.5, color: C.muted }}>{d.date}</div>
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontFamily: F.display, fontWeight: 600, fontSize: 15, color: C.ink }}>{d.t}</div>
                <div style={{ fontFamily: F.text, fontSize: 11, color: C.muted, margin: '1px 0 5px' }}>{d.sub}</div>
                <div style={{ display: 'flex', gap: 5 }}>{d.tags!.map(t => <Tag key={t} tone="heat" size={10.5}>{t}</Tag>)}</div>
              </div>
            </Card>
          );
          return (
            <div key={d.d} style={{ opacity: p, transform: `translateY(${(1 - p) * 12}px)` }}>
              {d.rest ? <Spot on={rest} off={map} radius={10} color={C.sage}>{row}</Spot> : row}
            </div>
          );
        })}
      </div>
    </AppPhone>
  );
};

/* ── 03 Library: safe filter + flagged move ── */
export const LibraryScreen: React.FC = () => {
  const frame = useCurrentFrame();
  const checked = at('library', 'checked');
  const flagged = at('library', 'flagged');
  const before = at('library', 'before');
  const safeOn = frame >= checked + 4;
  const warnP = interpolate(frame, [flagged - 8, flagged + 6], [0, 1], clamp);
  const items = [
    { t: 'Upper body basics', s: '5 exercises · about 20 min', l: 'easy' as const, lbl: 'Easy' },
    { t: 'Glute bridge flow', s: '4 exercises · about 15 min', l: 'easy' as const, lbl: 'Easy', ok: true },
    { t: 'Goblet squat', s: '3 sets · dumbbells', l: 'medium' as const, lbl: 'Medium', warn: true },
  ];
  return (
    <AppPhone tab="Plan">
      <div style={{ padding: '6px 18px', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <TopBar title="Workout library" />
        <Eyebrow>FitLens / Library</Eyebrow>
        <DotTitle text="Find your next move" size={34} />
        <Spot on={checked} off={flagged} radius={999}>
          <div style={{ display: 'flex', gap: 7 }}>
            <span style={{ padding: '8px 14px', borderRadius: 999, backgroundColor: safeOn ? C.accent : '#FFF', border: `1.5px solid ${safeOn ? C.accent : C.line}`, color: safeOn ? '#FFF' : C.ink, fontFamily: F.text, fontWeight: 600, fontSize: 13, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Icon d={ICON.shield} size={14} w={2.2} color={safeOn ? '#FFF' : C.accent} /> Safe for me
            </span>
            <span style={{ padding: '8px 14px', borderRadius: 999, backgroundColor: '#FFF', border: `1.5px solid ${C.line}`, fontFamily: F.text, fontWeight: 600, fontSize: 13, color: C.ink }}>Level</span>
            <span style={{ padding: '8px 14px', borderRadius: 999, backgroundColor: '#FFF', border: `1.5px solid ${C.line}`, fontFamily: F.text, fontWeight: 600, fontSize: 13, color: C.ink }}>Gear</span>
          </div>
        </Spot>
        <Eyebrow size={11}>Your workouts</Eyebrow>
        {items.map(it => {
          const card = (
            <Card tone="card" style={{ padding: '12px 14px', borderLeft: `6px solid ${LEVEL[it.l].bar}` }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 17, color: C.ink }}>{it.t}</div>
                {it.ok && safeOn && <Tag tone="sage" size={10.5}>Knee-friendly</Tag>}
              </div>
              <div style={{ fontFamily: F.text, fontSize: 12, color: C.muted, margin: '3px 0 7px' }}>{it.s}</div>
              <span style={{ padding: '3px 10px', borderRadius: 999, backgroundColor: LEVEL[it.l].bg, color: LEVEL[it.l].fg, fontFamily: F.text, fontWeight: 700, fontSize: 11 }}>{it.lbl}</span>
              {it.warn && (
                <div style={{ marginTop: 8 * warnP, maxHeight: 40 * warnP, overflow: 'hidden', opacity: warnP, display: 'flex', gap: 6, alignItems: 'flex-start', fontFamily: F.text, fontWeight: 600, fontSize: 12, color: C.danger }}>
                  <Icon d={ICON.warn} size={14} w={2.2} color={C.danger} />
                  Puts strain on your knees (areas to avoid)
                </div>
              )}
            </Card>
          );
          return it.warn ? (
            <Spot key={it.t} on={flagged} color={C.danger}>
              <div style={{ opacity: frame >= before ? 0.55 : 1 }}>{card}</div>
            </Spot>
          ) : (
            <div key={it.t}>{card}</div>
          );
        })}
      </div>
    </AppPhone>
  );
};

/* ── 04 Active workout: sets, last time, I feel pain ── */
export const WorkoutScreen: React.FC = () => {
  const frame = useCurrentFrame();
  const guided = at('workout', 'guided');
  const remembers = at('workout', 'remembers');
  const hurts = at('workout', 'hurts');
  const tap = at('workout', 'tap');
  const reused = frame >= remembers + 8;
  const sheetP = useSpring(tap + 4, 18, 120);
  const secs = 84 + Math.floor(Math.max(0, frame) / 30);
  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  return (
    <AppPhone>
      <div style={{ padding: '6px 16px', display: 'flex', flexDirection: 'column', gap: 10, height: '100%' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Icon d={ICON.close} size={20} color={C.muted} />
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 17, color: C.ink }}>Upper body basics</div>
            <div style={{ fontFamily: F.text, fontSize: 11.5, color: C.muted }}>1 of 5 · {reused ? 1 : 0} sets done</div>
          </div>
          <span style={{ padding: '7px 12px', borderRadius: 999, backgroundColor: C.accentSoft, fontFamily: F.display, fontWeight: 700, fontSize: 12.5, color: C.ink }}>❚❚ Pause</span>
        </div>
        <div style={{ display: 'flex', gap: 4 }}>
          {[1, 0, 0, 0, 0].map((v, i) => <div key={i} style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: v ? C.accent : '#DFE3D8' }} />)}
        </div>
        <div style={{ fontFamily: F.text, fontSize: 11, color: C.muted, lineHeight: 1.35 }}>
          General fitness information, not medical advice. Stop if something hurts and check with a professional.
        </div>
        <Spot on={guided} off={remembers}>
          <Card style={{ padding: '14px 16px' }}>
            <Eyebrow size={10}>Exercise 1 of 5</Eyebrow>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginTop: 4 }}>
              <DotTitle text="Wall push-up" size={28} dot={C.blush} />
              <span style={{ padding: '6px 12px', borderRadius: 999, border: `1.5px solid ${C.line}`, backgroundColor: '#FFF', fontFamily: F.display, fontWeight: 600, fontSize: 12, color: C.accent }}>How to</span>
            </div>
            <div style={{ fontFamily: F.text, fontSize: 12, color: C.muted, margin: '6px 0 8px' }}>No equipment · 3 sets of 10</div>
            <div style={{ display: 'flex', gap: 5 }}>
              <Tag tone="heat" size={10.5}>Chest</Tag>
              <Tag tone="heat" size={10.5}>Shoulders</Tag>
              <Tag size={10.5}>Triceps</Tag>
            </div>
          </Card>
        </Spot>
        <Spot on={remembers} off={hurts}>
          <Card style={{ padding: '12px 14px' }}>
            <div style={{ display: 'flex', fontFamily: F.text, fontWeight: 700, fontSize: 10, letterSpacing: 1.5, color: C.muted }}>
              <span style={{ width: 40 }}>SET</span>
              <span style={{ flex: 1 }}>LAST TIME</span>
              <span style={{ width: 96 }}>REPS</span>
            </div>
            {[1, 2].map(n => {
              const done = n === 1 && reused;
              const activeRow = (n === 1 && !reused) || (n === 2 && reused);
              return (
                <div key={n} style={{ display: 'flex', alignItems: 'center', marginTop: 7, padding: '7px 8px', borderRadius: 14, backgroundColor: activeRow ? '#FBF3DC' : 'transparent', border: `1.5px solid ${activeRow ? '#E3CD80' : 'transparent'}` }}>
                  <span style={{ width: 32, fontFamily: F.display, fontWeight: 700, fontSize: 16, color: C.ink }}>{n}</span>
                  <span style={{ flex: 1, fontFamily: F.text, fontSize: 13, color: C.muted }}>10 reps</span>
                  <span style={{ width: 62, padding: '5px 0', textAlign: 'center', borderRadius: 10, backgroundColor: '#FFF', border: `1.5px solid ${C.line}`, fontFamily: F.display, fontWeight: 700, fontSize: 15, color: done ? C.ink : C.faint }}>{done ? '10' : '–'}</span>
                  <div style={{ width: 26, height: 26, marginLeft: 8, borderRadius: '50%', backgroundColor: done ? C.accent : '#FFF', border: `1.5px solid ${done ? C.accent : C.line}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Icon d={ICON.check} size={14} w={2.6} color={done ? '#FFF' : C.faint} />
                  </div>
                </div>
              );
            })}
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 9, fontFamily: F.display, fontWeight: 600, fontSize: 13 }}>
              <span style={{ color: C.ink }}>Add set +</span>
              <span style={{ color: reused ? C.faint : C.accent }}>{reused ? 'Reused last time ✓' : 'Use last time'}</span>
            </div>
          </Card>
        </Spot>
        <div style={{ flex: 1 }} />
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontFamily: F.text, fontSize: 11.5, color: C.muted }}>Total</div>
            <div style={{ fontFamily: F.round, fontWeight: 800, fontSize: 30, color: C.ink }}>{fmt(secs)}</div>
          </div>
          <Spot on={hurts} color={C.danger} radius={999}>
            <span style={{ display: 'block', padding: '10px 18px', borderRadius: 999, border: `1.5px solid ${C.blush}`, backgroundColor: frame >= tap ? C.danger : '#FFF', color: frame >= tap ? '#FFF' : C.danger, fontFamily: F.display, fontWeight: 700, fontSize: 15 }}>
              I feel pain
            </span>
          </Spot>
        </div>
        <DarkButton style={{ marginBottom: 22, display: 'flex', justifyContent: 'space-between', padding: '14px 22px' }}>
          <span>Done exercise</span>
          <span>→</span>
        </DarkButton>
      </div>
      {frame >= tap && (
        <div style={{ position: 'absolute', inset: 0, backgroundColor: `rgba(39,54,45,${0.35 * sheetP})`, display: 'flex', alignItems: 'flex-end', zIndex: 40 }}>
          <div style={{ width: '100%', padding: '18px 20px 30px', borderRadius: '28px 28px 0 0', backgroundColor: C.bg, transform: `translateY(${(1 - sheetP) * 320}px)`, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
            <div style={{ width: 44, height: 5, borderRadius: 3, backgroundColor: '#CCD5C6' }} />
            <Mascot mood="concerned" size={120} />
            <DotTitle text="Let's stop here" size={26} dot={C.blush} />
            <div style={{ fontFamily: F.text, fontSize: 13, color: C.muted, textAlign: 'center', lineHeight: 1.4 }}>
              Your sets so far are saved. Rest, and check with a professional if the pain stays.
            </div>
            <DarkButton style={{ width: '100%', marginTop: 6 }}>End workout safely</DarkButton>
          </div>
        </div>
      )}
    </AppPhone>
  );
};

/* ── 05 Camera rep counter ── */
export const CameraScreen: React.FC = () => {
  const frame = useCurrentFrame();
  const camera = at('camera', 'camera');
  const counts = at('camera', 'counts');
  const phone = at('camera', 'phone');
  const video = at('camera', 'video');
  const cycle = 40;
  const t = Math.max(0, frame - camera + 10);
  const depth = Math.sin(((t % cycle) / cycle) * Math.PI) ** 1.4;
  const reps = Math.min(10, 3 + Math.floor(t / cycle));
  const repPop = interpolate(t % cycle, [0, 6, 14], [1.18, 1.05, 1], clamp);
  // Side-view squat skeleton
  const hip = { x: 150 - depth * 34, y: 250 + depth * 62 };
  const knee = { x: 176 + depth * 10, y: 322 + depth * 6 };
  const ankle = { x: 164, y: 404 };
  const shoulder = { x: hip.x + 10 + depth * 30, y: hip.y - 104 + depth * 22 };
  const head = { x: shoulder.x + 4 + depth * 6, y: shoulder.y - 36 };
  const hand = { x: shoulder.x + 64, y: shoulder.y + 20 + depth * 4 };
  const elbow = { x: shoulder.x + 34, y: shoulder.y + 24 };
  const joints = [shoulder, elbow, hand, hip, knee, ankle];
  const good = depth > 0.75;
  return (
    <AppPhone dark>
      <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at 50% 38%, #3A4740 0%, #1B231F 70%)' }}>
        {/* soft "room" so it reads as a camera feed */}
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 260, background: 'linear-gradient(180deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.06) 100%)' }} />
        <div style={{ position: 'absolute', left: 30, top: 120, width: 70, height: 160, borderRadius: 8, border: '2px solid rgba(255,255,255,0.06)' }} />
      </div>
      <div style={{ position: 'relative', padding: '8px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 20, color: '#F5F6F1' }}>Chair squat</div>
          <span style={{ display: 'inline-block', marginTop: 4, padding: '3px 9px', borderRadius: 999, backgroundColor: 'rgba(229,237,223,0.18)', color: '#CFE3C4', fontFamily: F.text, fontWeight: 700, fontSize: 10, letterSpacing: 1 }}>SIDE VIEW</span>
        </div>
        <span style={{ padding: '6px 12px', borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.14)', color: '#FFF', fontFamily: F.text, fontWeight: 600, fontSize: 12 }}>Close ×</span>
      </div>
      <Spot on={camera} off={counts} color="#CFE3C4" radius={30} style={{ position: 'absolute', left: 30, right: 30, top: 70, height: 420 }}>
        <svg width="100%" height="100%" viewBox="0 0 320 440">
          <g stroke={good ? '#B8E39A' : '#E9F2E4'} strokeWidth="6" strokeLinecap="round" fill="none" opacity={frame >= camera - 6 ? 1 : 0.25}>
            <line x1={shoulder.x} y1={shoulder.y} x2={hip.x} y2={hip.y} />
            <line x1={hip.x} y1={hip.y} x2={knee.x} y2={knee.y} />
            <line x1={knee.x} y1={knee.y} x2={ankle.x} y2={ankle.y} />
            <line x1={shoulder.x} y1={shoulder.y} x2={elbow.x} y2={elbow.y} />
            <line x1={elbow.x} y1={elbow.y} x2={hand.x} y2={hand.y} />
            <line x1={ankle.x - 6} y1={ankle.y} x2={ankle.x + 26} y2={ankle.y} />
          </g>
          <circle cx={head.x} cy={head.y} r="20" fill="rgba(233,242,228,0.16)" stroke="#E9F2E4" strokeWidth="4" />
          {joints.map((j, i) => (
            <circle key={i} cx={j.x} cy={j.y} r="7" fill="#FFF" stroke={C.accent} strokeWidth="3" />
          ))}
          <path d={`M ${knee.x + 22} ${knee.y - 30} A 34 34 0 0 1 ${knee.x + 22} ${knee.y + 30}`} stroke={good ? '#B8E39A' : 'rgba(255,255,255,0.3)'} strokeWidth="3" fill="none" strokeDasharray="5 6" />
        </svg>
      </Spot>
      <div style={{ position: 'absolute', left: 14, right: 14, bottom: 22, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <Spot on={counts} off={phone}>
          <div style={{ padding: '14px 18px', borderRadius: 24, backgroundColor: C.bg, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <Eyebrow size={10}>Live rep counter</Eyebrow>
              <div style={{ fontFamily: F.round, fontWeight: 800, fontSize: 52, color: C.ink, lineHeight: 1, transform: `scale(${frame >= counts - 20 ? repPop : 1})`, transformOrigin: 'left center' }}>
                {reps}
                <span style={{ fontSize: 22, color: C.faint }}> / 10</span>
              </div>
            </div>
            <span style={{ padding: '12px 16px', borderRadius: 999, backgroundColor: C.dark, color: '#FFF', fontFamily: F.display, fontWeight: 600, fontSize: 14 }}>Save reps</span>
          </div>
        </Spot>
        <Spot on={phone} color="#CFE3C4" radius={16}>
          <div style={{ padding: '10px 14px', borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.12)', display: 'flex', alignItems: 'center', gap: 8, color: '#EEF3EA', fontFamily: F.text, fontWeight: 600, fontSize: 12.5 }}>
            <Icon d={ICON.lock} size={15} w={2.2} color={frame >= video ? '#B8E39A' : '#EEF3EA'} />
            On-device only. Video stays in RAM, never saved.
          </div>
        </Spot>
      </div>
    </AppPhone>
  );
};

/* ── 06 Outdoor GPS + steps ── */
export const OutdoorScreen: React.FC = () => {
  const frame = useCurrentFrame();
  const walk = at('outdoor', 'walk');
  const steps = at('outdoor', 'steps');
  const prog = interpolate(frame, [walk - 10, steps + 10], [0, 1], clamp);
  const count = Math.round(interpolate(frame, [steps - 6, steps + 50], [2140, 6427], clamp));
  const km = (prog * 2.41).toFixed(2);
  const route = 'M40 150 C60 96 98 70 140 84 C182 98 186 140 232 132 C276 124 290 76 262 44';
  const mode = frame < at('outdoor', 'run') ? 0 : frame < at('outdoor', 'hike') ? 1 : 2;
  return (
    <AppPhone tab="Home">
      <div style={{ padding: '8px 18px', display: 'flex', flexDirection: 'column', gap: 11 }}>
        <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 32, color: '#1C2540', letterSpacing: '-0.02em' }}>Workout</div>
        <Spot on={walk} off={steps}>
          <div style={{ borderRadius: 26, backgroundColor: '#E9EDF6', padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', gap: 6 }}>
              {['Walk', 'Run', 'Hike'].map((m, i) => (
                <span key={m} style={{ flex: 1, textAlign: 'center', padding: '7px 0', borderRadius: 14, backgroundColor: i === mode ? '#B2EC56' : '#DCE2F0', color: '#1C2540', fontFamily: F.display, fontWeight: 600, fontSize: 13 }}>
                  {m}
                </span>
              ))}
            </div>
            <div style={{ height: 180, borderRadius: 18, backgroundColor: '#E4ECDD', position: 'relative', overflow: 'hidden' }}>
              <svg width="100%" height="100%" viewBox="0 0 300 180" preserveAspectRatio="none">
                <path d="M0 120 Q80 92 150 118 T300 104 V180 H0 Z" fill="#D2E4E8" />
                <path d="M0 40 H300 M0 90 H300 M70 0 V180 M190 0 V180" stroke="#F4F6EE" strokeWidth="7" />
                <path d={route} stroke="#2E7D4F" strokeWidth="6" fill="none" strokeLinecap="round" strokeDasharray={420} strokeDashoffset={420 * (1 - prog)} />
                <circle cx="40" cy="150" r="7" fill="#2E7D4F" stroke="#FFF" strokeWidth="3" />
              </svg>
              <div style={{ position: 'absolute', top: 8, left: 8, padding: '4px 9px', borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.92)', display: 'flex', alignItems: 'center', gap: 4, fontFamily: F.text, fontWeight: 700, fontSize: 10.5, color: '#1C2540' }}>
                <Icon d={ICON.pin} size={12} w={2.2} color="#2E7D4F" /> GPS
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0 4px', fontFamily: F.round, fontWeight: 800, color: '#1C2540' }}>
              <div><div style={{ fontSize: 24 }}>{km}</div><div style={{ fontFamily: F.text, fontWeight: 500, fontSize: 11, color: '#5B6478' }}>km</div></div>
              <div><div style={{ fontSize: 24 }}>{`${14 + Math.floor(prog * 4)}:${String(Math.floor(prog * 59)).padStart(2, '0')}`}</div><div style={{ fontFamily: F.text, fontWeight: 500, fontSize: 11, color: '#5B6478' }}>time</div></div>
              <div><div style={{ fontSize: 24 }}>6:02</div><div style={{ fontFamily: F.text, fontWeight: 500, fontSize: 11, color: '#5B6478' }}>/km</div></div>
            </div>
          </div>
        </Spot>
        <Spot on={steps}>
          <div style={{ borderRadius: 26, backgroundColor: '#E3EBDA', padding: '12px 14px', display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{ width: 112, height: 112, borderRadius: '50%', backgroundColor: '#EDCF6A', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <div style={{ fontFamily: F.round, fontWeight: 800, fontSize: 25, color: '#5A4520' }}>{count.toLocaleString('en-US')}</div>
              <div style={{ fontFamily: F.text, fontSize: 10, color: '#6E6340' }}>steps today</div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              <Eyebrow size={9.5}>Health Connect</Eyebrow>
              <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 16, color: C.ink }}>This week's rhythm</div>
              <div style={{ display: 'flex', gap: 5 }}>
                {[0, 0, 1, 1, 1, 1, 0].map((on, i) => (
                  <div key={i} style={{ width: 14, height: 14, borderRadius: '50%', backgroundColor: on && frame >= steps + i * 3 ? '#EDCF6A' : '#D5DDCD' }} />
                ))}
              </div>
              <div style={{ fontFamily: F.text, fontSize: 11, color: C.muted }}>43% above your average</div>
            </div>
          </div>
        </Spot>
      </div>
    </AppPhone>
  );
};

/* ── 07 Reminder → check-in → next week adapts ── */
export const CheckInScreen: React.FC = () => {
  const frame = useCurrentFrame();
  const reminders = at('checkin', 'reminders');
  const check = at('checkin', 'check');
  const sore = at('checkin', 'sore');
  const adjusts = at('checkin', 'adjusts');
  const notifP = useSpring(reminders - 4, 14, 150);
  const sheetP = useSpring(check - 8, 18, 120);
  const nextP = useSpring(adjusts - 4, 16, 130);
  const effort = Math.round(interpolate(frame, [check + 10, check + 40], [3, 8], clamp));
  const week = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  return (
    <AppPhone tab="Home">
      {/* Home underneath */}
      <div style={{ padding: '8px 18px', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontFamily: F.display, fontWeight: 600, fontSize: 18, color: C.ink }}>FitLens</span>
          <div style={{ width: 36, height: 36, borderRadius: '50%', backgroundColor: '#F1DCD0' }} />
        </div>
        <div style={{ display: 'flex', justifyContent: 'center', margin: '18px 0 6px' }}>
          <Mascot mood="happy" size={150} />
        </div>
        <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 24, color: C.ink }}>This week ›</div>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          {week.map((d, i) => (
            <div key={d} style={{ textAlign: 'center', fontFamily: F.text, fontSize: 12, color: C.muted, padding: '6px 5px', borderRadius: 16, backgroundColor: i === 3 ? C.accentSoft : 'transparent' }}>
              {d}
              <div style={{ fontFamily: F.display, fontWeight: 600, fontSize: 17, color: C.ink, marginTop: 3 }}>{10 + i}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Reminder notification */}
      <div style={{ position: 'absolute', left: 10, right: 10, top: 6, transform: `translateY(${(1 - notifP) * -140 - (frame > check - 8 ? (frame - check + 8) * 12 : 0)}px)`, zIndex: 30 }}>
        <Spot on={reminders} off={check - 8} radius={22}>
          <div style={{ padding: '12px 14px', borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.97)', boxShadow: '0 10px 30px rgba(39,54,45,0.2)', display: 'flex', gap: 10, alignItems: 'center' }}>
            <Img src={staticFile('fitlens-icon.png')} style={{ width: 38, height: 38, borderRadius: 10 }} />
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: F.text, fontSize: 11.5, color: C.muted }}>
                <span style={{ fontWeight: 700, color: C.ink }}>FitLens</span>
                <span>now</span>
              </div>
              <div style={{ fontFamily: F.text, fontSize: 13, color: C.ink, lineHeight: 1.3 }}>Time to check in with your body. Upper body starts in 15 mins.</div>
            </div>
          </div>
        </Spot>
      </div>

      {/* Check-in sheet */}
      {frame >= check - 10 && (
        <div style={{ position: 'absolute', inset: 0, backgroundColor: `rgba(39,54,45,${0.3 * sheetP})`, zIndex: 25 }}>
          <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 560, padding: '14px 18px', borderRadius: '28px 28px 0 0', backgroundColor: C.bg, transform: `translateY(${(1 - sheetP) * 580}px)`, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: '#CCD5C6' }} />
            <Eyebrow>Check-in · Upper body</Eyebrow>
            <DotTitle text="How did that feel" size={26} />
            <Spot on={check + 6} off={sore}>
              <Card style={{ padding: '12px 12px 10px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: F.text, fontSize: 12, color: C.muted }}>
                  <span>Effort</span>
                  <span style={{ fontFamily: F.display, fontWeight: 700, color: C.ink }}>{effort} / 10 · {effort >= 8 ? 'Hard' : effort >= 5 ? 'Moderate' : 'Easy'}</span>
                </div>
                <div style={{ display: 'flex', gap: 4, marginTop: 9 }}>
                  {EFFORT.map((c, i) => (
                    <div key={c} style={{ flex: 1, height: i + 1 === effort ? 26 : 16, alignSelf: 'center', borderRadius: 8, backgroundColor: c, opacity: i < effort ? 1 : 0.35, transition: 'none' }} />
                  ))}
                </div>
              </Card>
            </Spot>
            <Spot on={sore} off={adjusts} color={C.danger}>
              <Card style={{ padding: '12px' }}>
                <div style={{ fontFamily: F.text, fontSize: 12, color: C.muted, marginBottom: 8 }}>Anything sore?</div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <Chip on={frame >= sore + 4} tone="danger">Knees</Chip>
                  <Chip on={false}>Back</Chip>
                  <Chip on={false}>Shoulders</Chip>
                  <Chip on={false}>None</Chip>
                </div>
              </Card>
            </Spot>
            {frame >= adjusts - 6 && (
              <Spot on={adjusts}>
                <div style={{ padding: '12px 14px', borderRadius: 22, backgroundColor: C.accentSoft, display: 'flex', gap: 10, alignItems: 'center', opacity: nextP, transform: `translateY(${(1 - nextP) * 20}px)` }}>
                  <div style={{ width: 62, flexShrink: 0 }}>
                    <Mascot mood="reassuring" size={62} glow={false} />
                  </div>
                  <div>
                    <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 14.5, color: C.ink }}>Next week, adjusted</div>
                    <div style={{ fontFamily: F.text, fontSize: 12, color: C.muted, lineHeight: 1.35, marginTop: 2 }}>
                      You reported pain in your knees, so next week is lighter and rests them.
                    </div>
                  </div>
                </div>
              </Spot>
            )}
          </div>
        </div>
      )}
    </AppPhone>
  );
};

/* ── 08 Growing avatar → Activity Recap ── */
const LEVEL_NAMES = ['Starter', 'Steady', 'Sturdy', 'Strong', 'Mighty', 'Peak'];
export const GrowScreen: React.FC = () => {
  const frame = useCurrentFrame();
  const avatar = at('grow', 'avatar');
  const level = at('grow', 'level');
  const recap = at('grow', 'Recap');
  const lv = Math.max(1, Math.min(6, 1 + Math.floor(interpolate(frame, [avatar - 4, recap - 20], [0, 5.99], clamp))));
  const within = interpolate(frame, [avatar - 4, recap - 20], [0, 5.99], clamp) % 1;
  const badgeP = interpolate((frame - avatar) % 22, [0, 5, 12], [1.25, 1.08, 1], clamp);
  const showRecap = frame >= recap - 6;
  const recapP = useSpring(recap - 6, 16, 120);
  const moodT = (lv - 1) / 5;
  return (
    <AppPhone tab={showRecap ? 'Insights' : 'Home'}>
      {!showRecap ? (
        <div style={{ padding: '8px 18px', display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontFamily: F.display, fontWeight: 600, fontSize: 18, color: C.ink }}>FitLens</span>
            <div style={{ width: 36, height: 36, borderRadius: '50%', backgroundColor: '#F1DCD0' }} />
          </div>
          <Spot on={avatar} off={recap - 6} radius={40} color={C.goldDeep}>
            <div style={{ height: 250, display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative' }}>
              <Mascot mood="calm" to="energized" t={moodT} size={190} />
              <span style={{ position: 'absolute', right: 70, bottom: 36, padding: '5px 13px', borderRadius: 999, backgroundColor: '#F4E3C2', border: '1.5px solid #E0C48C', fontFamily: F.display, fontWeight: 700, fontSize: 16, color: '#7A5520', transform: `scale(${frame >= avatar ? badgeP : 1})` }}>
                Lv {lv}
              </span>
            </div>
          </Spot>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <span style={{ fontFamily: F.display, fontWeight: 700, fontSize: 18, color: C.ink }}>Strength · Level {lv} {LEVEL_NAMES[lv - 1]}</span>
          </div>
          <div style={{ height: 9, borderRadius: 5, backgroundColor: '#E6E2D6', overflow: 'hidden' }}>
            <div style={{ width: `${lv === 6 ? 100 : within * 100}%`, height: '100%', borderRadius: 5, backgroundColor: C.amberBar }} />
          </div>
          <Spot on={level} off={recap - 6} radius={18}>
            <div style={{ display: 'flex', gap: 5, padding: 6 }}>
              {LEVEL_NAMES.map((n, i) => (
                <div key={n} style={{ flex: 1, textAlign: 'center' }}>
                  <div style={{ height: 6, borderRadius: 3, backgroundColor: i < lv ? C.amberBar : '#E6E2D6' }} />
                  <div style={{ fontFamily: F.text, fontSize: 9.5, color: i < lv ? C.ink : C.faint, marginTop: 4, fontWeight: i === lv - 1 ? 700 : 500 }}>{n}</div>
                </div>
              ))}
            </div>
          </Spot>
          <Card style={{ padding: '12px 14px' }}>
            <div style={{ fontFamily: F.text, fontSize: 12, color: C.muted }}>Stronger, not bigger</div>
            <div style={{ fontFamily: F.display, fontWeight: 600, fontSize: 14.5, color: C.ink, marginTop: 2 }}>Every finished session and kept week adds points. Levels never drop after a break.</div>
          </Card>
        </div>
      ) : (
        <div style={{ padding: '8px 18px', display: 'flex', flexDirection: 'column', gap: 12, backgroundColor: '#EEF1EA', height: '100%' }}>
          <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 34, color: C.ink, letterSpacing: '-0.02em' }}>Insights</div>
          <div style={{ fontFamily: F.display, fontWeight: 600, fontSize: 17, color: C.ink }}>My Activity Recaps</div>
          <Spot on={recap} radius={26} color="#A497C8">
            <div style={{ height: 250, borderRadius: 26, background: 'linear-gradient(160deg, #1D1B3A 0%, #3B2D57 60%, #2A3A33 100%)', padding: 18, position: 'relative', overflow: 'hidden', transform: `scale(${0.9 + 0.1 * recapP})`, opacity: recapP }}>
              <div style={{ fontFamily: F.text, fontWeight: 700, fontSize: 11, letterSpacing: 2.5, color: '#E4DDF5' }}>YOUR 2026</div>
              <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 24, color: '#FFF', marginTop: 2 }}>Activity Recap</div>
              <div style={{ fontFamily: F.round, fontWeight: 800, fontSize: 104, lineHeight: 1, marginTop: 4, background: 'linear-gradient(90deg, #F4E2A0 0%, #EBB7C6 55%, #C9A9EE 100%)', WebkitBackgroundClip: 'text', color: 'transparent' }}>26</div>
              <svg width="100%" height="70" viewBox="0 0 300 70" preserveAspectRatio="none" style={{ position: 'absolute', left: 0, bottom: 0 }}>
                <path d="M0 40 Q80 18 160 36 T300 26 V70 H0 Z" fill="#4A4470" />
                <path d="M0 54 Q90 40 170 52 T300 48 V70 H0 Z" fill="#203029" />
              </svg>
              {[[220, 40], [250, 90], [190, 70], [270, 30]].map(([x, y], i) => (
                <div key={i} style={{ position: 'absolute', left: x, top: y, width: 5, height: 5, borderRadius: '50%', backgroundColor: '#F4E2A0', opacity: 0.5 + 0.5 * Math.sin(frame * 0.2 + i) }} />
              ))}
            </div>
          </Spot>
          <div style={{ display: 'flex', gap: 8 }}>
            {[['118', 'workouts'], ['1.8M', 'steps'], ['14 wk', 'best streak']].map(([v, l]) => (
              <Card key={l} style={{ flex: 1, padding: '10px 8px', textAlign: 'center' }}>
                <div style={{ fontFamily: F.round, fontWeight: 800, fontSize: 20, color: C.ink }}>{v}</div>
                <div style={{ fontFamily: F.text, fontSize: 10.5, color: C.muted }}>{l}</div>
              </Card>
            ))}
          </div>
        </div>
      )}
    </AppPhone>
  );
};
