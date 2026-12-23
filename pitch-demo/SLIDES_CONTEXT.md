# FitLens Pitch Demo — Full Slide-by-Slide Context (78 Slides)

> **Overview:** Click-through Android app demo deck for **FitLens** (CSC10014 · Group 01) following one new user, **Linh** (first-year student, total beginner, sore knee), from Day 1 sign-up through building a plan, creating her own workout, quick-starting an exercise, training, checking in with a photo, then fast-forwarding months in (built-in 1-year sample data) for Insights, Recaps, and Wrap-up.

---

## Section: Intro

### Slide 1 / 78 — FitLens . (`#intro`)
- **On-screen text:** CSC10014 · Group 01 FitLens . A personal trainer that lives in your phone. Free for students. Built for Android.
- **Phone / Visual:** Full-width slide (no phone)
- **Author notes:** Opening title with the FitLens avatar. Next click plays our product film.

### Slide 2 / 78 — intro-film (`#intro-film`)
- **On-screen text:** 
- **Phone / Visual:** Full-width slide (no phone)
- **Author notes:** Product film (FitLens V36 Audio03). Plays automatically with sound; press Space or Right arrow when ready to continue.

### Slide 3 / 78 — From film to the real app. (`#intro-start`)
- **On-screen text:** Live product walkthrough From film to the real app. Everything you are about to see on the phone is real—captured from one Android device.
- **Phone / Visual:** Full-width slide (no phone)
- **Author notes:** Bridge back with the FitLens avatar before starting Linh’s live walkthrough.

### Slide 4 / 78 — Most students train alone. (`#problem`)
- **On-screen text:** The problem Most students train alone. Budget A personal trainer doesn't fit a student budget. Beginner Beginners don't know where to start, or whether they're doing it right. Injury Generic plans ignore the knee that hurts. Meet Linh: first-year student, total beginner, a knee that complains.
- **Phone / Visual:** Lock screen (Tuesday, December 8 16:45)
- **Author notes:** Three problems: money, not knowing where to start, and injuries. Linh is our demo user, a beginner with a sore knee.

---

## Section: Sign up

### Slide 5 / 78 — Linh opens FitLens for the first time. (`#welcome`)
- **On-screen text:** Day 1 · 16:45 Linh opens FitLens for the first time. No email, no password. Her data lives on her phone, so getting started is one tap.
- **Phone / Visual:** Real screenshot: n01-welcome.webp | Animated tap cue
- **Author notes:** There is no account server: setting up the profile is the sign-up. Data is stored locally.

### Slide 6 / 78 — It starts with a name. (`#name`)
- **On-screen text:** Sign up It starts with a name. The mascot reacts as she types. From here on, FitLens talks to Linh, not to “user”.
- **Phone / Visual:** Real screenshot: n03-name.webp | Magnified loupe: "Her name" | Animated tap cue
- **Author notes:** The mascot changes expression at each step of onboarding.

### Slide 7 / 78 — Steps, height and weight—on her terms. (`#health`)
- **On-screen text:** Health & body profile Steps, height and weight—on her terms. Linh can connect Health Connect or enter optional height, weight, sex and birth year for accurate calorie, distance and muscle-map estimates. Every field stays optional and local.
- **Phone / Visual:** Real screenshot: n05-health.webp | Magnified loupe: "Health Connect & body profile" | Animated tap cue
- **Author notes:** Updated onboarding: Health Connect plus optional Body profile (sex, birth year, height, weight) for calorie/distance estimates. All fields are optional. Tap Continue.

### Slide 8 / 78 — A preview of the nudge, before the permission. (`#nudge`)
- **On-screen text:** Reminders A preview of the nudge, before the permission. She sees the reminder she will get, written with her name, and only then does Android ask. “General fitness information, not medical advice” appears from the first minute.
- **Phone / Visual:** Real screenshot: n09-nudge.webp | Magnified loupe: "Reminder preview" | Animated tap cue
- **Author notes:** Every permission comes with a reason Linh has already seen. Safety disclaimer shown during onboarding.

---

## Section: Plan

### Slide 9 / 78 — Her home screen, ready to start. (`#home-day1`)
- **On-screen text:** Home · Day 1 Her home screen, ready to start. Onboarding lands Linh on Home first: her Level 1 Starter mascot, this week's calendar, and nothing planned yet. She scrolls down to see what lives here.
- **Phone / Visual:** Real screenshot: n11-home-empty.webp | Magnified loupe: "Level 1 · Starter"
- **Author notes:** Onboarding lands on Home first, not straight into a form. Point out Level 1 Starter and the empty week, then scroll down.

