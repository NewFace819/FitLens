# FitLens

> **Living document.** The concept, scope and stack are still moving fast. Treat everything below as current direction, not a spec. When something here conflicts with the code or with what the team says in the conversation, trust the code / the team and suggest updating this file.

## What it is

FitLens is a mobile app that acts as an **AI virtual personal trainer**. The goal is to do what a real PT does, at an "OK" level, for students and young people who can't afford or don't have access to one.

Out of scope (dropped by the team on 2026-11-14): **nutrition/meal guidance** and **chat with the trainer**. Don't build or re-add them without asking.

Current core ideas (any of these may change):

- **Camera-based coaching** – the user exercises in front of the phone camera; the app gives feedback on form/reps.
- **Personalized training plan** – workout schedule adapted to the user's goals, level and progress.
- **Reminders & accountability** – nudges to keep the user on schedule.
- **Growing avatar** – a virtual avatar representing the user that gets stronger (not bigger) as they keep training.

## Context

- University team project (course CSC10014, Group_01), 5 members.
- Graded mainly on **completion** and **creativity**; we also want the workflow to feel like a real industry project (clean repo, reviews, docs).
- Milestones: **Proposal & PoC** around week 5, **MVP** at end of term.

## Constraints

- **Free AI APIs / free tiers only** – no paid services.
- Small team, one term → prefer simple, working solutions over ambitious ones.
- Fitness advice must stay general and safe; never present output as medical advice.

## Tech stack

- **Mobile:** React Native 0.88 CLI + TypeScript, **Android only** (decided 2026-11-14). No iOS. React Navigation (native stack), AsyncStorage, react-native-svg; Jest for tests. Notification library not chosen yet.
- **Backend (target):** FastAPI; DB Supabase PostgreSQL; local cache SQLite; on-device pose estimation with MediaPipe (integration approach on React Native not chosen yet). See `docs/ARCHITECTURE_LITE.md`.
- **App language:** English.
- **LLM (PoC):** Google Gemini API free tier, `gemini-3.8-flash` (see `poc/plan_generator/`). Free-tier prompts may be used by Google to improve its products, so never send real personal data on the free tier.

## Repo layout

- `mobile/` – React Native app. `src/shared/` (storage, dates, ids, routes, seed), `src/modules/<module>/` (pure TS, one owner each, unit-tested), `src/screens/` (thin screens), `src/ui/`. Run `npm test` and `npx tsc --noEmit` there. Details in `mobile/README.md`.
- `prototype/` – interactive HTML/CSS/JS UI prototype (reference for the mobile screens).
- `poc/plan_generator/` – Gemini weekly-plan PoC (CLI).
- `backend/` – FastAPI service. So far one endpoint, `POST /v1/plan`: Gemini arranges a week from workouts the app already filtered as safe; the app falls back to its on-device rules on any failure. Deployed on Vercel (Hobby, Root Directory `backend`, see `backend/vercel.json`). Run `pytest` there. Details in `backend/README.md`.
- `docs/` – architecture, use cases, slides; `docs/PROJECT_STATE.md` is the current status and task list; `docs/design/` holds module designs.
- `design/ui-snapshots/` – tagged UI screenshots.

## How to work in this repo

- Ask before making large architectural decisions; many things are not settled.
- Keep changes small and focused; explain the "why" in commit/PR descriptions.
- Secrets go only in gitignored `.env` files (with a committed `.env.example` template); never hardcode keys. The `.githooks/pre-commit` hook enforces this once enabled with `git config core.hooksPath .githooks`.
- If a feature described above doesn't exist yet, don't assume its design – ask or propose options.
