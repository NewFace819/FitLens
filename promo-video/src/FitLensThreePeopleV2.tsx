/**
 * "Three People" ad, V2. Same story, voice and timings as V1 (FitLensThreePeople.tsx, kept as is), plus:
 * - a 5-second cold-open hook (music only) that shows what the app does before the story starts;
 * - a bigger phone that zooms into whatever the narrator is talking about, so the UI is readable;
 * - a dark hero layout for the camera rep counter, to break the phone-left / text-right rhythm;
 * - a clearer end card and lighter subtitles.
 *
 * Voice + word timings come from generate_vo_three.py (src/vo-three.json); scene lengths,
 * on-screen highlights and the burned-in subtitles are all derived from those timings.
 */
import React from 'react';
import { AbsoluteFill, Audio, Img, interpolate, Sequence, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { linearTiming, TransitionSeries } from '@remotion/transitions';
import { fade } from '@remotion/transitions/fade';
import { slide } from '@remotion/transitions/slide';
import { PersonBadge } from './three/Feature';
import { FeatureSceneV2 as FeatureScene, HeroCameraScene } from './three/FeatureV2';
import { Mascot } from './three/Mascot';
import { CameraScreen, CheckInScreen, GrowScreen, LibraryScreen, OutdoorScreen, PlanScreen, SetupScreen, WorkoutScreen } from './three/screens';
import { at, ORDER, SCENE_START, sceneFrames, speechAmount, T, TOTAL_FRAMES, VO_OFFSET, voFile, type ClipId } from './three/timeline';
import { C, F, PEOPLE, type PersonKey } from './three/tokens';
import { Backdrop, Captions, Icon, ICON, useSpring } from './three/ui';

/** Cold-open length (frames). The story timeline is shifted by this much. */
const HOOK = 150;
export const THREE_PEOPLE_V2_FRAMES = HOOK + TOTAL_FRAMES;

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

/* ───────────────────────── Act 1: the three people ───────────────────────── */

type Persona = {
  who: PersonKey;
  index: number;
  line: string;
  quote: string;
  facts: { text: string; word: string }[];
  need: string;
  needWord: string;
};

const PERSONAS: Record<'minh' | 'linh' | 'an', Persona> = {
  minh: {
    who: 'minh',
    index: 1,
    line: '21 · full-time student',
    quote: '“A personal trainer? Not on a student budget.”',
    facts: [
      { text: 'Full-time student', word: 'student' },
      { text: 'Wants to get fit', word: 'fit' },
      { text: 'Tight budget', word: 'budget' },
    ],
    need: 'A coach that fits a student budget.',
    needWord: 'budget',
  },
  linh: {
    who: 'linh',
    index: 2,
    line: '19 · first-year, day one',
    quote: '“Where do I even start?”',
    facts: [
      { text: 'Total beginner', word: 'day' },
      { text: 'Motivated', word: 'motivated' },
      { text: 'Unsure of her form', word: 'right' },
    ],
    need: 'A clear plan, and someone to guide her.',
    needWord: 'right',
  },
  an: {
    who: 'an',
    index: 3,
    line: '24 · office worker',
    quote: '“Every plan online ignores my knee.”',
    facts: [
      { text: '9 hours a day at a desk', word: 'desk' },
      { text: 'Sore knee', word: 'knee' },
      { text: 'Plans ignore it', word: 'ignore' },
    ],
    need: 'Workouts that protect his knee.',
    needWord: 'ignore',
  },
};

const PersonaScene: React.FC<{ p: Persona }> = ({ p }) => {
  const frame = useCurrentFrame();
  const person = PEOPLE[p.who];
  const id = p.who as ClipId;
  const faceP = useSpring(2, 16, 90);
  const nameP = useSpring(at(id, person.name) - 4, 15, 120);
  const quoteP = useSpring(at(id, person.name) + 14, 16, 110);
  const needAt = at(id, p.needWord) + 8;
  const needP = useSpring(needAt, 15, 120);

  return (
    <AbsoluteFill>
      <Backdrop glow={person.soft} glow2={person.soft} x={27} y={44} />
      <AbsoluteFill style={{ flexDirection: 'row', alignItems: 'center', padding: '0 140px 80px', gap: 60 }}>
        <div style={{ width: 640, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 30, opacity: faceP, transform: `scale(${0.85 + 0.15 * faceP})` }}>
          <Mascot mood={person.mood} size={430} />
          <div style={{ display: 'flex', gap: 12 }}>
            {(['minh', 'linh', 'an'] as PersonKey[]).map((k, i) => (
              <div key={k} style={{ width: i + 1 === p.index ? 46 : 14, height: 14, borderRadius: 7, backgroundColor: i + 1 === p.index ? person.color : '#D8DBD0' }} />
            ))}
          </div>
        </div>

        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 22 }}>
          <span style={{ fontFamily: F.text, fontWeight: 700, fontSize: 19, letterSpacing: 4, color: C.muted, opacity: nameP }}>
            THREE PEOPLE · {p.index} / 3
          </span>
          <div style={{ opacity: nameP, transform: `translateY(${(1 - nameP) * 24}px)` }}>
            <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 132, lineHeight: 0.95, letterSpacing: '-0.04em', color: C.ink }}>
              {person.name}
              <span style={{ color: person.color }}>.</span>
            </div>
            <div style={{ fontFamily: F.display, fontWeight: 500, fontSize: 34, color: C.muted, marginTop: 10 }}>{p.line}</div>
          </div>
          <div style={{ fontFamily: F.display, fontWeight: 600, fontSize: 46, lineHeight: 1.12, letterSpacing: '-0.015em', color: C.ink, maxWidth: 900, opacity: quoteP, transform: `translateY(${(1 - quoteP) * 18}px)` }}>
            {p.quote}
          </div>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', minHeight: 56 }}>
            {p.facts.map(f => {
              const t = at(id, f.word);
              const fp = interpolate(frame, [t - 4, t + 6], [0, 1], clamp);
              return (
                <span key={f.text} style={{ padding: '11px 22px', borderRadius: 999, backgroundColor: '#FFFFFF', border: `2px solid ${person.color}55`, fontFamily: F.display, fontWeight: 600, fontSize: 26, color: C.ink, opacity: fp, transform: `translateY(${(1 - fp) * 12}px) scale(${0.9 + 0.1 * fp})` }}>
                  {f.text}
                </span>
              );
            })}
          </div>
          <div style={{ marginTop: 6, padding: '18px 26px', borderRadius: 26, backgroundColor: C.surface, borderLeft: `8px solid ${person.color}`, boxShadow: '0 14px 34px rgba(39,54,45,0.08)', maxWidth: 820, opacity: needP, transform: `translateX(${(1 - needP) * -30}px)` }}>
            <div style={{ fontFamily: F.text, fontWeight: 700, fontSize: 16, letterSpacing: 3, color: person.color }}>WHAT {person.name.toUpperCase()} NEEDS</div>
            <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 36, color: C.ink, marginTop: 4 }}>{p.need}</div>
          </div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/* ───────────────────────── reveal: no coach → reminder → FitLens ───────────────────────── */

const RevealScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const until = at('reveal', 'Until');
  const meet = at('reveal', 'Meet');
  const noneAt = at('reveal', 'None');
  const groupOut = interpolate(frame, [until - 6, until + 6], [1, 0], clamp);
  const notifIn = useSpring(until, 14, 140);
  const tap = until + 22;
  const ripple = interpolate(frame, [tap, tap + 16], [0, 1], clamp);
  const brandP = useSpring(meet - 4, 14, 110);
  const tagP = useSpring(at('reveal', 'personal') - 2, 16, 120);

  return (
    <AbsoluteFill>
      <Backdrop glow={frame >= meet - 4 ? '#B8CFB3' : '#E2E4DA'} glow2={C.blushSoft} x={50} y={42} />

      {frame < until + 8 && (
        <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', gap: 56, paddingBottom: 110, opacity: groupOut }}>
          <div style={{ display: 'flex', gap: 110 }}>
            {(['minh', 'linh', 'an'] as PersonKey[]).map((k, i) => {
              const p = interpolate(frame, [4 + i * 6, 18 + i * 6], [0, 1], clamp);
              return (
                <div key={k} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 22, opacity: p, transform: `translateY(${(1 - p) * 30}px)` }}>
                  <Mascot mood={PEOPLE[k].mood} size={250} />
                  <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 48, color: C.ink }}>
                    {PEOPLE[k].name}
                    <span style={{ color: PEOPLE[k].color }}>.</span>
                  </div>
                  <div style={{ fontFamily: F.display, fontWeight: 500, fontSize: 24, color: C.muted, maxWidth: 360, textAlign: 'center' }}>{PERSONAS[k].need}</div>
                </div>
              );
            })}
          </div>
          <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 84, letterSpacing: '-0.035em', color: C.ink, opacity: interpolate(frame, [noneAt - 4, noneAt + 8], [0, 1], clamp) }}>
            None of them has a coach<span style={{ color: C.blush }}>.</span>
          </div>
        </AbsoluteFill>
      )}

      {frame >= until - 2 && frame < meet + 4 && (
        <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', paddingBottom: 100, opacity: interpolate(frame, [meet - 6, meet + 4], [1, 0], clamp) }}>
          <div style={{ position: 'relative', width: 880, padding: '26px 30px', borderRadius: 34, backgroundColor: 'rgba(255,255,255,0.97)', boxShadow: '0 30px 80px rgba(39,54,45,0.22)', display: 'flex', alignItems: 'center', gap: 24, transform: `translateY(${(1 - notifIn) * -260}px) scale(${frame >= tap && frame < tap + 6 ? 0.97 : 1})`, opacity: notifIn }}>
            <Img src={staticFile('fitlens-icon.png')} style={{ width: 84, height: 84, borderRadius: 22 }} />
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: F.text, fontSize: 22, color: C.muted }}>
                <span style={{ fontWeight: 700, color: C.ink }}>FitLens</span>
                <span>now</span>
              </div>
              <div style={{ fontFamily: F.text, fontSize: 28, color: C.ink, marginTop: 4, lineHeight: 1.25 }}>Time to move. Your 15-min plan for today is ready.</div>
            </div>
            {frame >= tap && (
              <div style={{ position: 'absolute', left: '50%', top: '50%', width: 60 + ripple * 220, height: 60 + ripple * 220, marginLeft: -(30 + ripple * 110), marginTop: -(30 + ripple * 110), borderRadius: '50%', border: `5px solid ${C.accent}`, opacity: 1 - ripple }} />
            )}
          </div>
        </AbsoluteFill>
      )}

      {frame >= meet - 4 && (
        <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', gap: 14, paddingBottom: 120 }}>
          <div style={{ opacity: brandP, transform: `scale(${0.8 + 0.2 * brandP})` }}>
            <Mascot mood="waiting" to="happy" t={interpolate(frame, [meet, meet + 20], [0, 1], clamp)} size={300} />
          </div>
          <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 170, letterSpacing: '-0.05em', color: C.ink, lineHeight: 1, opacity: brandP, transform: `translateY(${(1 - brandP) * 30}px)` }}>
            FitLens<span style={{ color: C.accent }}>.</span>
          </div>
          <div style={{ fontFamily: F.display, fontWeight: 600, fontSize: 46, color: C.accent, opacity: tagP, transform: `translateY(${(1 - tagP) * 16}px)` }}>
            A personal trainer that lives in your phone.
          </div>
          <div style={{ display: 'flex', gap: 10, marginTop: 14, opacity: spring01(frame - meet - 50, fps) }}>
            {['Plans', 'Guides', 'Counts reps', 'Keeps you safe', 'Grows with you'].map(t => (
              <span key={t} style={{ padding: '9px 20px', borderRadius: 999, backgroundColor: C.surface, border: `1.5px solid ${C.line}`, fontFamily: F.display, fontWeight: 600, fontSize: 22, color: C.ink }}>{t}</span>
            ))}
          </div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};