### Slide 10 / 78 — Everything she needs, at a glance. (`#home-day1-activity`)
- **On-screen text:** Home · Day 1 Everything she needs, at a glance. Today's activity tracks Steps, Workout Time and Sets completed, with quick shortcuts to Log activity and Camera practice right below. Ready to start, she taps Plan your week.
- **Phone / Visual:** Real screenshot: n11-home-scroll.webp | Magnified loupe: "Today's activity" | Animated tap cue
- **Author notes:** Scrolled down on Home: show Steps, Workout Time, Sets completed, Log activity and Camera practice, then tap Plan your week.

### Slide 11 / 78 — Six questions, one week. (`#build`)
- **On-screen text:** Build my week Six questions, one week. Goal, level, sessions, minutes, usual time, equipment. Linh picks: build a habit, 3 × 30 min, 17:00, no equipment.
- **Phone / Visual:** Real screenshot: n12-build.webp | Magnified loupe: "Six questions"
- **Author notes:** Linh answers: build a habit, beginner, 3 sessions, 30 minutes, 17:00, no equipment.

### Slide 12 / 78 — Her knee gets a say. (`#build-avoid`)
- **On-screen text:** Build my week Her knee gets a say. Linh marks Knees as an area to avoid. Every workout that strains them is filtered out on the phone, before any AI sees the list.
- **Phone / Visual:** Real screenshot: n15-build-avoid.webp | Magnified loupe: "Areas to avoid" | Animated tap cue
- **Author notes:** The safety filter runs on-device, before anything is sent to Gemini.

### Slide 13 / 78 — Gemini arranges the week. (`#ai`)
- **On-screen text:** Build my week Gemini arranges the week. The AI only orders workouts that are already safe for her, and explains why. No network? On-device rules build the plan instead.
- **Phone / Visual:** Real screenshot: n16-ai.webp | Magnified loupe: "Why this week" | Animated tap cue
- **Author notes:** Gemini free tier behind our FastAPI service. The AI arranges, it never picks unsafe exercises. Any failure falls back to local rules.

### Slide 14 / 78 — An honest body map. (`#plan`)
- **On-screen text:** Check the plan An honest body map. Darker means more sets this week. Blue areas get no work at all, and the app says so in plain words.
- **Phone / Visual:** Real screenshot: n17-plan.webp | Magnified loupe: "This week works"
- **Author notes:** A light first week, mostly core. Blue means untrained this week; the app is upfront about it.

### Slide 15 / 78 — Day by day, at her time. (`#plan-days`)
- **On-screen text:** Check the plan Day by day, at her time. Three short core sessions at 17:00, rest days in between. Every rest day has a + to add something extra. Her first week is deliberately gentle. So she builds her own workout from the library.
- **Phone / Visual:** Real screenshot: f-02-plan-days.webp | Magnified loupe: "Thursday" | Animated tap cue
- **Author notes:** Scroll down the plan. Point out the + on rest days; we use it in a moment. Tap Workout library.

---

## Section: Own workout

### Slide 16 / 78 — Find your next move. (`#library`)
- **On-screen text:** Workout library Find your next move. Three ways in: a quick single exercise, your own workouts, and ready-made routines.
- **Phone / Visual:** Real screenshot: f-03-library.webp | Magnified loupe: "Name it, create it"
- **Author notes:** The library has: Quick exercise, create your own workout, and routines below.

### Slide 17 / 78 — “Wednesday stretch.” (`#name-playlist`)
- **On-screen text:** Build her own “Wednesday stretch.” Linh names a workout of her own, for the empty Wednesday in her plan.
- **Phone / Visual:** Real screenshot: f-04-name-playlist.webp | Magnified loupe: "Wednesday stretch" | Animated tap cue
- **Author notes:** She types a name and taps Create workout.

### Slide 18 / 78 — An empty workout. (`#create`)
- **On-screen text:** Build her own An empty workout. Zero exercises, about zero minutes. Time to add some.
- **Phone / Visual:** Real screenshot: f-05-create.webp | Magnified loupe: "Empty, for now" | Animated tap cue
- **Author notes:** The new workout starts empty. Tap Add exercise.

### Slide 19 / 78 — 34 exercises. Which are hers? (`#add-ex`)
- **On-screen text:** Add an exercise 34 exercises. Which are hers? Search by name, filter by difficulty, muscle or equipment, or with one chip: Safe for me .
- **Phone / Visual:** Real screenshot: f-06-add-exercise.webp | Magnified loupe: "Search and filters"
- **Author notes:** The add-exercise sheet lists the whole catalog: 34 exercises.

### Slide 20 / 78 — Safe for me + Easy. (`#filter-safe`)
- **On-screen text:** Add an exercise Safe for me + Easy. The knee rule from onboarding applies here too. 15 of 34 exercises are left, all easy and all kind to her knees.
- **Phone / Visual:** Real screenshot: f-07-filter-safe.webp | Magnified loupe: "15 of 34, safe and easy" | Animated tap cue
- **Author notes:** The same avoid-areas setting filters the catalog. Tap How to on Calf Raise.

