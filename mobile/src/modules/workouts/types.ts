// Types for the shared workout/schedule models in ../prototype (docs/design/DATA_CONTRACT.md). The models
// are plain JS, so these describe only what the app uses.
export type Region = 'knees' | 'back' | 'wrists' | 'shoulders' | 'ankles' | 'hips';
export type Equipment = 'dumbbells' | 'bands' | 'mat' | 'bench' | 'barbell' | 'machine';
export type Goal = 'habit' | 'strength' | 'muscle' | 'endurance';
export type SessionStatus = 'planned' | 'done' | 'skipped';

export type WorkoutItem = { exerciseId: string; sets: number; reps: string; rest: number };
export type Workout = {
  id: string;
  source: 'template' | 'custom';
  title: string;
  items: WorkoutItem[];
  updatedAt: string | null;
  goals?: Goal[];
  detail?: string;
};
/** 1 easy, 2 medium, 3 hard (prototype/shared/exercises.js). */
export type Level = 1 | 2 | 3;
export type MuscleGroup = 'chest' | 'back' | 'shoulders' | 'arms' | 'legs' | 'glutes' | 'core';
export type ExerciseInfo = {
  id: string;
  name: string;
  level: Level;
  /** The catalogue also has barbell and machine; the Equipment type above is only what a user can own at home. */
  equipment: string[];
  muscles: MuscleGroup[];
  regions: Region[];
  defaults: { sets: number; reps: string; rest: number };
};
/** Sets taken off a session after last week's check-in: 1 after a hard week, 2 after a pain week (draft-model.js lightenWorkout). */
export type Light = 1 | 2;
export type Session = {
  id: string;
  workoutId: string;
  date: string;
  time: string | null;
  status: SessionStatus;
  /** Set by the plan after a hard or pain week: the workout runs with this many sets fewer. Missing = as written. */
  light?: Light;
  /** Set by the plan so the session fills the minutes the user chose: steps added (a set, or a minute of a timed block). Missing = as written. */
  extra?: number;
};
/** The part of a session that changes how its workout runs. */
export type SessionDose = Pick<Session, 'light' | 'extra'>;

export type Profile = {
  goal: Goal;
  /** Sets how far a session can be extended towards `minutes`: beginner up to 3 sets per exercise, others up to 4. */
  experience?: 'beginner' | 'intermediate' | 'advanced';
  daysPerWeek: 2 | 3 | 4 | 5;
  minutes: number;
  equipment: Equipment[];
  avoidRegions: Region[];
};
/** What generateDraft actually used after last week's check-in (draft-model.js adjustFor). */
export type DraftAdjust = { loadAdjust: number; reason: 'pain' | 'hard' | 'easy' | null; minutes: number; daysPerWeek: number };
export type Draft = {
  weekStart: string;
  profile: Profile;
  adjust: DraftAdjust;
  sessions: { workoutId: string; date: string; time: string | null; light?: Light; extra?: number }[];
  /** Sessions wanted that didn't fit: those days of the week are already over, or (restLimited) they would break the rest-day rule. */
  missedDays?: number;
  /** Some sessions were dropped so a beginner never trains more than 2 days in a row (3 for others). */
  restLimited?: boolean;
};
export type DraftOptions = { fromDate?: string; /** HH:MM for every session; null = no set time. */ time?: string | null };

export type MutationResult<T> = { ok: true } & T | { ok: false; reason: string };

/** What the screens use from window.FitLensWorkout (prototype/workout-store.js) plus the draft model. */
export type AppStore = {
  listWorkouts(): Workout[];
  getWorkout(id: string): Workout | null;
  createWorkout(data: { title?: string; items?: Partial<WorkoutItem>[] }): Workout | null;
  updateWorkout(id: string, patch: { title?: string; items?: Partial<WorkoutItem>[] }): Workout | null;
  listExercises(): ExerciseInfo[];
  updateSession(id: string, patch: { date?: string; time?: string | null }): { ok: true; session: Session } | { ok: false; reason: string };
  deleteWorkout(id: string): { ok: boolean; reason?: string; count?: number };
  getWeekSchedule(weekStart: string): Session[];
  listSessions(): Session[];
  getNextSession(now?: Date): Session | null;
  addSession(data: { workoutId: string; date: string; time?: string | null; light?: Light; extra?: number }): { ok: true; session: Session } | { ok: false; reason: string };
  removeSession(id: string): boolean;
  markSessionDone(id: string): Session | null;
  /** Undo of markSessionDone: a done (or skipped) session goes back to planned. null = not found. */
  reopenSession(id: string): Session | null;
  /** replace: remove the target week's planned sessions first (done ones stay). `removed` counts them.
   * fromDate: nothing is copied onto, or removed from, days before it (they are over). */
  copyWeek(from: string, to: string, options?: { replace?: boolean; fromDate?: string }): { ok: true; created: Session[]; skipped: number; removed: number } | { ok: false; reason: string };
  estimateMinutes(w: Pick<Workout, 'items'>): number;
  /** A lighter copy (the workout passed in is not changed): `light` sets fewer in total, timed blocks `light` minutes shorter. */
  lightenWorkout(workout: Workout, light?: Light): Workout;
  /** A copy of the workout as this session runs it: `extra` steps added, then `light` sets taken off. */
  sessionWorkout(workout: Workout, session: SessionDose): Workout;
  weekStartOf(date: string): string | null;
  weekDates(weekStart: string): string[];
  addDays(date: string, n: number): string | null;
  exerciseName(id: string): string;
  todayStr(now?: Date): string;
  /** loadAdjust: Tu's getLoadAdjustForWeek(weekStart), -0.3 … +0.1 (0 = no change). */
  /** options.fromDate: never plan a session before this day (today). */
  generateDraft(profile: Partial<Profile>, weekStart: string, loadAdjust?: number, options?: DraftOptions): Draft | null;
  /** replace: the draft replaces the week's planned sessions in one write; `removed` counts them. */
  applyDraft(draft: Draft, options?: { replace?: boolean }): { ok: boolean; added?: number; skipped?: number; removed?: number; reason?: string };
};

export const REGIONS: Region[] = ['knees', 'back', 'wrists', 'shoulders', 'ankles', 'hips'];
export const GOALS: Goal[] = ['habit', 'strength', 'muscle', 'endurance'];
export const HOME_EQUIPMENT: Equipment[] = ['dumbbells', 'bands', 'mat', 'bench'];
