/**
 * Mascot faces, palettes, and vector definitions.
 * Designed from Thông's prototype (UI_Design/mascot-face.js) and refined for Android native.
 * Features intentional asymmetry: unequal eye heights, subtle mouth placement, refined thin lines.
 * Every expression follows strict numerical compatibility (10 numbers for left/right eye, 26 numbers for mouth)
 * allowing butter-smooth morphing/lerping transitions across any expression pair.
 */

export type FaceData = {
  label: string;
  description: string;
  context: string;
  hasDotEyes: boolean;
  left: string;
  right: string;
  mouth: string;
  stroke: number;
  lineMouth?: boolean;
  tongue?: string;
  droop?: boolean;
  sweat?: boolean;
  core: string;
  edge: string;
  soft: string;
  accent?: string;
  // Backward compatibility
  leftPath?: string;
  rightPath?: string;
  leftDot?: { cx: number; cy: number; r: number };
  rightDot?: { cx: number; cy: number; r: number };
};

// Unified dot eye paths (10 numbers, tiny closed loop rendered with stroke: 6.0 and round caps)
// Left dot center: (47, 43), Right dot center: (171, 47)
const dotL = 'M46 43 Q47 44 48 43 Q47 44 46 43';
const dotR = 'M171 47 Q172 48 173 47 Q172 48 171 47';

// Closed smiling eyes (10 numbers)
const shutL = 'M32 44 Q37 25 47 25 Q59 25 64 44';
const shutR = 'M157 48 Q162 29 172 29 Q184 29 189 48';

// Wide smile mouth (26 numbers)
const openMouth = 'M73 74 C86 68 90 80 110 82 C128 85 145 69 151 81 C160 99 139 113 117 115 C95 117 63 96 73 74Z';

// Gentle curved smile line mouth (26 numbers)
const smileMouth = 'M65 78 C77 105 96 114 112 114 C132 114 149 102 156 82 C156 82 156 82 156 82 C156 82 156 82 156 82';

