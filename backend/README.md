# FitLens Backend

A small FastAPI service with one job for now: ask **Gemini** (free tier) to arrange a safe weekly plan for the **Plan → Build my week** screen.

## How it fits

```
App (Plan screen)
  1. builds a week on the phone with the rules (prototype/draft-model.js)  → shown at once, works offline
  2. sends the safe workouts + a coarse profile to POST /v1/plan
Backend
  3. filters the workouts again (equipment, areas to avoid)
  4. asks Gemini to pick days and workouts and explain why
  5. checks every answer: known workout IDs only, right number of days, Mon–Sun, no repeats
App
  6. checks the answer again and swaps in the AI week with a short summary
     any failure (offline, slow, 429/503, bad answer) → keeps the on-device week
```

The rules decide what is safe. Gemini only chooses among safe options and writes the explanation.

**Privacy:** requests refuse unknown fields, so no name, email or free text can be sent. Only goal, experience, numbers, enum lists and workout names reach Gemini. Free-tier prompts may be used by Google to improve its products.

**Safety:** every workout is filtered on the phone, again on the server, and every answer is checked on both sides. Gemini is told it gives general fitness guidance only, never medical advice.

## API

| Method | Path | Notes |
|---|---|---|
| GET | `/health` | `{"ok": true, "llm": true}` (`llm` is false when no key is set) |
| POST | `/v1/plan` | Body and response in `app/schemas.py`. Interactive docs at `/docs` |

Errors (the app treats all of them as "keep the on-device week"): `422` bad input or `week_start` not a Monday, `429` rate limit (6 per minute per IP) or `"weekly_limit"`, `502` the answer failed the checks, `503` Gemini busy, daily budget spent, or no key set.

### Limits

| Limit | Default | Setting |
|---|---|---|
| AI weeks per app install per calendar week (Monday start, Vietnam time). Only valid answers count. | 3 | `WEEKLY_PLAN_LIMIT` (keep equal to `AI_WEEKLY_LIMIT` in `mobile/src/shared/config.ts`) |
| Gemini calls for the whole server per day. Every attempt counts. | 500 | `DAILY_LLM_LIMIT` |
| Requests per minute per IP | 6 | `RATE_LIMIT_PER_MINUTE` |

The app sends an anonymous random install id (`X-FitLens-Install`, no device or personal data) and keeps its own count, so it can show "AI suggestions left this week: 2 of 3" and skip the call when none are left. On Vercel the server's counts live in the memory of one function instance, so they are best-effort (requests can land on another instance, and instances are recycled). The app's own count is what normal users hit. Once accounts and a database exist (Supabase), move the counts to a table keyed by user id. On the Gemini free tier there is no bill to protect, only the free quota.

Model choice: `GEMINI_MODEL` first, then each model in `GEMINI_FALLBACK_MODELS`. The free tier often answers 503 for the bigger model, so the lighter fallback keeps suggestions working.

## Run locally

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate            # macOS/Linux: source .venv/bin/activate
pip install -r requirements-dev.txt
copy .env.example .env            # then paste your key from https://aistudio.google.com/apikey
uvicorn app.main:app --reload --port 8000
pytest                            # tests use a fake Gemini, no key or network needed
```

To try it from a phone on the same Wi-Fi, run `uvicorn app.main:app --host 0.0.0.0 --port 8000` and set `PLAN_API_URL` in `mobile/src/shared/config.ts` to `http://<your-laptop-ip>:8000`. (Android blocks plain `http` in release builds; use the Vercel `https` URL for the APK.)

## Deploy on Vercel (Hobby, free)

Vercel finds the FastAPI `app` in `app/main.py` by itself; `vercel.json` only raises the time limit to 60 s and leaves tests out of the bundle. `.python-version` pins Python 3.12.

1. Vercel dashboard → **Add New → Project** → import this GitHub repository.
2. Set **Root Directory** to `backend`. Leave the framework and build settings as detected.
3. Under **Environment Variables**, add `GEMINI_API_KEY` (and optionally `GEMINI_MODEL`, `GEMINI_FALLBACK_MODELS`, `WEEKLY_PLAN_LIMIT`, `DAILY_LLM_LIMIT`, `RATE_LIMIT_PER_MINUTE`; defaults are in `.env.example`). The key stays in Vercel, never in the repo.
4. Deploy, then open `https://<project>.vercel.app/health` and check `"llm": true`. Use the **production** domain: preview deployments may be behind Vercel's login.
5. Put that URL in `mobile/src/shared/config.ts` (`PLAN_API_URL`), commit, and let CI build the APK.

Every push to `main` that touches `backend/` redeploys it. There is no always-on server to wake: a cold function starts in seconds, not a minute like a sleeping free container.

## Not here yet

Accounts (JWT), Supabase, syncing history, and the pain-report safety router from `docs/ARCHITECTURE_LITE.md`. Add them as new routers next to `/v1/plan`.
