import vo from '../vo-three.json';

export const FPS = 30;
/** Cross-fade between scenes. The voice starts only after it, so lines never overlap. */
export const T = 12;
const LEAD = T + 4;
const TAIL = 20;

export type ClipId =
  | 'minh' | 'linh' | 'an' | 'reveal' | 'setup' | 'plan' | 'library'
  | 'workout' | 'camera' | 'outdoor' | 'checkin' | 'grow' | 'outro';

type Word = { w: string; start: number; end: number };
type Clip = { id: string; file: string; text: string; duration: number; words: Word[] };

const CLIPS = vo.clips as Clip[];
export const ORDER: ClipId[] = CLIPS.map(c => c.id as ClipId);

const clip = (id: ClipId): Clip => {
  const c = CLIPS.find(x => x.id === id);
  if (!c) throw new Error(`no voice clip "${id}" - re-run generate_vo_three.py`);
  return c;
};

/** Extra hold after the line, for scenes that need a beat to land (reveal, outro). */
const EXTRA: Partial<Record<ClipId, number>> = { reveal: 30, outro: 75, minh: 6, linh: 6, an: 10 };

export const sceneFrames = (id: ClipId) => LEAD + Math.ceil(clip(id).duration * FPS) + TAIL + (EXTRA[id] ?? 0);

/** Scene start frames on the global timeline (scenes overlap by T during transitions). */
export const SCENE_START: Record<ClipId, number> = (() => {
  const out = {} as Record<ClipId, number>;
  let cursor = 0;
  for (const id of ORDER) {
    out[id] = cursor;
    cursor += sceneFrames(id) - T;
  }
  return out;
})();

export const TOTAL_FRAMES = ORDER.reduce((sum, id) => sum + sceneFrames(id), 0) - T * (ORDER.length - 1);

export const voFile = (id: ClipId) => clip(id).file;

/**
 * 0 → 1 "is the narrator talking" envelope on the global timeline, with soft 8-frame ramps,
 * so the music can dip under the voice and swell back in the pauses.
 */
export const speechAmount = (frame: number): number => {
  const RAMP = 8;
  let best = 0;
  for (const id of ORDER) {
    const start = SCENE_START[id] + LEAD;
    const end = start + Math.ceil(clip(id).duration * FPS);
    const v = Math.min(1, Math.max(0, (frame - (start - RAMP)) / RAMP), Math.max(0, (end + RAMP - frame) / RAMP));
    best = Math.max(best, v);
  }
  return best;
};
export const VO_OFFSET = LEAD;

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9']/g, '');

/**
 * Scene-local frame at which the narrator says `word` (nth occurrence, prefix match),
 * so on-screen highlights land exactly on the spoken word.
 */
export const at = (id: ClipId, word: string, nth = 0): number => {
  const target = norm(word);
  const hits = clip(id).words.filter(w => norm(w.w).startsWith(target));
  const hit = hits[nth] ?? hits[hits.length - 1];
  if (!hit) throw new Error(`"${word}" not spoken in clip ${id}`);
  return LEAD + Math.round(hit.start * FPS);
};

export type CaptionWord = { text: string; start: number; end: number };
export type CaptionChunk = { words: CaptionWord[]; start: number; end: number };

/**
 * Subtitle chunks in global frames: words get their punctuation back from the script text,
 * then break at sentence ends, at commas once a chunk has a few words, or at 7 words.
 */
export const captionChunks = (): CaptionChunk[] => {
  const chunks: CaptionChunk[] = [];
  for (const id of ORDER) {
    const c = clip(id);
    const base = SCENE_START[id] + LEAD;
    let cursor = 0;
    const words: CaptionWord[] = c.words.map(w => {
      const idx = c.text.indexOf(w.w, cursor);
      let text = w.w;
      if (idx >= 0) {
        let end = idx + w.w.length;
        while (end < c.text.length && /[.,?!:;]/.test(c.text[end])) end++;
        text = c.text.slice(idx, end);
        cursor = end;
      }
      return { text, start: base + Math.round(w.start * FPS), end: base + Math.round(w.end * FPS) };
    });
    // Split into sentences, then split long sentences into even parts (no 1-2 word orphans),
    // nudging each cut onto a nearby comma when there is one.
    const sentences: CaptionWord[][] = [];
    let cur: CaptionWord[] = [];
    for (const w of words) {
      cur.push(w);
      if (/[.?!:]$/.test(w.text)) {
        sentences.push(cur);
        cur = [];
      }
    }
    if (cur.length) sentences.push(cur);
    const MAX = 7;
    for (const s of sentences) {
      const parts = Math.ceil(s.length / MAX);
      let from = 0;
      for (let k = 1; k <= parts; k++) {
        let to = k === parts ? s.length : Math.round((s.length * k) / parts);
        if (k < parts) {
          for (const d of [0, -1, 1, -2, 2]) {
            const j = to + d;
            if (j - from >= 3 && s.length - j >= 3 && /[,;]$/.test(s[j - 1].text)) {
              to = j;
              break;
            }
          }
        }
        const part = s.slice(from, to);
        chunks.push({ words: part, start: part[0].start, end: part[part.length - 1].end });
        from = to;
      }
    }
  }
  // Hold each chunk until the next one starts (capped), so text never flickers off mid-pause.
  for (let i = 0; i < chunks.length; i++) {
    const next = chunks[i + 1];
    const hold = chunks[i].end + 18;
    chunks[i].end = next ? Math.min(hold, next.start) : hold;
  }
  return chunks;
};
