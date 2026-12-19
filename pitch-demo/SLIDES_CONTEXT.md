# FitLens Pitch Demo — Full Slide-by-Slide Context (63 Slides)

> **Overview:** Click-through Android app demo deck for **FitLens** (CSC10014 · Group 01) following one new user, **Linh** (first-year student, total beginner, sore knee), from Day 1 sign-up through building a plan, creating her own workout, quick-starting an exercise, training, checking in with a photo, then fast-forwarding months in (built-in 1-year sample data) for Insights, Recaps, and Wrap-up.

---

## Section: Intro

### Slide 1 / 63 — FitLens . (`#intro`)
- **On-screen text:** CSC10014 · Group 01 FitLens . A personal trainer that lives in your phone. Free for students. Built for Android.
- **Phone / Visual:** Lock screen (Tuesday, December 8 16:45)
- **Author notes:** Introduce the team and the app. Everything on the phone is the real app: screenshots and screen recordings from one device. Today we follow one new user from her first minute.

### Slide 2 / 63 — Most students train alone. (`#problem`)
- **On-screen text:** The problem Most students train alone. Budget A personal trainer doesn't fit a student budget. Beginner Beginners don't know where to start, or whether they're doing it right. Injury Generic plans ignore the knee that hurts. Meet Linh: first-year student, total beginner, a knee that complains.
- **Phone / Visual:** Lock screen (Tuesday, December 8 16:45)
- **Author notes:** Three problems: money, not knowing where to start, and injuries. Linh is our demo user, a beginner with a sore knee.

---

## Section: Sign up

### Slide 3 / 63 — Linh opens FitLens for the first time. (`#welcome`)
- **On-screen text:** Day 1 · 16:45 Linh opens FitLens for the first time. No email, no password. Her data lives on her phone, so getting started is one tap.
- **Phone / Visual:** Real screenshot: n01-welcome.webp | Animated tap cue
- **Author notes:** There is no account server: setting up the profile is the sign-up. Data is stored locally.

### Slide 4 / 63 — It starts with a name. (`#name`)
- **On-screen text:** Sign up It starts with a name. The mascot reacts as she types. From here on, FitLens talks to Linh, not to “user”.
- **Phone / Visual:** Real screenshot: n03-name.webp | Magnified loupe: "Her name" | Animated tap cue
- **Author notes:** The mascot changes expression at each step of onboarding.

### Slide 5 / 63 — Steps from Health Connect. (`#health`)
- **On-screen text:** Permissions, explained first Steps from Health Connect. Before Android asks, FitLens shows exactly what it would read, with example numbers. Linh chooses; “Not now” is always there.
- **Phone / Visual:** Real screenshot: n05-health.webp | Magnified loupe: "What it would read" | Animated tap cue
- **Author notes:** We explain before the system dialog. FitLens only asks to read Steps.

### Slide 6 / 63 — A preview of the nudge, before the permission. (`#nudge`)
- **On-screen text:** Reminders A preview of the nudge, before the permission. She sees the reminder she will get, written with her name, and only then does Android ask. “General fitness information, not medical advice” appears from the first minute.
- **Phone / Visual:** Real screenshot: n09-nudge.webp | Magnified loupe: "Reminder preview" | Animated tap cue
- **Author notes:** Every permission comes with a reason Linh has already seen. Safety disclaimer shown during onboarding.

---

## Section: Plan

### Slide 7 / 63 — Six questions, one week. (`#build`)
- **On-screen text:** Build my week Six questions, one week. Goal, level, sessions, minutes, usual time, equipment. Linh picks: build a habit, 3 × 30 min, 17:00, no equipment.
- **Phone / Visual:** Real screenshot: n12-build.webp | Magnified loupe: "Six questions"
- **Author notes:** Linh answers: build a habit, beginner, 3 sessions, 30 minutes, 17:00, no equipment.

### Slide 8 / 63 — Her knee gets a say. (`#build-avoid`)
- **On-screen text:** Build my week Her knee gets a say. Linh marks Knees as an area to avoid. Every workout that strains them is filtered out on the phone, before any AI sees the list.
- **Phone / Visual:** Real screenshot: n15-build-avoid.webp | Magnified loupe: "Areas to avoid" | Animated tap cue
- **Author notes:** The safety filter runs on-device, before anything is sent to Gemini.

