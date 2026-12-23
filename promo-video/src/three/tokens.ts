import { continueRender, delayRender, staticFile } from 'remotion';

/** The app's own design tokens (mobile/src/ui/theme.ts), so the ad looks like FitLens. */
export const C = {
  bg: '#F7F6F2',
  surface: '#FFFDF7',
  card: '#EFEEE5',
  ink: '#27362D',
  muted: '#687669',
  faint: '#A5ADA3',
  line: '#E2E2D8',
  accent: '#365B48',
  accentSoft: '#E5EDDF',
  sage: '#B8CFB3',
  gold: '#E9CC7A',
  goldDeep: '#D9B73F',
  blush: '#D99478',
  blushSoft: '#F3D6CB',
  danger: '#B5523F',
  dangerSoft: '#F6E0DA',
  dark: '#2C3830',
  amberBar: '#C98A3E',
  heat: ['#E8E8E0', '#F3D6CB', '#EBA48F', '#DE7A62', '#B9452F'],
} as const;

export const LEVEL = {
  easy: { bg: '#DCE9D5', fg: '#2F5240', bar: '#8DB587' },
  medium: { bg: '#F3DE9A', fg: '#6B4F08', bar: '#D9B73F' },
  hard: { bg: '#B9552F', fg: '#FFFFFF', bar: '#B9552F' },
} as const;

export const EFFORT = [
  '#A4C9CC', '#AACBC4', '#B7CBAA', '#D0CE8E', '#E9CC7A',
  '#E7B781', '#E8A173', '#D99687', '#C18DA3', '#A497C8',
] as const;

/** SF Pro, the same families the Android app ships in assets/fonts. */
export const F = {
  display: "'FL Display', 'Segoe UI', system-ui, sans-serif",
  text: "'FL Text', 'Segoe UI', system-ui, sans-serif",
  round: "'FL Rounded', 'FL Display', 'Segoe UI', sans-serif",
};

const FONT_FILES: [string, string, string][] = [
  ['FL Display', 'SFProDisplay-Medium.otf', '500'],
  ['FL Display', 'SFProDisplay-Semibold.otf', '600'],
  ['FL Display', 'SFProDisplay-Bold.otf', '700'],
  ['FL Text', 'SFProText-Regular.otf', '400'],
  ['FL Text', 'SFProText-Medium.otf', '500'],
  ['FL Text', 'SFProText-Semibold.otf', '600'],
  ['FL Text', 'SFProText-Bold.otf', '700'],
  ['FL Rounded', 'SFProRounded-Bold.otf', '700'],
  ['FL Rounded', 'SFProRounded-Heavy.otf', '800'],
];

if (typeof document !== 'undefined' && typeof FontFace !== 'undefined') {
  const handle = delayRender('Loading SF Pro fonts');
  Promise.all(
    FONT_FILES.map(([family, file, weight]) =>
      new FontFace(family, `url(${staticFile(`fonts/${file}`)})`, { weight })
        .load()
        .then(face => document.fonts.add(face)),
    ),
  )
    .catch(err => console.error('font load failed', err))
    .finally(() => continueRender(handle));
}

/** The three people the ad follows. Mood = their mascot face before FitLens; colours tint their scenes. */
export const PEOPLE = {
  minh: { name: 'Minh', mood: 'a-bit-off', color: '#C9A227', soft: '#F6EBC4' },
  linh: { name: 'Linh', mood: 'unsure', color: '#5E8FA6', soft: '#DDEBF1' },
  an: { name: 'An', mood: 'concerned', color: '#C27A5C', soft: '#F3DFD3' },
} as const;
export type PersonKey = keyof typeof PEOPLE;
