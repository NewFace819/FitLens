# Exercise illustration sources

Illustrations in `frames.generated.ts` come from **Workout Guide** by [Bryl Lim](https://bryllim.com),
https://github.com/bryllim/workout-guide, licensed under
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Some upstream frames are themselves
adapted from [Everkinetic](https://github.com/everkinetic/data) (CC BY-SA 4.0); those are marked below.

**Changes made by FitLens:** for each exercise, two of the three upstream frames were selected
(start and finish) and the white fill was replaced with `currentColor` so the app can tint it.
The adapted illustrations are shared under the same license, CC BY-SA 4.0.

Regenerate with `node scripts/import-exercise-guides.mjs <workout-guide checkout>`.

| FitLens exercise | Upstream exercise | Frames used (start, finish) | Upstream origin |
|---|---|---|---|
| `lat-pulldown` | Lat Pulldown (`lat-pulldown`) | 3, 1 | Bryl Lim; frame 1: [Everkinetic](https://github.com/everkinetic/data/blob/main/dist/svg/0093-tension.svg) |
| `seated-row` | Seated Cable Row (`seated-row`) | 3, 1 | Bryl Lim; frame 1: [Everkinetic](https://github.com/everkinetic/data/blob/main/dist/svg/0025-tension.svg) |
| `shoulder-press` | Dumbbell Seated Shoulder Press (`seated-dumbbell-press`) | 3, 1 | Bryl Lim |
| `lateral-raise` | Lateral Raise (`lateral-raise`) | 3, 1 | Bryl Lim; frame 1: [Everkinetic](https://github.com/everkinetic/data/blob/main/dist/svg/0018-tension.svg) |
| `triceps-pushdown` | Tricep Pushdown (`tricep-pushdown`) | 3, 1 | Bryl Lim; frame 1: [Everkinetic](https://github.com/everkinetic/data/blob/main/dist/svg/0205-tension.svg) |
| `goblet-squat` | Goblet Squat (`goblet-squat`) | 3, 1 | Bryl Lim |
| `romanian-deadlift` | Romanian Deadlift (`romanian-deadlift`) | 1, 3 | Bryl Lim; frame 1: [Everkinetic](https://github.com/everkinetic/data/blob/main/dist/svg/0118-tension.svg) |
| `leg-press` | Leg Press (`leg-press`) | 1, 3 | Bryl Lim; frame 1: [Everkinetic](https://github.com/everkinetic/data/blob/main/dist/svg/0127-tension.svg) |
| `leg-curl` | Leg Curl (`leg-curl`) | 3, 1 | Bryl Lim; frame 1: [Everkinetic](https://github.com/everkinetic/data/blob/main/dist/svg/0117-tension.svg) |
| `calf-raise` | Calf Raise (`calf-raise`) | 1, 3 | Bryl Lim |
| `biceps-curl` | Bicep Curl (`bicep-curl`) | 3, 1 | Bryl Lim; frame 1: [Everkinetic](https://github.com/everkinetic/data/blob/main/dist/svg/0224-tension.svg) |
| `wall-push-up` | Wall Push-up (`wall-push-up`) | 1, 3 | Bryl Lim |
| `glute-bridge` | Glute Bridge (`glute-bridge`) | 3, 1 | Bryl Lim; frame 1: [Everkinetic](https://github.com/everkinetic/data/blob/main/dist/svg/0109-tension.svg) |
| `dead-bug` | Dead Bug (`dead-bug`) | 3, 1 | Bryl Lim |
| `band-pull-apart` | Band Pull-Apart (`band-pull-apart`) | 3, 1 | Bryl Lim |
| `dumbbell-hip-hinge` | Dumbbell Romanian Deadlift (`dumbbell-romanian-deadlift`) | 3, 1 | Bryl Lim |
| `supported-dumbbell-row` | One-Arm Dumbbell Row (`one-arm-dumbbell-row`) | 1, 3 | Bryl Lim |
| `easy-walking-warm-up` | Walking (`walking`) | 1, 3 | Bryl Lim |
| `walk-at-your-own-pace` | Walking (`walking`) | 1, 3 | Bryl Lim |
| `easy-walking-finish` | Walking (`walking`) | 1, 3 | Bryl Lim |

Not imported on purpose: Bench Press (upstream art shows an incline bench; ours is flat) and the
catalogue exercises with no close upstream match.