const spring01 = (f: number, fps: number) => interpolate(f, [0, fps * 0.4], [0, 1], clamp);

/* ───────────────────────── Act 3: payoff ───────────────────────── */

const OUTRO_LINES: Record<PersonKey, { mood: string; line: string }> = {
  minh: { mood: 'energized', line: 'A coach in his pocket.' },
  linh: { mood: 'happy', line: 'Knows exactly what to do.' },
  an: { mood: 'content', line: 'Trains around his knee.' },
};

const OutroScene: React.FC = () => {
  const frame = useCurrentFrame();
  const fitlens = at('outro', 'FitLens');
  const one = at('outro', 'One');
  const peopleOut = interpolate(frame, [fitlens - 8, fitlens + 4], [1, 0], clamp);
  const brandP = useSpring(fitlens - 4, 14, 110);
  const sloganP = useSpring(at('outro', 'Fitness') - 4, 15, 120);
  const finePrintP = useSpring(at('outro', 'Fitness') + 30, 18, 100);

  return (
    <AbsoluteFill>
      <Backdrop glow={C.sage} glow2={'#F6EBC4'} x={50} y={40} />
      {frame < fitlens + 6 && (
        <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', gap: 40, paddingBottom: 120, opacity: peopleOut }}>
          <div style={{ display: 'flex', gap: 100 }}>
            {(['minh', 'linh', 'an'] as PersonKey[]).map((k, i) => {
              const startAt = at('outro', 'Three', 1) - 6 + i * 6;
              const t = interpolate(frame, [startAt, startAt + 18], [0, 1], clamp);
              const p = interpolate(frame, [i * 6, 14 + i * 6], [0, 1], clamp);
              return (
                <div key={k} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18, opacity: p }}>
                  <Mascot mood={PEOPLE[k].mood} to={OUTRO_LINES[k].mood} t={t} size={250} />
                  <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 48, color: C.ink }}>
                    {PEOPLE[k].name}
                    <span style={{ color: PEOPLE[k].color }}>.</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, opacity: t }}>
                    <Icon d={ICON.check} size={26} w={2.6} color={PEOPLE[k].color} />
                    <span style={{ fontFamily: F.display, fontWeight: 600, fontSize: 28, color: C.ink }}>{OUTRO_LINES[k].line}</span>
                  </div>
                </div>
              );
            })}
          </div>
          <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 76, letterSpacing: '-0.03em', color: C.ink, opacity: interpolate(frame, [one - 4, one + 8], [0, 1], clamp) }}>
            One trainer that fits them all<span style={{ color: C.accent }}>.</span>
          </div>
        </AbsoluteFill>
      )}
      {frame >= fitlens - 6 && (
        <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', gap: 16, paddingBottom: 110 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 34, opacity: brandP, transform: `scale(${0.85 + 0.15 * brandP})` }}>
            <Img src={staticFile('fitlens-icon.png')} style={{ width: 170, height: 170, borderRadius: 42, boxShadow: '0 24px 50px rgba(39,54,45,0.25)' }} />
            <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 180, letterSpacing: '-0.05em', color: C.ink, lineHeight: 1 }}>
              FitLens<span style={{ color: C.accent }}>.</span>
            </div>
          </div>
          <div style={{ fontFamily: F.display, fontWeight: 600, fontSize: 64, color: C.accent, opacity: sloganP, transform: `translateY(${(1 - sloganP) * 16}px)` }}>Fitness for everyone.</div>
          <div style={{ display: 'flex', gap: 14, marginTop: 26, opacity: finePrintP, transform: `translateY(${(1 - finePrintP) * 14}px)` }}>
            {[
              { icon: ICON.home, text: 'Android' },
              { icon: ICON.lock, text: 'Private, on-device' },
              { icon: ICON.spark, text: 'Plans · Guides · Counts reps' },
            ].map(c => (
              <span key={c.text} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 24px', borderRadius: 999, backgroundColor: C.surface, border: `1.5px solid ${C.line}`, fontFamily: F.display, fontWeight: 600, fontSize: 28, color: C.ink }}>
                <Icon d={c.icon} size={26} w={2.2} color={C.accent} />
                {c.text}
              </span>
            ))}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 30, opacity: finePrintP }}>
            {(['minh', 'linh', 'an'] as PersonKey[]).map(k => (
              <PersonBadge key={k} who={k} size={56} mood={OUTRO_LINES[k].mood} />
            ))}
            <span style={{ fontFamily: F.display, fontWeight: 600, fontSize: 26, color: C.muted, marginLeft: 8 }}>Made by students, for students · CSC10014 · Group 01</span>
          </div>
          <div style={{ fontFamily: F.text, fontSize: 20, color: C.muted, marginTop: 14, opacity: finePrintP }}>
            General fitness guidance, not medical advice · Music: “Inspired” by Kevin MacLeod (incompetech.com), CC BY 4.0
          </div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};