### Slide 9 / 63 — Gemini arranges the week. (`#ai`)
- **On-screen text:** Build my week Gemini arranges the week. The AI only orders workouts that are already safe for her, and explains why. No network? On-device rules build the plan instead.
- **Phone / Visual:** Real screenshot: n16-ai.webp | Magnified loupe: "Why this week" | Animated tap cue
- **Author notes:** Gemini free tier behind our FastAPI service. The AI arranges, it never picks unsafe exercises. Any failure falls back to local rules.

### Slide 10 / 63 — An honest body map. (`#plan`)
- **On-screen text:** Check the plan An honest body map. Darker means more sets this week. Blue areas get no work at all, and the app says so in plain words.
- **Phone / Visual:** Real screenshot: n17-plan.webp | Magnified loupe: "This week works"
- **Author notes:** A light first week, mostly core. Blue means untrained this week; the app is upfront about it.

### Slide 11 / 63 — Day by day, at her time. (`#plan-days`)
- **On-screen text:** Check the plan Day by day, at her time. Three short core sessions at 17:00, rest days in between. Every rest day has a + to add something extra. Her first week is deliberately gentle. So she builds her own workout from the library.
- **Phone / Visual:** Real screenshot: f-02-plan-days.webp | Magnified loupe: "Thursday" | Animated tap cue
- **Author notes:** Scroll down the plan. Point out the + on rest days; we use it in a moment. Tap Workout library.

---

## Section: Own workout

### Slide 12 / 63 — Find your next move. (`#library`)
- **On-screen text:** Workout library Find your next move. Three ways in: a quick single exercise, your own workouts, and ready-made routines.
- **Phone / Visual:** Real screenshot: f-03-library.webp | Magnified loupe: "Name it, create it"
- **Author notes:** The library has: Quick exercise, create your own workout, and routines below.

### Slide 13 / 63 — “Wednesday stretch.” (`#name-playlist`)
- **On-screen text:** Build her own “Wednesday stretch.” Linh names a workout of her own, for the empty Wednesday in her plan.
- **Phone / Visual:** Real screenshot: f-04-name-playlist.webp | Magnified loupe: "Wednesday stretch" | Animated tap cue
- **Author notes:** She types a name and taps Create workout.

### Slide 14 / 63 — An empty workout. (`#create`)
- **On-screen text:** Build her own An empty workout. Zero exercises, about zero minutes. Time to add some.
- **Phone / Visual:** Real screenshot: f-05-create.webp | Magnified loupe: "Empty, for now" | Animated tap cue
- **Author notes:** The new workout starts empty. Tap Add exercise.

### Slide 15 / 63 — 34 exercises. Which are hers? (`#add-ex`)
- **On-screen text:** Add an exercise 34 exercises. Which are hers? Search by name, filter by difficulty, muscle or equipment, or with one chip: Safe for me .
- **Phone / Visual:** Real screenshot: f-06-add-exercise.webp | Magnified loupe: "Search and filters"
- **Author notes:** The add-exercise sheet lists the whole catalog: 34 exercises.

### Slide 16 / 63 — Safe for me + Easy. (`#filter-safe`)
- **On-screen text:** Add an exercise Safe for me + Easy. The knee rule from onboarding applies here too. 15 of 34 exercises are left, all easy and all kind to her knees.
- **Phone / Visual:** Real screenshot: f-07-filter-safe.webp | Magnified loupe: "15 of 34, safe and easy" | Animated tap cue
- **Author notes:** The same avoid-areas setting filters the catalog. Tap How to on Calf Raise.

### Slide 17 / 63 — See it before she tries it. (`#howto`)
- **On-screen text:** How to See it before she tries it. Start and finish positions, the muscles it works, and one plain-language cue: move slowly, stay controlled. Illustrations are credited and licensed (CC BY-SA 4.0).
- **Phone / Visual:** Real screenshot: f-08-howto.webp | Magnified loupe: "How to"
- **Author notes:** Every exercise has a How-to: two illustrations plus a short cue and the safety line.