### Slide 21 / 78 — See it before she tries it. (`#howto`)
- **On-screen text:** How to See it before she tries it. Start and finish positions, the muscles it works, and one plain-language cue: move slowly, stay controlled. Illustrations are credited and licensed (CC BY-SA 4.0).
- **Phone / Visual:** Real screenshot: f-08-howto.webp | Magnified loupe: "How to" | Animated tap cue
- **Author notes:** Every exercise has a How-to: two illustrations plus a short cue and the safety line. Tap Close to return to the exercise list.

### Slide 22 / 78 — One tap adds it. (`#pick-calf`)
- **On-screen text:** Add an exercise One tap adds it. Now she knows the form. Back in the filtered list, Linh taps Calf Raise to add it to Wednesday stretch.
- **Phone / Visual:** Real screenshot: f-07-filter-safe.webp | Magnified loupe: "Tap Calf Raise to add" | Animated tap cue
- **Author notes:** Back on the Add an exercise sheet after closing How-to. Tap Calf Raise to add it to the workout.

### Slide 23 / 78 — Calf Raise added. (`#added-1`)
- **On-screen text:** Build her own Calf Raise added. Sets, reps and order controls appear immediately. She taps Add exercise once more to add a second move.
- **Phone / Visual:** Real screenshot: f-09-added1.webp | Magnified loupe: "Calf Raise added" | Animated tap cue
- **Author notes:** Calf Raise is now in Wednesday stretch (1 exercise · about 5 min). Tap Add exercise to add a second move.

### Slide 24 / 78 — Two moves, about ten minutes. (`#playlist`)
- **On-screen text:** Build her own Two moves, about ten minutes. Calf Raise and Standing reaches. Sets, reps or a timed hold, and the order: all hers to tweak.
- **Phone / Visual:** Real screenshot: f-10-playlist-list.webp | Magnified loupe: "Sets, reps, order" | Animated tap cue
- **Author notes:** She adds Calf Raise and Standing reaches (a timed hold, 5 min). Tap Back to return to her weekly plan.

### Slide 25 / 78 — Wednesday is empty. (`#plan-plus`)
- **On-screen text:** Back to the plan Wednesday is empty. She taps the + on Wednesday's rest day.
- **Phone / Visual:** Real screenshot: f-11-plan-before-add.webp | Magnified loupe: "Wednesday: rest" | Animated tap cue
- **Author notes:** Back in the plan, Wednesday is a rest day. Tap +.

### Slide 26 / 78 — Hers on top. Warnings in red. (`#add-to-day`)
- **On-screen text:** Add a workout Hers on top. Warnings in red. Her own workout comes first. Routines that strain her knees aren't hidden; they carry a clear warning instead.
- **Phone / Visual:** Real screenshot: f-12-add-to-day.webp | Magnified loupe: "Yours first, warnings shown" | Animated tap cue
- **Author notes:** Saved workouts: Wednesday stretch (yours) first. Lower Body and Full Body show “Puts strain on your knees”.

### Slide 27 / 78 — Now Wednesday has a plan. (`#after-add`)
- **On-screen text:** Plan updated Now Wednesday has a plan. Her own workout sits in her week like any other, with the muscles it works tagged.
- **Phone / Visual:** Real screenshot: f-13-after-add.webp | Magnified loupe: "Wed · Wednesday stretch"
- **Author notes:** Wednesday now shows Wednesday stretch with calves and shoulders. Next we scroll down to the Workout library for a quick 1-exercise demo.

---

## Section: Quick start

### Slide 28 / 78 — Just one exercise, right now. (`#quick-entry`)
- **On-screen text:** Short on time? Just one exercise, right now. Not every session needs a routine. Scrolling to the bottom of her plan, Linh taps Workout library.
- **Phone / Visual:** Real screenshot: f-02-plan-days.webp | Magnified loupe: "Workout library" | Animated tap cue
- **Author notes:** Alternative path: no routine, one exercise. Tap Workout library at the bottom of the plan.

### Slide 29 / 78 — Quick exercise, at the top. (`#quick`)
- **On-screen text:** Workout library Quick exercise, at the top. “Jump straight into one exercise without creating a routine.” One tap on Pick exercise.
- **Phone / Visual:** Real screenshot: f-03-library.webp | Magnified loupe: "Quick exercise" | Animated tap cue
- **Author notes:** Quick exercise is the first card in the library. Tap Pick exercise.