/* ───────────────────────── features ───────────────────────── */

const SCENES: Record<ClipId, React.FC> = {
  minh: () => <PersonaScene p={PERSONAS.minh} />,
  linh: () => <PersonaScene p={PERSONAS.linh} />,
  an: () => <PersonaScene p={PERSONAS.an} />,
  reveal: RevealScene,
  setup: () => (
    <FeatureScene
      index={1}
      label="Personal setup"
      who="an"
      headline="Built around you"
      phone={<SetupScreen />}
      focus={[
        { at: at('setup', 'goal') - 4, y: 0.3 },
        { at: at('setup', 'protect') - 4, y: 0.62 },
        { at: at('setup', 'never') + 10, y: 0.5, s: 1.14 },
      ]}
      bullets={[
        { text: 'Your goal, level and gear', at: at('setup', 'goal') },
        { text: 'Areas you need to protect', at: at('setup', 'protect') },
        { text: 'Remembered in every plan', at: at('setup', 'never') },
      ]}
    />
  ),
  plan: () => (
    <FeatureScene
      index={2}
      label="Weekly plan"
      who="linh"
      side="left"
      headline={'Your week,\nplanned'}
      phone={<PlanScreen />}
      focus={[
        { at: at('plan', 'muscle') - 4, y: 0.55 },
        { at: at('plan', 'rest') - 4, y: 0.62 },
        { at: at('plan', 'map') - 4, y: 0.3 },
      ]}
      bullets={[
        { text: 'A full week, made for you', at: at('plan', 'plans') },
        { text: 'Every muscle balanced', at: at('plan', 'muscle') },
        { text: 'Rest days built in', at: at('plan', 'rest') },
        { text: 'A body map of your week', at: at('plan', 'map') },
      ]}
    />
  ),
  library: () => (
    <FeatureScene
      index={3}
      label="Workout library"
      who="an"
      headline="Safe by default"
      phone={<LibraryScreen />}
      focus={[
        { at: at('library', 'checked') - 4, y: 0.25 },
        { at: at('library', 'flagged') - 4, y: 0.5 },
      ]}
      bullets={[
        { text: 'Checked against your body', at: at('library', 'checked') },
        { text: 'Risky moves flagged', at: at('library', 'flagged') },
        { text: 'Before you even start', at: at('library', 'before') },
      ]}
    />
  ),
  workout: () => (
    <FeatureScene
      index={4}
      label="Guided workout"
      who="linh"
      side="left"
      headline={'Guided,\nset by set'}
      phone={<WorkoutScreen />}
      focus={[
        { at: at('workout', 'guided') - 4, y: 0.25 },
        { at: at('workout', 'remembers') - 4, y: 0.45 },
        { at: at('workout', 'hurts') - 4, y: 0.82 },
      ]}
      bullets={[
        { text: 'Step-by-step guidance', at: at('workout', 'guided') },
        { text: 'Remembers last time', at: at('workout', 'remembers') },
        { text: 'One tap if it hurts', at: at('workout', 'hurts') },
      ]}
    />
  ),
  camera: () => (
    <HeroCameraScene
      headline={'Your camera\nkeeps count'}
      phone={<CameraScreen />}
      repsFrom={at('camera', 'camera')}
      focus={[{ at: at('camera', 'phone') - 4, y: 0.85, s: 1.4 }]}
      bullets={[
        { text: 'Hands-free rep counting', at: at('camera', 'counts') },
        { text: 'Runs on your phone', at: at('camera', 'phone') },
        { text: 'No video ever saved', at: at('camera', 'video') },
      ]}
    />
  ),
  outdoor: () => (
    <FeatureScene
      index={6}
      label="Outdoor & steps"
      who="minh"
      side="left"
      headline="Take it outside"
      phone={<OutdoorScreen />}
      focus={[
        { at: at('outdoor', 'walk') - 4, y: 0.28 },
        { at: at('outdoor', 'steps') - 4, y: 0.5 },
      ]}
      bullets={[
        { text: 'Walk, run or hike with GPS', at: at('outdoor', 'walk') },
        { text: 'Steps from Health Connect', at: at('outdoor', 'steps') },
      ]}
    />
  ),
  checkin: () => (
    <FeatureScene
      index={7}
      label="Reminders & check-in"
      who="an"
      headline={'It listens.\nIt adapts'}
      phone={<CheckInScreen />}
      focus={[
        { at: at('checkin', 'reminders') - 4, y: 0.25 },
        { at: at('checkin', 'check') - 4, y: 0.55 },
        { at: at('checkin', 'adjusts') - 4, y: 0.75 },
      ]}
      bullets={[
        { text: 'Gentle reminders', at: at('checkin', 'reminders') },
        { text: 'A quick check-in', at: at('checkin', 'check') },
        { text: 'Next week adjusts', at: at('checkin', 'adjusts') },
      ]}
    />
  ),
  grow: () => (
    <FeatureScene
      index={8}
      label="Growing avatar"
      who="all"
      side="left"
      headline={'Stronger,\nnot bigger'}
      glow="#F4E3C2"
      phone={<GrowScreen />}
      focus={[
        { at: at('grow', 'avatar') - 4, y: 0.3 },
        { at: at('grow', 'level') - 4, y: 0.55 },
        { at: at('grow', 'Recap') - 4, y: 0.8 },
      ]}
      bullets={[
        { text: 'Your avatar levels up', at: at('grow', 'avatar') },
        { text: 'From Starter to Peak', at: at('grow', 'level') },
        { text: 'Your year, recapped', at: at('grow', 'Recap') },
      ]}
    />
  ),
  outro: OutroScene,
};