### Slide 18 / 63 — Two moves, about ten minutes. (`#playlist`)
- **On-screen text:** Build her own Two moves, about ten minutes. Calf Raise and Standing reaches. Sets, reps or a timed hold, and the order: all hers to tweak.
- **Phone / Visual:** Real screenshot: f-10-playlist-list.webp | Magnified loupe: "Sets, reps, order"
- **Author notes:** She adds Calf Raise and Standing reaches (a timed hold, 5 min). Reorder with the arrows, remove if needed.

### Slide 19 / 63 — Wednesday is empty. (`#plan-plus`)
- **On-screen text:** Back to the plan Wednesday is empty. She taps the + on Wednesday's rest day.
- **Phone / Visual:** Real screenshot: f-11-plan-before-add.webp | Magnified loupe: "Wednesday: rest" | Animated tap cue
- **Author notes:** Back in the plan, Wednesday is a rest day. Tap +.

### Slide 20 / 63 — Hers on top. Warnings in red. (`#add-to-day`)
- **On-screen text:** Add a workout Hers on top. Warnings in red. Her own workout comes first. Routines that strain her knees aren't hidden; they carry a clear warning instead.
- **Phone / Visual:** Real screenshot: f-12-add-to-day.webp | Magnified loupe: "Yours first, warnings shown" | Animated tap cue
- **Author notes:** Saved workouts: Wednesday stretch (yours) first. Lower Body and Full Body show “Puts strain on your knees”.

### Slide 21 / 63 — Now Wednesday has a plan. (`#after-add`)
- **On-screen text:** Plan updated Now Wednesday has a plan. Her own workout sits in her week like any other, with the muscles it works tagged.
- **Phone / Visual:** Real screenshot: f-13-after-add.webp | Magnified loupe: "Wed · Wednesday stretch"
- **Author notes:** Wednesday now shows Wednesday stretch with calves and shoulders.

---

## Section: Quick start

### Slide 22 / 63 — Just one exercise, right now. (`#quick-entry`)
- **On-screen text:** Short on time? Just one exercise, right now. Not every session needs a routine. From the plan, Linh opens the Workout library.
- **Phone / Visual:** Real screenshot: f-02-plan-days.webp | Magnified loupe: "Workout library" | Animated tap cue
- **Author notes:** Alternative path: no routine, one exercise. Tap Workout library at the bottom of the plan.

### Slide 23 / 63 — Quick exercise, at the top. (`#quick`)
- **On-screen text:** Workout library Quick exercise, at the top. “Jump straight into one exercise without creating a routine.” One tap on Pick exercise.
- **Phone / Visual:** Real screenshot: f-03-library.webp | Magnified loupe: "Quick exercise" | Animated tap cue
- **Author notes:** Quick exercise is the first card in the library. Tap Pick exercise.

### Slide 24 / 63 — Search the whole catalog. (`#quick-pick`)
- **On-screen text:** Quick exercise Search the whole catalog. The same search and filters as the library, in one sheet: 34 exercises to start from.
- **Phone / Visual:** Real screenshot: f-14-pick-exercise.webp | Magnified loupe: "Search and filter" | Animated tap cue
- **Author notes:** Tap the search box.

### Slide 25 / 63 — “Calf”, and there it is. (`#quick-search`)
- **On-screen text:** Quick exercise “Calf”, and there it is. Calf Raise: 3 × 12–15, no equipment, easy. One tap to pick it.
- **Phone / Visual:** Real screenshot: f-15-quick-search.webp | Magnified loupe: "“Calf” → Calf Raise" | Animated tap cue
- **Author notes:** Type Calf, tap the result.

### Slide 26 / 63 — One confirmation, then go. (`#quick-confirm`)
- **On-screen text:** Quick exercise One confirmation, then go. 3 sets of 12–15, no equipment. Sets and reps can still change once she starts.
- **Phone / Visual:** Real screenshot: f-16-quick-start.webp | Magnified loupe: "Ready to start?" | Animated tap cue
- **Author notes:** Confirm and tap Start workout.