### Slide 30 / 78 — Search the whole catalog. (`#quick-pick`)
- **On-screen text:** Quick exercise Search the whole catalog. The same search and filters as the library, in one sheet: 34 exercises to start from.
- **Phone / Visual:** Real screenshot: f-14-pick-exercise.webp | Magnified loupe: "Search and filter" | Animated tap cue
- **Author notes:** Tap the search box.

### Slide 31 / 78 — “Calf”, and there it is. (`#quick-search`)
- **On-screen text:** Quick exercise “Calf”, and there it is. Calf Raise: 3 × 12–15, no equipment, easy. One tap to pick it.
- **Phone / Visual:** Real screenshot: f-15-quick-search.webp | Magnified loupe: "“Calf” → Calf Raise" | Animated tap cue
- **Author notes:** Type Calf, tap the result.

### Slide 32 / 78 — One confirmation, then go. (`#quick-confirm`)
- **On-screen text:** Quick exercise One confirmation, then go. 3 sets of 12–15, no equipment. Sets and reps can still change once she starts.
- **Phone / Visual:** Real screenshot: f-16-quick-start.webp | Magnified loupe: "Ready to start?" | Animated tap cue
- **Author notes:** Confirm and tap Start workout.

### Slide 33 / 78 — Log a set, tick it off. (`#quick-workout`)
- **On-screen text:** Training Log a set, tick it off. Weight and reps per set, last time's numbers beside them, and “I feel pain” always one tap away.
- **Phone / Visual:** Real screenshot: f-17-quick-workout.webp | Magnified loupe: "Log each set" | Animated tap cue
- **Author notes:** The workout screen: sets table, timers, and I feel pain button. Tap I feel pain to see how FitLens protects her.

### Slide 34 / 78 — Every way out is a safe one. (`#quick-end`)
- **On-screen text:** Safety Every way out is a safe one. End and save, keep going, or stop because something hurts. Linh taps “Stop — I feel pain”.
- **Phone / Visual:** Real screenshot: f-18-end-dialog.webp | Magnified loupe: "Every exit is safe" | Animated tap cue
- **Author notes:** Tapping “Stop — I feel pain” ends the session safely and takes her straight into Check-in so she can note what hurt.

### Slide 35 / 78 — Stopping for pain leads to Check-in. (`#quick-pain-checkin`)
- **On-screen text:** Pain check-in Stopping for pain leads to Check-in. FitLens asks what felt uncomfortable so her next plan and reminders automatically ease off. She taps Finish check-in.
- **Phone / Visual:** Real screenshot: n27-checkin-body.webp | Magnified loupe: "Report discomfort" | Animated tap cue
- **Author notes:** Every pain-stop routes cleanly into Check-in — never an abrupt exit. Tap Finish check-in to wrap up Day 1.

---

## Section: Train

### Slide 36 / 78 — She puts the phone down. (`#day1-lock`)
- **On-screen text:** End of Day 1 She puts the phone down. Everything is saved on her device. Next day, fifteen minutes before her custom workout, her phone wakes up.
- **Phone / Visual:** Full-width slide (no phone)
- **Author notes:** Clear visual pause: Linh locks her phone at the end of Day 1. Next click wakes the lock screen on Day 2 with her reminder.

### Slide 37 / 78 — Fifteen minutes before, a nudge. (`#reminder`)
- **On-screen text:** Day 2 · 16:45 Fifteen minutes before, a nudge. The reminder she previewed on day one arrives, named after the workout she built herself. She taps the notification. If she skips, the next nudges stay gentle. If she reported pain, they tell her to take it easy.
- **Phone / Visual:** Lock screen (Wednesday, December 9 16:45 + Notification: "Wednesday stretch in 15 minutes" — "Quick heads-up: Wednesday stretch is up in 15 mins. Grab your water bottle!") | Animated tap cue
- **Author notes:** Reminders are scheduled from the plan: 15 minutes before each session. Tap the notification to jump straight into Home.

### Slide 38 / 78 — Oh, it's time for Linh's workout. (`#time`)
- **On-screen text:** 17:00 Oh, it's time for Linh's workout. Home already knows: Wednesday stretch is on today's plan. No searching, no menus. She just taps Start.
- **Phone / Visual:** Real screenshot: h-home-today.webp | Magnified loupe: "Today's workout" | Animated tap cue
- **Author notes:** Back on Home at her usual time. Today’s card shows the workout she planned; tap Start.

### Slide 39 / 78 — Exercise 1: Glute bridge, with Camera. (`#train-camera`)
- **On-screen text:** Guided training · Camera Exercise 1: Glute bridge, with Camera. For camera-supported moves, a Camera chip sits right inside each set—so Linh can count reps hands-free instead of typing. She taps Camera on set 1.
- **Phone / Visual:** Real screenshot: c-workout-cam.webp | Magnified loupe: "Camera rep counter" | Animated tap cue
- **Author notes:** Exercise 1 is camera-supported (Glute bridge). Point out the Camera chip on Set 1 and tap it to launch on-device rep counting.