const TRANSITION: Partial<Record<ClipId, 'fade' | 'right' | 'left' | 'bottom'>> = {
  reveal: 'fade',
  setup: 'bottom',
  plan: 'right',
  library: 'left',
  workout: 'right',
  camera: 'left',
  outdoor: 'right',
  checkin: 'left',
  grow: 'right',
  outro: 'fade',
};

const presentation = (kind: 'fade' | 'right' | 'left' | 'bottom') =>
  kind === 'fade' ? fade() : slide({ direction: kind === 'right' ? 'from-right' : kind === 'left' ? 'from-left' : 'from-bottom' });

/* ───────────────────────── cold open: what it does, in 5 seconds ───────────────────────── */

type HookBeat = {
  from: number;
  len: number;
  words: [string, string];
  color: string;
  /** scene-local frame of the screen to show (so it is already mid-action) */
  screenAt: number;
  screen: React.ReactNode;
  focusY: number;
};

const HOOK_BEATS: HookBeat[] = [
  { from: 0, len: 40, words: ['Counts', 'your reps'], color: PEOPLE.minh.color, screenAt: at('camera', 'counts') + 4, screen: <CameraScreen />, focusY: 0.42 },
  { from: 40, len: 38, words: ['Plans', 'your week'], color: PEOPLE.linh.color, screenAt: at('plan', 'rest') + 6, screen: <PlanScreen />, focusY: 0.55 },
  { from: 78, len: 40, words: ['Stops', 'when it hurts'], color: PEOPLE.an.color, screenAt: at('workout', 'hurts') + 24, screen: <WorkoutScreen />, focusY: 0.78 },
];