### Slide 27 / 63 — Log a set, tick it off. (`#quick-workout`)
- **On-screen text:** Training Log a set, tick it off. Weight and reps per set, last time's numbers beside them, and “I feel pain” always one tap away.
- **Phone / Visual:** Real screenshot: f-17-quick-workout.webp | Magnified loupe: "Log each set"
- **Author notes:** The workout screen: sets table, timer for this exercise and the total, I feel pain button.

### Slide 28 / 63 — Every way out is a safe one. (`#quick-end`)
- **On-screen text:** Safety Every way out is a safe one. End and save, keep going, or stop because something hurts. Pain changes what FitLens suggests next.
- **Phone / Visual:** Real screenshot: f-18-end-dialog.webp | Magnified loupe: "Every exit is safe"
- **Author notes:** “Stop — I feel pain” ends the session and the next reminder says take it easy. Linh discards this quick try and trains her own workout instead.

---

## Section: Train

### Slide 29 / 63 — Fifteen minutes before, a nudge. (`#reminder`)
- **On-screen text:** Day 2 · 16:45 Fifteen minutes before, a nudge. The reminder she previewed on day one arrives, named after the workout she built herself. Warm, short, never guilt. If she skips, the next nudges stay gentle. If she reported pain, they tell her to take it easy.
- **Phone / Visual:** Lock screen (Wednesday, December 9 16:45 + Notification: "Wednesday stretch in 15 minutes" — "Quick heads-up: Wednesday stretch is up in 15 mins. Grab your water bottle!")
- **Author notes:** Reminders are scheduled from the plan: 15 minutes before each session by default. The text comes from a bank of 240 non-judgmental phrases; pain and missed days get their own tone.

### Slide 30 / 63 — Oh, it's time for Linh's workout. (`#time`)
- **On-screen text:** 17:00 Oh, it's time for Linh's workout. Home already knows: Wednesday stretch is on today's plan. No searching, no menus. She just taps Start.
- **Phone / Visual:** Real screenshot: h-home-today.webp | Magnified loupe: "Today's workout" | Animated tap cue
- **Author notes:** Back on Home at her usual time. Today’s card shows the workout she planned; tap Start.

### Slide 31 / 63 — Exercise 1 of 2: Calf Raise. (`#train-1`)
- **On-screen text:** Guided training Exercise 1 of 2: Calf Raise. What it is, how much, and how long to rest. How-to is one tap away if she forgets the form.
- **Phone / Visual:** Real screenshot: f-20-playlist-workout.webp | Magnified loupe: "Exercise 1 of 2"
- **Author notes:** Header shows progress through the workout: 1 of 2, sets done.

### Slide 32 / 63 — Three sets, ticked. (`#train-sets`)
- **On-screen text:** Guided training Three sets, ticked. 12, 12, then 15 reps. The rest timer starts after every set, and “Up next” shows what's coming.
- **Phone / Visual:** Real screenshot: f-21-playlist-sets.webp | Magnified loupe: "12 · 12 · 15"
- **Author notes:** Sets ticked. Up next: Standing reaches, 1 × 5 min.

### Slide 33 / 63 — Timed moves switch to a clock. (`#train-timed`)
- **On-screen text:** Guided training Timed moves switch to a clock. Standing reaches is a hold, not reps, so the set takes minutes and seconds instead.
- **Phone / Visual:** Real screenshot: f-22-timed.webp | Magnified loupe: "Timed: m:ss" | Animated tap cue
- **Author notes:** Exercise 2 of 2 is time-based. Then Done workout.

---

## Section: Check-in

### Slide 34 / 63 — “A little stronger.” (`#checkin`)
- **On-screen text:** Check-in “A little stronger.” A pause to reflect: the workout, sets and exercises, then one question. How did it feel?
- **Phone / Visual:** Real screenshot: f-24-checkin.webp | Magnified loupe: "Today's little big things"
- **Author notes:** The check-in opens with a summary of what she just did.

### Slide 35 / 63 — Effort 4 of 10: Steady. (`#effort`)
- **On-screen text:** Check-in Effort 4 of 10: Steady. “Your breathing picked up. Still comfortably in control.” Too hard or too easy, and next week's plan adjusts.
- **Phone / Visual:** Real screenshot: f-25-checkin-scroll.webp | Magnified loupe: "Effort 4 / 10"
- **Author notes:** Effort rating 1–10 with a plain description. It feeds next week’s plan.