### Slide 40 / 78 — Live pose tracking, zero cloud. (`#train-camera-live`)
- **On-screen text:** On-device camera Live pose tracking, zero cloud. MediaPipe tracks her joints right on the phone, reads her hip angle in real time, gives plain cues (“Lift your hips”), and counts every rep automatically. Video stays in RAM and is never saved. Tap Done · 4 reps.
- **Phone / Visual:** Real screenshot: c-live.webp | Magnified loupe: "Hip angle 105° · auto-counting" | Animated tap cue
- **Author notes:** Live on-device pose detection (MediaPipe) running on Android. Tapping Done returns straight to the set table.

### Slide 41 / 78 — Back to the set table, reps already filled. (`#train-camera-done`)
- **On-screen text:** Guided training · Reps saved Back to the set table, reps already filled. Camera hands the count right back: Set 1 is automatically filled with 4 reps and ticked off—no manual typing. She taps Done exercise to move on.
- **Phone / Visual:** Real screenshot: c-workout-cam-done.webp | Magnified loupe: "Auto-filled: 4 reps ✓" | Animated tap cue
- **Author notes:** After Camera finishes, FitLens returns to the workout screen with Set 1 auto-filled (4 reps) and ticked. Tap Done exercise.

### Slide 42 / 78 — Exercise 2: log reps by hand. (`#train-manual`)
- **On-screen text:** Guided training · Manual reps Exercise 2: log reps by hand. For moves without the camera—like Calf Raise—Linh simply enters her reps (12, 12, 15) and ticks each set off. The rest timer starts automatically after every set. Tap Done to check in.
- **Phone / Visual:** Real screenshot: f-21-playlist-sets.webp | Magnified loupe: "Manual reps: 12 · 12 · 15" | Animated tap cue
- **Author notes:** Exercise 2 shows standard manual rep entry (12 · 12 · 15) with set ticks and rest timer. Tap Done to open Check-in.

---

## Section: Check-in

### Slide 43 / 78 — “A little stronger.” (`#checkin`)
- **On-screen text:** Check-in “A little stronger.” A pause to reflect: the workout, sets and exercises, then one question. How did it feel?
- **Phone / Visual:** Real screenshot: f-24-checkin.webp | Magnified loupe: "Today's little big things"
- **Author notes:** The check-in opens with a summary of what she just did.

### Slide 44 / 78 — Effort 4 of 10: Steady. (`#effort`)
- **On-screen text:** Check-in Effort 4 of 10: Steady. “Your breathing picked up. Still comfortably in control.” Too hard or too easy, and next week's plan adjusts.
- **Phone / Visual:** Real screenshot: f-25-checkin-scroll.webp | Magnified loupe: "Effort 4 / 10"
- **Author notes:** Effort rating 1–10 with a plain description. It feeds next week’s plan.

### Slide 45 / 78 — A photo from her gallery. (`#photo-pick`)
- **On-screen text:** Capture this moment A photo from her gallery. Optional. She can take one, or choose one she already has.
- **Phone / Visual:** Real screenshot: f-25-checkin-scroll.webp | Magnified loupe: "Take or choose a photo" | Animated tap cue
- **Author notes:** Tap Choose photo; the Android photo picker opens and she picks a picture from her library.

### Slide 46 / 78 — Picked, and kept on the phone. (`#photo`)
- **On-screen text:** Capture this moment Picked, and kept on the phone. The photo never leaves the device. At the end of the year it comes back as a memory.
- **Phone / Visual:** Real screenshot: f-26-checkin-photo.webp | Magnified loupe: "Stored on this device only"
- **Author notes:** Photos are stored locally only. They return in the yearly recap.

### Slide 47 / 78 — Rate each move, 1 to 10. (`#rate`)
- **On-screen text:** Anything you'd change? Rate each move, 1 to 10. Calf Raise: 5, just right. Standing reaches: 3, too easy. Next time, the easy one can grow. Tap Finish check-in.
- **Phone / Visual:** Real screenshot: f-29-rated.webp | Magnified loupe: "Rate each move" | Animated tap cue
- **Author notes:** Per-exercise rating: 1 too easy, 5 just right, 10 painful. Tap Finish check-in.

### Slide 48 / 78 — A moment well spent. (`#moment`)
- **On-screen text:** Check-in A moment well spent. Steady effort, no discomfort, two exercises rated, photo saved. She can keep it, open the recap, or share it.
- **Phone / Visual:** Real screenshot: f-31-moment.webp | Magnified loupe: "A moment well spent" | Animated tap cue
- **Author notes:** Summary of the check-in. Tap Done.