export const MASCOT_FACES: Record<string, FaceData> = {
  happy: {
    label: 'Happy',
    description: 'An open smile with bright, unequal dot eyes.',
    context: 'Home · everyday encouragement',
    hasDotEyes: true,
    left: 'M46 39 Q47 39 48 39 Q47 39 46 39',
    right: 'M171 54 Q172 54 173 54 Q172 54 171 54',
    stroke: 6.0,
    mouth: openMouth,
    lineMouth: false,
    tongue: 'M108 116 C117 96 140 90 152 98 C152 111 128 122 108 116Z',
    core: '#829bd4',
    edge: '#8bc2cf',
    soft: '#deebef',
    accent: '#56b4a3',
    leftDot: { cx: 47, cy: 39, r: 4.8 },
    rightDot: { cx: 171, cy: 54, r: 4.6 },
  },
  content: {
    label: 'Content',
    description: 'Closed smiling eyes and a quiet, curved smile.',
    context: 'A session finished · a little satisfaction',
    hasDotEyes: false,
    left: shutL,
    right: shutR,
    stroke: 2.2,
    mouth: smileMouth,
    lineMouth: true,
    core: '#e9c76e',
    edge: '#f2e0a6',
    soft: '#faf1d6',
    accent: '#f5cb7d',
  },
  waiting: {
    label: 'Waiting',
    description: 'Curious dot eyes and a gentle, uncertain line mouth.',
    context: 'No data yet · getting started',
    hasDotEyes: true,
    left: dotL,
    right: 'M171 49 Q172 49 173 49 Q172 49 171 49',
    stroke: 6.0,
    // Refined thin line frown curve (26 numbers)
    mouth: 'M92 96 C102 86 111 85 118 86 C125 86 130 88 136 90 C136 90 136 90 136 90 C136 90 136 90 136 90',
    lineMouth: true,
    core: '#a8c6d1',
    edge: '#cee0e6',
    soft: '#edf3f5',
    leftDot: { cx: 47, cy: 43, r: 4.8 },
    rightDot: { cx: 171, cy: 49, r: 4.6 },
  },
  calm: {
    label: 'Calm',
    description: 'Soft, resting eyes and a gentle thin smile.',
    context: 'Rest day · recovery · a peaceful walk',
    hasDotEyes: false,
    left: 'M34 43 Q40 47 46 47 Q53 47 60 42',
    right: 'M159 45 Q165 51 173 51 Q180 51 186 48',
    stroke: 2.0,
    // Clean single-line smile curve without duplicate/doubled stroke outline (26 numbers)
    mouth: 'M85 88 C96 99 104 102 112 102 C120 102 128 99 140 90 C140 90 140 90 140 90 C140 90 140 90 140 90',
    lineMouth: true,
    core: '#7bb09c',
    edge: '#b2cfbf',
    soft: '#e4ebd7',
    accent: '#95c7b3',
  },
  energized: {
    label: 'Energized',
    description: 'A wide beam and lively, smiling eyes.',
    context: 'Feeling energized · a personal milestone',
    hasDotEyes: false,
    left: shutL,
    right: shutR,
    stroke: 2.4,
    mouth: 'M62 72 C75 60 89 72 109 74 C131 76 148 60 158 72 C170 92 145 123 112 122 C80 122 54 91 62 72Z',
    lineMouth: false,
    tongue: 'M105 122 C116 98 139 92 157 100 C151 118 125 128 105 122Z',
    core: '#f2a84b',
    edge: '#f5cb7d',
    soft: '#faedce',
    accent: '#e7943c',
  },
  tired: {
    label: 'Tired',
    description: 'Heavy eyelids and a small breathing mouth.',
    context: 'A demanding session · time to recover',
    hasDotEyes: false,
    left: 'M34 43 Q47 45 61 43 Q47 47 34 43',
    right: 'M159 47 Q172 49 186 47 Q172 51 159 47',
    stroke: 2.2,
    mouth: 'M100 88 C100 80 105 77 111 77 C119 77 125 84 125 92 C125 104 119 113 112 113 C104 113 99 103 100 88Z',
    lineMouth: false,
    sweat: true,
    core: '#e8a065',
    edge: '#f0c799',
    soft: '#f8e9d2',
  },
  exhausted: {
    label: 'Spent',
    description: 'Sympathetic squinting eyes and an open resting mouth.',
    context: 'User reports all-out effort · a moment to pause',
    hasDotEyes: false,
    // The two lids meet at the inner corner with different curves.
    left: 'M31 39 Q48 32 63 40 Q49 43 37 54',
    right: 'M188 49 Q169 43 157 50 Q172 53 183 63',
    stroke: 2.2,
    mouth: 'M85 91 C88 79 101 73 111 74 C125 73 139 84 139 93 C137 105 124 100 117 95 C106 87 97 106 85 91Z',
    lineMouth: false,
    tongue: 'M116 95 C121 86 135 86 140 94 C138 103 127 105 116 95Z',
    droop: false, // Softened per handoff requirement
    sweat: false,
    core: '#df966e',
    edge: '#ebaf7f',
    soft: '#f3d3b7',
  },
  concerned: {
    label: 'Here for you',
    description: 'Gentle eyes and a small, caring mouth.',
    context: 'Discomfort reported · listen and pause',
    hasDotEyes: false,
    left: 'M36 46 Q47 39 59 44 Q47 41 36 46',
    right: 'M161 46 Q172 43 184 50 Q172 45 161 46',
    stroke: 2.2,
    // Clean single-line curve without duplicate/doubled stroke outline (26 numbers)
    mouth: 'M87 103 C100 90 106 90 113 90 C120 90 126 90 139 101 C139 101 139 101 139 101 C139 101 139 101 139 101',
    lineMouth: true,
    core: '#cca287',
    edge: '#dfc8b3',
    soft: '#f2e5d5',
  },

  // Visual-only refinements:
  unsure: {
    label: 'Unsure',
    description: 'Unequal dot eyes and a tentative, gentle downturn.',
    context: 'Tentative state · no recent records',
    hasDotEyes: true,
    left: 'M46 41 Q47 42 48 41 Q47 42 46 41',
    right: 'M170 50 Q171 51 172 50 Q171 51 170 50',
    stroke: 6.0,
    mouth: 'M87 96 C100 86 106 86 112 86 C118 86 122 86 137 95 C137 95 137 95 137 95 C137 95 137 95 137 95',
    lineMouth: true,
    core: '#b2c8cf',
    edge: '#d4e2e6',
    soft: '#f0f5f7',
    leftDot: { cx: 47, cy: 41, r: 4.8 },
    rightDot: { cx: 171, cy: 50, r: 4.6 },
  },
  'a-bit-off': {
    label: 'A bit off',
    description: 'Heavy-lidded eyes and a slight weary frown.',
    context: 'Slightly drained · off-pace check-in',
    hasDotEyes: false,
    left: 'M34 44 Q46 45 61 39 Q53 44 46 46',
    right: 'M157 48 Q171 55 185 54 Q176 55 168 54',
    stroke: 2.2,
    mouth: 'M82 96 C93 89 105 87 115 89 C127 90 138 96 145 104 C145 104 145 104 145 104 C145 104 145 104 145 104',
    lineMouth: true,
    core: '#eec065',
    edge: '#f4d893',
    soft: '#faf1dc',
    accent: '#e59d48',
  },
  reassuring: {
    label: 'Reassuring',
    description: 'Bright dot eyes and a gentle thin line smile.',
    context: 'Gentle encouragement · no pressure',
    hasDotEyes: true,
    left: dotL,
    right: 'M171 49 Q172 50 173 49 Q172 50 171 49',
    stroke: 6.0,
    mouth: 'M86 86 C98 98 104 99 112 99 C120 99 124 99 138 88 C138 88 138 88 138 88 C138 88 138 88 138 88',
    lineMouth: true,
    core: '#83bba2',
    edge: '#b8d9c8',
    soft: '#e8f3ec',
    accent: '#64a98a',
    leftDot: { cx: 47, cy: 43, r: 4.8 },
    rightDot: { cx: 171, cy: 49, r: 4.6 },
  },

  // Onboarding expressions:
  'onboarding-neutral': {
    label: 'Attentive',
    description: 'Attentive dot eyes and a small, gentle smile.',
    context: 'Welcome · inputting name',
    hasDotEyes: true,
    left: dotL,
    right: dotR,
    stroke: 6.0,
    mouth: 'M94 91 C104 102 110 102 114 102 C118 102 123 102 133 91 C133 91 133 91 133 91 C133 91 133 91 133 91',
    lineMouth: true,
    core: '#90b9ac',
    edge: '#c1d6bd',
    soft: '#e4ebd7',
    leftDot: { cx: 47, cy: 43, r: 4.8 },
    rightDot: { cx: 171, cy: 47, r: 4.6 },
  },
  'onboarding-surprised': {
    label: 'Curious',
    description: 'Curious eyes and a small, surprised mouth.',
    context: 'Welcome · greeting transition',
    hasDotEyes: true,
    left: dotL,
    right: dotR,
    stroke: 6.0,
    mouth: 'M101 88 C101 80 106 77 111 77 C118 77 124 84 124 92 C124 103 118 112 112 112 C105 112 100 102 101 88Z',
    lineMouth: false,
    core: '#e9c76e',
    edge: '#f2e0a6',
    soft: '#faf1d6',
    leftDot: { cx: 47, cy: 43, r: 4.8 },
    rightDot: { cx: 171, cy: 47, r: 4.6 },
  },
};

export type MascotMood = keyof typeof MASCOT_FACES;

/**
 * Path interpolation function: blends numbers at matching positions in SVG path strings.
 * Provides identical cubic/smooth vector morphing as the web prototype mixPath.
 */
export function mixPath(from: string, to: string, t: number): string {
  const a = from.match(/-?\d+(?:\.\d+)?/g)?.map(Number);
  const b = to.match(/-?\d+(?:\.\d+)?/g)?.map(Number);
  if (!a || !b || a.length !== b.length) return to;
  let i = 0;
  return to.replace(/-?\d+(?:\.\d+)?/g, () => {
    const n = i++;
    return (a[n] + (b[n] - a[n]) * t).toFixed(2);
  });
}