### Slide 36 / 63 — A photo from her gallery. (`#photo-pick`)
- **On-screen text:** Capture this moment A photo from her gallery. Optional. She can take one, or choose one she already has.
- **Phone / Visual:** Real screenshot: f-25-checkin-scroll.webp | Magnified loupe: "Take or choose a photo" | Animated tap cue
- **Author notes:** Tap Choose photo; the Android photo picker opens and she picks a picture from her library.

### Slide 37 / 63 — Picked, and kept on the phone. (`#photo`)
- **On-screen text:** Capture this moment Picked, and kept on the phone. The photo never leaves the device. At the end of the year it comes back as a memory.
- **Phone / Visual:** Real screenshot: f-26-checkin-photo.webp | Magnified loupe: "Stored on this device only"
- **Author notes:** Photos are stored locally only. They return in the yearly recap.

### Slide 38 / 63 — Rate each move, 1 to 10. (`#rate`)
- **On-screen text:** Anything you'd change? Rate each move, 1 to 10. Calf Raise: 5, just right. Standing reaches: 3, too easy. Next time, the easy one can grow.
- **Phone / Visual:** Real screenshot: f-29-rated.webp | Magnified loupe: "Rate each move"
- **Author notes:** Per-exercise rating: 1 too easy, 5 just right, 10 painful.

### Slide 39 / 63 — A moment well spent. (`#moment`)
- **On-screen text:** Check-in A moment well spent. Steady effort, no discomfort, two exercises rated, photo saved. She can keep it, open the recap, or share it.
- **Phone / Visual:** Real screenshot: f-31-moment.webp | Magnified loupe: "A moment well spent" | Animated tap cue
- **Author notes:** Summary of the check-in. Tap Done.

### Slide 40 / 63 — Level 2: Steady. (`#level-up`)
- **On-screen text:** Home Level 2: Steady. Two sessions in, her avatar levels up. It grows stronger, not bigger. 45 points to Sturdy.
- **Phone / Visual:** Real screenshot: f-32-after.webp | Magnified loupe: "Level 2 · Steady"
- **Author notes:** The avatar levels from Starter to Steady after her first two workouts.

### Slide 41 / 63 — Everything, in one place. (`#history`)
- **On-screen text:** History Everything, in one place. Each session with its time, sets, effort and photo. Tap one to open its recap.
- **Phone / Visual:** Real screenshot: f-33-history.webp | Magnified loupe: "This week"
- **Author notes:** History: Wednesday stretch with the photo thumbnail, and the core session from earlier.

---

## Section: Months in

### Slide 42 / 63 — Showing up adds up. (`#month-home`)
- **On-screen text:** Months in Showing up adds up. Level 2 Steady, week one → Level 6 Peak, the top level From here on the phone runs the app's built-in sample data, a full year of training, so the insights and recaps have something to say.
- **Phone / Visual:** Real screenshot: m-home.webp | Magnified loupe: "Level 6 · Peak" | [Months-in sample data]
- **Author notes:** Be upfront: this is the app’s sample-data build, not Linh’s real history. Same app, same screens.

### Slide 43 / 63 — Remember the blue body map? (`#month-plan`)
- **On-screen text:** The plan grows with her Remember the blue body map? Week one was almost all core. Now nearly every muscle gets work, and only the sides of the belly miss out, and the app says so.
- **Phone / Visual:** Real screenshot: m-plan.webp | Magnified loupe: "This week works" | [Months-in sample data]
- **Author notes:** Compare with the plan slide from day one: mostly blue then, mostly red now.

### Slide 44 / 63 — A rhythm, not a streak to lose. (`#month-rhythm`)
- **On-screen text:** Every week A rhythm, not a streak to lose. A weekly goal of three sessions, with check-ins waiting for anything she hasn't reflected on. Six weeks in a row so far.
- **Phone / Visual:** Real screenshot: m-rhythm.webp | Magnified loupe: "Weekly goal" | [Months-in sample data]
- **Author notes:** Your Rhythm: weekly progress, the pending check-in, weeks in a row, completed weeks below.