### Slide 49 / 78 — Level 2: Steady. (`#level-up`)
- **On-screen text:** Home Level 2: Steady. Two sessions in, her avatar levels up. It grows stronger, not bigger. She taps History in the bottom bar.
- **Phone / Visual:** Real screenshot: f-32-after.webp | Magnified loupe: "Level 2 · Steady" | Animated tap cue
- **Author notes:** The avatar levels from Starter to Steady after her first two workouts. Tap the History tab at the bottom.

### Slide 50 / 78 — Everything, in one place. (`#history`)
- **On-screen text:** History Everything, in one place. Each session with its time, sets, effort and photo. Tap one to open its recap.
- **Phone / Visual:** Real screenshot: f-33-history.webp | Magnified loupe: "This week"
- **Author notes:** History: Wednesday stretch with the photo thumbnail, and the core session from earlier.

---

## Section: Months in

### Slide 51 / 78 — One year of showing up. (`#time-months`)
- **On-screen text:** Fast-forward · Months later One year of showing up. Weeks turn into months. Linh keeps training at her own pace—no streaks that punish her, just steady progress. From here on, the phone switches to FitLens's built-in 1-year sample data.
- **Phone / Visual:** Full-width slide (no phone) | [Months-in sample data]
- **Author notes:** Clear time-skip breather before jumping from Week 1 (Level 2) to Months in (Level 6, full-year sample data).

### Slide 52 / 78 — Showing up adds up. (`#month-home`)
- **On-screen text:** Months in Showing up adds up. Level 2 Steady, week one → Level 6 Peak, the top level From here on the phone runs the app's built-in sample data, a full year of training. Tap Plan in the dock to see how her week grew.
- **Phone / Visual:** Real screenshot: m-home.webp | Magnified loupe: "Level 6 · Peak" | Animated tap cue | [Months-in sample data]
- **Author notes:** Be upfront: this is the app’s sample-data build. Tap the Plan tab at the bottom.

### Slide 53 / 78 — Remember the blue body map? (`#month-plan`)
- **On-screen text:** The plan grows with her Remember the blue body map? Week one was almost all core. Now nearly every muscle gets work. She taps History in the dock.
- **Phone / Visual:** Real screenshot: m-plan.webp | Magnified loupe: "This week works" | Animated tap cue | [Months-in sample data]
- **Author notes:** Compare with day one: mostly blue then, mostly red now. Tap History tab.

### Slide 54 / 78 — Her month in motion. (`#month-history`)
- **On-screen text:** History Her month in motion. Workouts, time, total weight lifted and the rhythm streak, totalled for the month. Now she taps Insights.
- **Phone / Visual:** Real screenshot: m-history.webp | Magnified loupe: "Your month in motion" | Animated tap cue | [Months-in sample data]
- **Author notes:** History header totals December so far. Tap Insights tab at the bottom right.

---

## Section: Insights

### Slide 55 / 78 — The Insights tab. (`#insights`)
- **On-screen text:** Insights The Insights tab. Where her training turns into a picture: the muscle map, her recaps, and short guides on effort and volume.
- **Phone / Visual:** Real screenshot: m-insights.webp | Magnified loupe: "Training focus" | Animated tap cue | [Months-in sample data]
- **Author notes:** Open the Muscle Map.

### Slide 56 / 78 — Where the work went this week. (`#ins-week`)
- **On-screen text:** Muscle map Where the work went this week. Upper body led: 5 sets, triceps and chest doing most of the lifting. Week Month Year
- **Phone / Visual:** Real screen recording: ins-ranges.mp4 (0s–8.5s) | [Months-in sample data]
- **Author notes:** Screen recording. Week range: one session so far.

### Slide 57 / 78 — Over a month, the whole body. (`#ins-month`)
- **On-screen text:** Muscle map Over a month, the whole body. 15 sets across 16 regions. Glutes and quads shared the load. Week Month Year
- **Phone / Visual:** Real screen recording: ins-ranges.mp4 (8.5s–17.5s) | [Months-in sample data]
- **Author notes:** Month range.

### Slide 58 / 78 — Over a year, the balance. (`#ins-year`)
- **On-screen text:** Muscle map Over a year, the balance. 250 sets in 50 sessions. Half upper body, 43% lower, and only 7% core: a clear hint for next year. Week Month Year
- **Phone / Visual:** Real screen recording: ins-ranges.mp4 (17.5s–30.4s) | [Months-in sample data]
- **Author notes:** Year range, then the Balance donut at the bottom.

---

## Section: Recap

### Slide 59 / 78 — Back in Insights: My Activity Recaps. (`#recap-month-entry`)
- **On-screen text:** Recap · every month Back in Insights: My Activity Recaps. Right beside her yearly card sit her monthly recaps. She swipes right across the row to find November.
- **Phone / Visual:** Real screenshot: m-insights.webp | Magnified loupe: "My Activity Recaps" | [Months-in sample data]
- **Author notes:** Back on Insights: point to the My Activity Recaps row, then swipe right to bring the November monthly recap card into view.

