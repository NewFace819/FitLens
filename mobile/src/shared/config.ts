/**
 * App-wide settings that are not secret (they ship inside the APK).
 * Never put API keys here: the Gemini key lives only on the backend (backend/.env, Vercel project settings).
 */

/**
 * Base URL of the FitLens backend (backend/), without a trailing slash.
 * Empty = AI suggestions are off and Plan uses only the on-device rules.
 * After deploying to Vercel, set this to the production URL, e.g. 'https://fitlens-api.vercel.app'.
 */
export const PLAN_API_URL = '';

/** AI week suggestions per calendar week (Monday start). Keep equal to WEEKLY_PLAN_LIMIT on the backend. */
export const AI_WEEKLY_LIMIT = 3;
