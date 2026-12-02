# Ask FitLens backend

The Android debug app uses a private preview running on your computer. In a terminal at the repository root, use Node.js 22.11 or newer.

1. Create a key in [Google AI Studio](https://aistudio.google.com/apikey). Create or select your team's Google Cloud project as appropriate.
2. Copy `backend/.env.example` to `backend/.env` if the file is missing. Paste the key after `GEMINI_API_KEY=` in `backend/.env`. Git ignores this file.
3. Start the backend with `node backend/server.mjs`. Keep the terminal open. Restart the process after editing the environment file.
4. Run `adb reverse tcp:8787 tcp:8787` from another terminal. If ADB lists multiple transports, specify the phone with `adb -s <device-id> reverse tcp:8787 tcp:8787`.
5. Open Ask FitLens and ask an open-ended question such as “What are three ways to make a training habit stick?” Accept the in-app sharing prompt. The reply displays a Gemini credit after the first successful request.

`GET http://127.0.0.1:8787/health` reports whether the key is configured and whether training totals are enabled. A successful answer confirms the key and model work with Google. The existing `gradient 6s compare` shortcut runs on the phone.

## Data

The preview defaults to sending the submitted question and up to three previous successful Gemini exchanges, after in-chat consent. Leave personal and sensitive information out of free-tier prompts. Local photo and quick-stat requests stay on the device.

If the project's Cloud Billing account is active and users have permission to share their data, set `FITLENS_ALLOW_TRAINING_CONTEXT=true` on the backend to offer monthly totals after separate in-chat consent. The allowlist includes month, workout and session counts, active days, time trained and running distance. Photos, local paths, account details, notes and individual workout records are outside that allowlist. Keep training context disabled on unpaid services. [Gemini data terms](https://aistudio.google.com/docs/terms)

The preview listens only on `127.0.0.1` and the Android release build has no preview endpoint. Public deployment would need HTTPS and authenticated users, with rate limits shared across backend instances.

## When requests pile up

The backend defaults to two concurrent requests and twelve Gemini attempts per rolling minute. Additional requests receive a busy or rate-limit response. A backend request has a 20-second deadline. The backend retries certain transient upstream failures once with a short delay and honors Gemini's retry timing on rate limits. The app shows the wait time and lets you retry the same message. Closing the chat cancels its pending request.

Use `FITLENS_MAX_REQUESTS_PER_MINUTE` to fit your project's actual model quota. Gemini quotas apply per Google Cloud project. [Gemini rate limits](https://aistudio.google.com/docs/rate-limits)

Run `node --test backend/ask-fitlens.test.mjs` to exercise the backend using test responses without a real key.