### Slide 45 / 63 — Her month in motion. (`#month-history`)
- **On-screen text:** History Her month in motion. Workouts, time, total weight lifted and the rhythm streak, totalled for the month, with every session below.
- **Phone / Visual:** Real screenshot: m-history.webp | Magnified loupe: "Your month in motion" | [Months-in sample data]
- **Author notes:** History header totals December so far.

---

## Section: Insights

### Slide 46 / 63 — The Insights tab. (`#insights`)
- **On-screen text:** Insights The Insights tab. Where her training turns into a picture: the muscle map, her recaps, and short guides on effort and volume.
- **Phone / Visual:** Real screenshot: m-insights.webp | Magnified loupe: "Training focus" | Animated tap cue | [Months-in sample data]
- **Author notes:** Open the Muscle Map.

### Slide 47 / 63 — Where the work went this week. (`#ins-week`)
- **On-screen text:** Muscle map Where the work went this week. Upper body led: 5 sets, triceps and chest doing most of the lifting. Week Month Year
- **Phone / Visual:** Real screen recording: ins-ranges.mp4 (0s–8.5s) | [Months-in sample data]
- **Author notes:** Screen recording. Week range: one session so far.

### Slide 48 / 63 — Over a month, the whole body. (`#ins-month`)
- **On-screen text:** Muscle map Over a month, the whole body. 15 sets across 16 regions. Glutes and quads shared the load. Week Month Year
- **Phone / Visual:** Real screen recording: ins-ranges.mp4 (8.5s–17.5s) | [Months-in sample data]
- **Author notes:** Month range.

### Slide 49 / 63 — Over a year, the balance. (`#ins-year`)
- **On-screen text:** Muscle map Over a year, the balance. 250 sets in 50 sessions. Half upper body, 43% lower, and only 7% core: a clear hint for next year. Week Month Year
- **Phone / Visual:** Real screen recording: ins-ranges.mp4 (17.5s–30.4s) | [Months-in sample data]
- **Author notes:** Year range, then the Balance donut at the bottom.

---

## Section: Recap

### Slide 50 / 63 — Each workout gets a recap. (`#recap-session`)
- **On-screen text:** Recap · every session Each workout gets a recap. Weight lifted, time, sets and effort, then every set she logged. One tap from History or from the check-in.
- **Phone / Visual:** Real screenshot: m-recap-session.webp | Magnified loupe: "Workout recap" | [Months-in sample data]
- **Author notes:** Session recap for Monday’s Upper Body. Effort shows a dash because this one hasn’t been checked in yet.

### Slide 51 / 63 — A month, on one page. (`#recap-month`)
- **On-screen text:** Recap · every month A month, on one page. 19 active days on a photo calendar, then time, energy, strength, distance and climbing, each compared with last year.
- **Phone / Visual:** Real screen recording: recap-month.mp4 (0s–41.4s) | [Months-in sample data]
- **Author notes:** November monthly recap from Insights, scrolled top to bottom.

### Slide 52 / 63 — And once a year, her story. (`#recap-year`)
- **On-screen text:** Recap · the year And once a year, her story. The yearly recap plays like a story she taps through, scene by scene.
- **Phone / Visual:** Real screenshot: m-insights.webp | Magnified loupe: "Linh's Activity Recap" | Animated tap cue | [Months-in sample data]
- **Author notes:** Open the yearly recap card.

### Slide 53 / 63 — It opens on her year. (`#recap-open`)
- **On-screen text:** Year recap It opens on her year. Every photo she kept, month by month, then the days she trained.
- **Phone / Visual:** Real screen recording: recap-yearA.mp4 (2.5s–15s) | [Months-in sample data]
- **Author notes:** Intro: FitLens, months of photos, the days you trained, one activity.

### Slide 54 / 63 — How often she showed up. (`#recap-showing`)
- **On-screen text:** Year recap · 1 / 6 How often she showed up. 188 activities on 173 active days, every session a tile, and her favourite day to train: Tuesday.
- **Phone / Visual:** Real screen recording: recap-yearA.mp4 (15s–36s) | [Months-in sample data]
- **Author notes:** Activities and the busiest weekday.