const HookBeatView: React.FC<{ b: HookBeat }> = ({ b }) => {
  const frame = useCurrentFrame();
  const textP = useSpring(0, 14, 200);
  const punch = interpolate(frame, [0, b.len], [1.08, 1], clamp);
  return (
    <AbsoluteFill>
      <Backdrop dark glow={b.color} glow2={'#5E7A63'} x={68} y={50} />
      <AbsoluteFill style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: '0 170px' }}>
        <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 150, lineHeight: 0.95, letterSpacing: '-0.045em', color: '#F2F4EF', opacity: textP, transform: `translateX(${(1 - textP) * -60}px)` }}>
          <div>{b.words[0]}</div>
          <div style={{ color: 'rgba(242,244,239,0.55)' }}>
            {b.words[1]}
            <span style={{ color: b.color }}>.</span>
          </div>
        </div>
        <div style={{ width: 560, display: 'flex', justifyContent: 'center', transform: `scale(${1.5 * punch})`, transformOrigin: `50% ${b.focusY * 100}%` }}>
          <Sequence from={-b.screenAt} layout="none">
            {b.screen}
          </Sequence>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const HookScene: React.FC = () => {
  const frame = useCurrentFrame();
  const bridgeAt = 118;
  const bridgeP = useSpring(bridgeAt, 16, 140);
  const out = interpolate(frame, [HOOK - 8, HOOK], [1, 0], clamp);
  return (
    <AbsoluteFill style={{ opacity: out }}>
      {HOOK_BEATS.map(b => (
        <Sequence key={b.from} from={b.from} durationInFrames={b.len}>
          <HookBeatView b={b} />
        </Sequence>
      ))}
      {frame >= bridgeAt && (
        <AbsoluteFill>
          <Backdrop dark glow={'#5E7A63'} glow2={PEOPLE.minh.color} x={50} y={50} />
          <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center' }}>
            <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 96, letterSpacing: '-0.035em', color: '#F2F4EF', opacity: bridgeP, transform: `translateY(${(1 - bridgeP) * 24}px)` }}>
              Here’s who it’s for<span style={{ color: C.gold }}>.</span>
            </div>
          </AbsoluteFill>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};

export const FitLensThreePeopleV2: React.FC = () => {
  const { durationInFrames } = useVideoConfig();
  const timing = linearTiming({ durationInFrames: T });

  return (
    <AbsoluteFill style={{ backgroundColor: C.bg }}>
      {/* "Inspired" by Kevin MacLeod (incompetech.com), CC BY 4.0 - credited on the end card.
          A little louder during the wordless hook, then ducks under the narrator and swells back in the pauses. */}
      <Audio
        src={staticFile('bgm-inspired.mp3')}
        loop
        volume={f => {
          const fadeInOut = interpolate(f, [0, 12, durationInFrames - 75, durationInFrames], [0, 1, 1, 0], clamp);
          const hookBoost = interpolate(f, [HOOK - 10, HOOK + 10], [1.4, 1], clamp);
          return fadeInOut * hookBoost * interpolate(speechAmount(f - HOOK), [0, 1], [0.34, 0.15]);
        }}
      />

      <Sequence durationInFrames={HOOK}>
        <HookScene />
      </Sequence>

      <Sequence from={HOOK}>
      {ORDER.map(id => (
        <Sequence key={id} from={SCENE_START[id] + VO_OFFSET} layout="none">
          <Audio src={staticFile(voFile(id))} />
        </Sequence>
      ))}

      <TransitionSeries>
        {ORDER.flatMap((id, i) => {
          const Scene = SCENES[id];
          const items = [];
          if (i > 0) {
            items.push(<TransitionSeries.Transition key={`t-${id}`} presentation={presentation(TRANSITION[id] ?? 'fade')} timing={timing} />);
          }
          items.push(
            <TransitionSeries.Sequence key={id} durationInFrames={sceneFrames(id)}>
              <Scene />
            </TransitionSeries.Sequence>,
          );
          return items;
        })}
      </TransitionSeries>

      <Captions compact />
      </Sequence>
    </AbsoluteFill>
  );
};