### Slide 60 / 78 — November: 19 active days. (`#recap-month-pick`)
- **On-screen text:** Recap · every month November: 19 active days. Every month gets its own recap card. She taps November 26 to open it.
- **Phone / Visual:** Real screenshot: m-insights-month.webp | Magnified loupe: "November · 19 active days" | Animated tap cue | [Months-in sample data]
- **Author notes:** Swiped horizontally to the November monthly recap card. Tap the card to open November.

### Slide 61 / 78 — A month, on one page. (`#recap-month`)
- **On-screen text:** Recap · every month A month, on one page. 19 active days on a photo calendar, then time, energy, strength, distance and climbing, each compared with last year.
- **Phone / Visual:** Real screen recording: recap-month.mp4 (0s–41.4s) | [Months-in sample data]
- **Author notes:** November monthly recap from Insights, scrolled top to bottom.

### Slide 62 / 78 — And once a year, her story. (`#recap-year`)
- **On-screen text:** Recap · the year And once a year, her story. The yearly recap plays like a story she taps through, scene by scene.
- **Phone / Visual:** Real screenshot: m-insights.webp | Magnified loupe: "Linh's Activity Recap" | Animated tap cue | [Months-in sample data]
- **Author notes:** Open the yearly recap card.

### Slide 63 / 78 — It opens on her year. (`#recap-open`)
- **On-screen text:** Year recap It opens on her year. Every photo she kept, month by month, then the days she trained.
- **Phone / Visual:** Real screen recording: recap-yearA.mp4 (2.5s–15s) | [Months-in sample data]
- **Author notes:** Intro: FitLens, months of photos, the days you trained, one activity.

### Slide 64 / 78 — How often she showed up. (`#recap-showing`)
- **On-screen text:** Year recap · 1 / 6 How often she showed up. 188 activities on 173 active days, every session a tile, and her favourite day to train: Tuesday.
- **Phone / Visual:** Real screen recording: recap-yearA.mp4 (15s–36s) | [Months-in sample data]
- **Author notes:** Activities and the busiest weekday.

### Slide 65 / 78 — The numbers behind it. (`#recap-numbers`)
- **On-screen text:** Year recap · 2 / 6 The numbers behind it. 942 km covered, 9,115 m climbed, 167 hours active, 64,273 kcal, and the season she moved most. Each one its own little scene.
- **Phone / Visual:** Real screen recording: recap-yearA.mp4 (36s–78s) | [Months-in sample data]
- **Author notes:** Distance, elevation, minutes, calories, time by season.

### Slide 66 / 78 — “Hi, Linh. What can I help you with?” (`#recap-ask`)
- **On-screen text:** Year recap · 3 / 6 “Hi, Linh. What can I help you with?” Ask FitLens lives inside the recap. She can ask about her own year, like how much she lifted, and Gemini answers from her monthly totals. Photos and notes never leave the phone. The chat says so before she types.
- **Phone / Visual:** Real screen recording: recap-yearA.mp4 (78s–87.5s) | [Months-in sample data]
- **Author notes:** The Ask scene is part of the recap. Only monthly training totals go to Gemini; never photos or notes.

### Slide 67 / 78 — What she trained. (`#recap-training`)
- **On-screen text:** Year recap · 4 / 6 What she trained. 5,210 kg lifted, about three and a half small cars. Her go-to lift, and where her focus went.
- **Phone / Visual:** Real screen recording: recap-yearA.mp4 (87.5s–101s) | [Months-in sample data]
- **Author notes:** Training volume, sets and reps, training focus.

### Slide 68 / 78 — Five moments that made the year. (`#recap-milestones`)
- **On-screen text:** Year recap · 5 / 6 Five moments that made the year. Her first photo memory, a morning walk, the farthest ride, a trail run and the biggest climb, each with her own note.
- **Phone / Visual:** Real screen recording: recap-yearB.mp4 (0s–35.5s) | [Months-in sample data]
- **Author notes:** Milestones, built from check-in photos and notes.

### Slide 69 / 78 — Celebrating a year of memories. (`#recap-memories`)
- **On-screen text:** Year recap · 6 / 6 Celebrating a year of memories. Every check-in photo comes back at once, and the year closes on its number. The recap shown uses the app's sample photos.
- **Phone / Visual:** Real screen recording: recap-yearB.mp4 (35s–51s) | [Months-in sample data]
- **Author notes:** Closing gallery, 26, FitLens.

---

## Section: Wrap-up