### Slide 55 / 63 — The numbers behind it. (`#recap-numbers`)
- **On-screen text:** Year recap · 2 / 6 The numbers behind it. 942 km covered, 9,115 m climbed, 167 hours active, 64,273 kcal, and the season she moved most. Each one its own little scene.
- **Phone / Visual:** Real screen recording: recap-yearA.mp4 (36s–78s) | [Months-in sample data]
- **Author notes:** Distance, elevation, minutes, calories, time by season.

### Slide 56 / 63 — “Hi, Linh. What can I help you with?” (`#recap-ask`)
- **On-screen text:** Year recap · 3 / 6 “Hi, Linh. What can I help you with?” Ask FitLens lives inside the recap. She can ask about her own year, like how much she lifted, and Gemini answers from her monthly totals. Photos and notes never leave the phone. The chat says so before she types.
- **Phone / Visual:** Real screen recording: recap-yearA.mp4 (78s–87.5s) | [Months-in sample data]
- **Author notes:** The Ask scene is part of the recap. Only monthly training totals go to Gemini; never photos or notes.

### Slide 57 / 63 — What she trained. (`#recap-training`)
- **On-screen text:** Year recap · 4 / 6 What she trained. 5,210 kg lifted, about three and a half small cars. Her go-to lift, and where her focus went.
- **Phone / Visual:** Real screen recording: recap-yearA.mp4 (87.5s–101s) | [Months-in sample data]
- **Author notes:** Training volume, sets and reps, training focus.

### Slide 58 / 63 — Five moments that made the year. (`#recap-milestones`)
- **On-screen text:** Year recap · 5 / 6 Five moments that made the year. Her first photo memory, a morning walk, the farthest ride, a trail run and the biggest climb, each with her own note.
- **Phone / Visual:** Real screen recording: recap-yearB.mp4 (0s–35.5s) | [Months-in sample data]
- **Author notes:** Milestones, built from check-in photos and notes.

### Slide 59 / 63 — Celebrating a year of memories. (`#recap-memories`)
- **On-screen text:** Year recap · 6 / 6 Celebrating a year of memories. Every check-in photo comes back at once, and the year closes on its number. The recap shown uses the app's sample photos.
- **Phone / Visual:** Real screen recording: recap-yearB.mp4 (35s–51s) | [Months-in sample data]
- **Author notes:** Closing gallery, 26, FitLens.

---

## Section: Wrap-up

### Slide 60 / 63 — Day one, month one, year one. (`#flow`)
- **On-screen text:** The journey Day one, month one, year one.
- **Phone / Visual:** Full-width slide (no phone)
- **Author notes:** Recap the journey. Click any screen to jump back to that step during questions.

### Slide 61 / 63 — Free tools, on-device first. (`#tech`)
- **On-screen text:** How it's built Free tools, on-device first. React Native, Android TypeScript app; each feature is a unit-tested module with one owner. Safety on the phone Areas to avoid filter workouts and exercises before any AI is involved. Health Connect + GPS Steps, distance and outdoor routes from Android itself. FastAPI + Gemini free tier Arranges the week and answers recap questions from monthly totals. Rules as a fallback If the server fails, on-device rules build the plan instead. Local-first data History, check-ins and photos stay on the phone.
- **Phone / Visual:** Full-width slide (no phone)
- **Author notes:** All free tiers. The AI arranges, the rules keep it safe.

### Slide 62 / 63 — One term, five people, a real workflow. (`#numbers`)
- **On-screen text:** Built like a real project One term, five people, a real workflow. 110 pull requests merged into main 702 unit tests, all passing 16 feature modules, one owner each $0 spent: free tiers only Features land as small pull requests with their own tests, and a pre-commit hook keeps API keys out of the repo.
- **Phone / Visual:** Full-width slide (no phone)
- **Author notes:** Numbers from the repository on the day of the demo. Features land as pull requests, each with tests.

### Slide 63 / 63 — FitLens . (`#end`)
- **On-screen text:** CSC10014 · Group 01 FitLens . Fitness for everyone. Thank you. Questions?
- **Phone / Visual:** Real screenshot: f-32-after.webp
- **Author notes:** Thank the audience. Use the chips at the bottom to jump back to any part.