### Slide 70 / 78 — Day one, month one, year one. (`#flow`)
- **On-screen text:** The journey Day one, month one, year one.
- **Phone / Visual:** Full-width slide (no phone)
- **Author notes:** Recap the journey. Click any screen to jump back to that step during questions.

### Slide 71 / 78 — Free tools, on-device first. (`#tech`)
- **On-screen text:** How it's built Free tools, on-device first. React Native, Android TypeScript app; each feature is a unit-tested module with one owner. Safety on the phone Areas to avoid filter workouts and exercises before any AI is involved. Health Connect + GPS Steps, distance and outdoor routes from Android itself. FastAPI + Gemini free tier Arranges the week and answers recap questions from monthly totals. Rules as a fallback If the server fails, on-device rules build the plan instead. Local-first data History, check-ins and photos stay on the phone.
- **Phone / Visual:** Full-width slide (no phone)
- **Author notes:** All free tiers. The AI arranges, the rules keep it safe.

### Slide 72 / 78 — Safety filters first. Gemini arranges. (`#ai-plan`)
- **On-screen text:** AI · Plan generation Safety filters first. Gemini arranges. 1. Safety gate Filters out knee-strain moves on-device first. 2. Gemini schedules Arranges only safe moves and explains why. 3. Rule fallback Builds a valid week locally when offline.
- **Phone / Visual:** Full-width slide (no phone)
- **Author notes:** 3-stage AI planning pipeline: on-device safety filter first, Gemini scheduling second, local rules fallback third.

### Slide 73 / 78 — Every check-in shapes next week. (`#ai-adapt`)
- **On-screen text:** AI · Adaptation Every check-in shapes next week. Effort & ratings 1–10 feedback scales next week up or down. Pain recovery Discomfort softens plans and reminder nudges.
- **Phone / Visual:** Full-width slide (no phone)
- **Author notes:** FitLens adapts gently from effort, move ratings, and pain reports.

### Slide 74 / 78 — Real-time rep counting, zero cloud. (`#ai-camera`)
- **On-screen text:** On-device vision Real-time rep counting, zero cloud. MediaPipe Pose 33 landmarks in RAM—video is never saved. Angle geometry Tracks live hip, knee and elbow angles. Rep state machine Counts full reps and fills the set automatically.
- **Phone / Visual:** Full-width slide (no phone)
- **Author notes:** On-device MediaPipe Pose Landmarker in RAM, joint-angle math, and hysteresis rep counter writing directly to the workout set.

### Slide 75 / 78 — Tested from a beginner's eyes. (`#eval-ux`)
- **On-screen text:** Evaluation · User experience Tested from a beginner's eyes. Zero-friction start No login wall; permissions explained before Android asks. Calm, non-punishing UX Warm UI, plain words, and no guilt when a day is missed. Safety without hiding Red warnings stay visible, and pain exit is always one tap away. UX areas to polish next: faster set editing mid-workout and simpler camera framing in tight rooms.
- **Phone / Visual:** Full-width slide (no phone)
- **Author notes:** User-perspective UI/UX evaluation: effortless onboarding, encouraging non-punishing tone, transparent safety warnings, plus honest UX polish items.

### Slide 76 / 78 — Fast on-device. Resilient offline. (`#eval-perf`)
- **On-screen text:** Evaluation · Latency & reliability Fast on-device. Resilient offline. &lt;40ms pose inference on Android (~25–30 FPS) &lt;50ms offline rule-based plan fallback 0% unsafe AI moves—filtered on-device first $0 operating cost, local-first &amp; free tiers AI plan calls take ~1.5–4s with backend pre-warming; 95% of features work completely offline.
- **Phone / Visual:** Full-width slide (no phone)
- **Author notes:** Key system evaluation metrics: real-time on-device pose latency (<40ms/frame), instant local fallback (<50ms), zero unsafe AI suggestions, and $0 cost.

### Slide 77 / 78 — Honest limits, clear roadmap. (`#eval-limits`)
- **On-screen text:** Evaluation · Trade-offs & next steps Honest limits, clear roadmap. Camera lighting &amp; angle Needs clear framing; manual rep entry is always one tap away. Local-only storage Full privacy with no login, but no cross-device sync yet. Future work Encrypted cloud backup, more camera moves, iOS support.
- **Phone / Visual:** Full-width slide (no phone)
- **Author notes:** Be transparent about limitations and trade-offs: camera depends on lighting/angle (mitigated by manual entry), local-only storage trades sync for privacy, and clear future work.

### Slide 78 / 78 — FitLens . (`#end`)
- **On-screen text:** CSC10014 · Group 01 FitLens . Fitness for everyone.
- **Phone / Visual:** Full-width slide (no phone)
- **Author notes:** Closing slide with the FitLens avatar. Use the chips at the bottom to jump back to any part.

