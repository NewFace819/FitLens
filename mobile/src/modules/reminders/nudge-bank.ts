/**
 * FitLens — Smart Nudges Notification Bank (240 Phrases) — OWNER: Tu.
 *
 * Pure data + deterministic phrase selection/formatting.
 * All phrases are warm, non-judgmental, English, and strictly non-medical.
 */

export type NudgeTier = 'upcoming' | 'overdue' | 'missed' | 'inactive3' | 'inactive7' | 'pain';
export type NudgeRank = 'S' | 'A' | 'B';
export type NudgeStyle = 'warm' | 'minimal' | 'all';

type RankedBank = {
  S: readonly string[];
  A: readonly string[];
  B: readonly string[];
};

export const NUDGE_BANK: Record<NudgeTier, RankedBank> = {
  upcoming: {
    S: [
      'Your mascot already rolled out the mat. Ready for {workout} in {mins} mins?',
      '{workout} starts in {mins} mins—no need to be 100%, just show up as you are.',
      'Future you is going to love how good {workout} feels. Starting in {mins} mins!',
      'Quick heads-up: {workout} is up in {mins} mins. Grab your water bottle!',
      'Clear a tiny spot on the floor—{workout} kicks off in {mins} mins.',
      'Your daily dose of good energy ({workout}) starts in {mins} mins.',
      'Camera ready, good vibes ready. {workout} begins in {mins} mins!',
      'Just {mins} mins until {workout}. Let’s make some space for yourself today.',
      'Your mascot is doing warm-up hops waiting for {workout} in {mins} mins.',
      'Time to switch gears from screen time to movement—{workout} in {mins} mins.',
      'Small steps, big momentum. {workout} is queued up in {mins} mins.',
      '{workout} is almost here ({mins} mins). Take a deep breath and shake out your shoulders!',
      'Ready when you are: {workout} starts in {mins} mins.',
      'Let’s trade 15 minutes of scrolling for {workout}—starting in {mins} mins.',
      'Your {workout} session is warming up in {mins} mins. See you on the mat!',
      'Good posture check! Also, {workout} begins in {mins} mins.',
      'Put the day on pause for a bit—{workout} is coming up in {mins} mins.',
      'You booked this time for yourself: {workout} starts in {mins} mins.',
      '{mins} mins on the clock before {workout}. Let’s keep the streak cozy!',
      'Your mascot saved your spot for {workout}. Starting in {mins} mins!',
    ],
    A: [
      'Friendly nudge: {workout} is scheduled in {mins} mins.',
      'Almost time for {workout} ({mins} mins to go). Ready to move?',
      '{workout} is coming up in {mins} mins. Start slow, finish proud.',
      'Gear up gently—your {workout} session starts in {mins} mins.',
      'Only {mins} mins until {workout}. Everything you need is already set.',
      'Let’s get the blood flowing! {workout} begins in {mins} mins.',
      'A quick stretch and a sip of water—{workout} starts in {mins} mins.',
      '{workout} is on deck in {mins} mins. Take it at your own pace today.',
      'Counting down: {mins} mins left before {workout}.',
      'Time to check in with your body—{workout} starts in {mins} mins.',
      'Your {workout} plan is ready whenever you are ({mins} mins out).',
      'Just a gentle ping: {workout} kicks off in {mins} mins.',
      'Make room for a little movement—{workout} begins in {mins} mins.',
      '{mins} mins till {workout}. Focus on smooth reps, not speed!',
      'Ready for a quick energy boost? {workout} starts in {mins} mins.',
      'Your scheduled {workout} is {mins} mins away. You’ve got this.',
      'Take a breather and get ready—{workout} starts in {mins} mins.',
      '{workout} is up next in {mins} mins. Let’s keep things light and steady.',
      'Step away from the desk soon—{workout} begins in {mins} mins.',
      'Here’s your {mins}-minute heads-up for {workout}!',
      'Let’s turn intentions into action: {workout} starts in {mins} mins.',
      '{workout} is right around the corner ({mins} mins).',
      'Time to unplug for a bit—{workout} starts in {mins} mins.',
      'Your mascot is cheering you on for {workout} in {mins} mins.',
      'Settle into your space—{workout} starts in {mins} mins.',
    ],
    B: [
      '{workout} starts in {mins} mins.',
      'Upcoming session: {workout} in {mins} mins.',
      '{mins} mins until your {workout} workout.',
      'Reminder: {workout} begins in {mins} mins.',
      'Time for {workout} in {mins} mins!',
      '{workout} is scheduled in {mins} mins.',
      'Ready for {workout}? Starting in {mins} mins.',
      'Quick reminder: {workout} in {mins} mins.',
      '{mins}-minute notice for {workout}.',
      'Your {workout} session starts in {mins} mins.',
      'Up next: {workout} in {mins} mins.',
      'Don’t forget: {workout} is in {mins} mins.',
      '{workout} awaits in {mins} mins.',
      'Almost go-time for {workout} ({mins} mins).',
      'Ping! {workout} starts in {mins} mins.',
    ],
  },
  overdue: {
    S: [
      'Still got a few minutes for {workout}? Even 1 set counts today.',
      'Running behind schedule? Totally fine—{workout} can be as short as 5 minutes.',
      'Plans shift! Want to squeeze in a mini version of {workout} right now?',
      'You don’t have to finish the whole {workout}—just starting is a win.',
      'Your mascot is still hanging around if you’re up for a quick {workout} round!',
      'Busy afternoon? Cut {workout} in half and call it a victory.',
      'Late to {workout}? There’s no "too late" here—hop in whenever you’re free.',
      'Five minutes of {workout} beats zero minutes of staring at the screen.',
      'Still thinking about {workout}? Jump in for two quick exercises and wrap up!',
      'No need to make up for lost time—just do what feels good in {workout} now.',
      '{workout} is still open if you want a quick movement break before dinner.',
      'Half a session is still 100% effort. Ready for a quick {workout}?',
      'Got a 5-minute pocket of time? Let’s knock out a mini {workout}.',
      'Don’t sweat the clock—{workout} is ready whenever you catch a breather.',
      'Your mascot says: "One set of {workout} and we’re golden!"',
      'Still up for {workout}? Keep it super light and easy today.',
      'Missed the original slot for {workout}? You can still sneak in a quick round.',
      'A shortened {workout} still keeps your rhythm alive. Want to jump in?',
      'No clock-watching here—{workout} is waiting whenever your schedule clears.',
      'Even 3 minutes of {workout} counts as showing up for yourself today.',
    ],
    A: [
      'Hey, just checking if you still want to fit {workout} in today!',
      '{workout} was scheduled earlier—still have energy for a quick session?',
      'Whenever you wrap up what you’re doing, {workout} is ready to go.',
      'Still want to check {workout} off today? A short version works great.',
      'Got a spare moment for {workout}? No rush at all.',
      'If today got hectic, feel free to do just the first half of {workout}.',
      '{workout} is still queued up if you’d like a quick stretch and move.',
      'Running late on {workout}? Jump straight into your favorite move!',
      'A little movement goes a long way—still down for {workout}?',
      'Your {workout} session is still waiting whenever you’re ready.',
      'No pressure to finish every rep—want to start {workout} now?',
      'Need a quick reset? {workout} is still here if you have a few minutes.',
      'Still planning to do {workout} today? Keep it chill and comfortable.',
      'You can still squeeze in {workout} before winding down for the evening.',
      'Missed your {workout} window? Totally okay—start whenever you want.',
      'How about a bite-sized {workout} right now?',
      'Your mascot kept the lights on for {workout}—hop in if you’re free!',
      'Still time for a quick {workout} warm-up and a couple of sets.',
      'Whenever you’re ready to take a break, {workout} is right here.',
      'Don’t worry about the timer—{workout} is ready on your schedule.',
      'Got 5 spare minutes? Let’s do a quick run-through of {workout}.',
      'Still feeling up for {workout} today? Zero pressure either way.',
      'A light round of {workout} might be just what your body needs right now.',
      '{workout} is still good to go whenever you have a breather.',
      'Just a soft nudge—{workout} is still open if you want it today.',
    ],
    B: [
      'Still want to do {workout} today?',
      '{workout} is still waiting if you have a few minutes.',
      'Running late for {workout}? Jump in anytime.',
      'Even 1 set of {workout} counts today.',
      'Got a moment for {workout} now?',
      'Your {workout} session is still available today.',
      'Quick check-in: still up for {workout}?',
      'No rush—{workout} is ready whenever you are.',
      'Want to fit in a short {workout} now?',
      '{workout} is still on your list for today.',
      'Free for a few minutes of {workout}?',
      'Keep it short: try 1 round of {workout}.',
      '{workout} is still open for today.',
      'Ready for a quick {workout} yet?',
      'Drop into {workout} whenever you’re free.',
    ],
  },
  missed: {
    S: [
      'Busy week? Skip the full routine—one Quick exercise keeps the habit alive.',
      'Life gets loud sometimes. Forget the full plan and try a 3-minute Quick exercise today!',
      'Tough week for schedules? A single Quick exercise is all it takes to stay in rhythm.',
      'Don’t worry about missed days—reset gently with one Quick exercise today.',
      'Full workouts can wait. Let’s do one tiny Quick exercise just to feel good!',
      'Your mascot knows weeks get crazy. How about one Quick exercise and call it a day?',
      'Consistency isn’t perfection—it’s doing one Quick exercise when the week gets packed.',
      'Too tired for a full session? Pick one Quick exercise and keep the spark going.',
      'Let’s lower the bar all the way down: just 1 Quick exercise today!',
      'Missed a couple of sessions? Zero guilt—a 2-minute Quick exercise counts completely.',
      'When the week piles up, go micro: try one Quick exercise right now.',
      'No need to "catch up" on missed workouts. Just enjoy one Quick exercise today!',
      'A tiny win beats a skipped week—ready for a fast Quick exercise?',
      'Keep the chain unbroken with the easiest option: one Quick exercise.',
      'Overwhelmed schedule? Take 3 minutes for a Quick exercise and breathe.',
      'Your plan adapts to your life, not the other way around. Try a Quick exercise!',
      'One Quick exercise today keeps your momentum warm until next week.',
      'Don’t let a busy week turn into a full stop—hop into a Quick exercise!',
      'Short on time and energy? Quick exercise mode was made for days like today.',
      'Just one movement, two minutes, zero stress. Try a Quick exercise!',
    ],
    A: [
      'Having a packed week? Swap the full routine for a Quick exercise today.',
      'Even on hectic weeks, 3 minutes of Quick exercise feels great.',
      'Missed a few days? No stress—ease back in with a Quick exercise.',
      'Want a low-effort win today? Open Quick exercise for a fast session.',
      'Skip the long checklist today and just do one Quick exercise.',
      'A busy week doesn’t erase your progress. Try a Quick exercise when you’re free!',
      'Keep your body moving gently with a single Quick exercise today.',
      'Not feeling a full workout this week? A Quick exercise is more than enough.',
      'Let’s keep things super simple today: 1 Quick exercise, then relax.',
      'Your mascot is rooting for you! Try a 3-minute Quick exercise today.',
      'Pressed for time this week? Quick exercise gets you moving in seconds.',
      'Forget catching up—just do one light Quick exercise today.',
      'Small effort, big relief: try a Quick exercise between tasks.',
      'Still in a busy stretch? A Quick exercise fits right into a coffee break.',
      'Take the pressure off—one Quick exercise is plenty for today.',
      'Let’s keep the habit cozy this week with a single Quick exercise.',
      'Missed a couple of slots? Jump into a Quick exercise whenever you have 2 minutes.',
      'Easy mode activated: try one Quick exercise today.',
      'Your body will thank you for a quick stretch—try Quick exercise!',
      'No need for a full session today—just pick one Quick exercise.',
      'Stay connected to your routine with a fast Quick exercise.',
      'Busy days happen to everyone. A Quick exercise keeps things effortless.',
      'Ready for a bite-sized win? Try a Quick exercise now.',
      'Keep it light this week—one Quick exercise is all you need today.',
      'Just 2–3 minutes of Quick exercise can reset your whole afternoon.',
    ],
    B: [
      'Busy week? Try one Quick exercise today.',
      'Skip the full routine—do a 3-minute Quick exercise instead.',
      'Keep your habit going with one Quick exercise.',
      'Short on time? Open Quick exercise for a fast session.',
      'Ease back in with a single Quick exercise today.',
      'No need for a full workout—try Quick exercise.',
      'One Quick exercise counts as a win today.',
      'Got 3 minutes? Try a Quick exercise.',
      'Keep it simple today: 1 Quick exercise.',
      'Light movement option: try Quick exercise now.',
      'Busy schedule? Quick exercise takes just a few minutes.',
      'Reset your week with one Quick exercise.',
      'Try a quick 2-minute Quick exercise today.',
      'Small step today: one Quick exercise.',
      'Jump in for a fast Quick exercise anytime.',
    ],
  },
  inactive3: {
    S: [
      'Your mascot is stretching without you. Drop in for 5 minutes?',
      'Miss seeing you around! Want to do a super chill 5-minute check-in?',
      'Your mascot looked at the mat, looked at the door, and wondered how you’re doing!',
      'Three quiet days! No rush—just dropping by to say your space is ready whenever you are.',
      'Your mascot has been practicing tiny warm-up hops waiting for you. Got 5 minutes?',
      'Hey stranger! Even a 3-minute stretch with your mascot counts today.',
      'Just checking in—hope your week is treating you kindly! Ready for a tiny move?',
      'Your workout mat misses your footsteps. Want to hop in for 5 easy minutes?',
      'No streaks to worry about—your mascot just misses hanging out with you!',
      'Taking a breather is part of the rhythm. Whenever you’re ready, we’re right here.',
      'Your mascot saved the easiest 5-minute routine for your comeback!',
      'Sending good vibes your way—drop in for a quick stretch if you feel like it.',
    ],
    A: [
      'It’s been a few days—want to ease back in with a gentle 5-minute session?',
      'Ready for a fresh, low-pressure start today? Even 3 minutes feels great.',
      'Hope you’re having a good week! Your plan is ready whenever you want to move.',
      'No need to jump into anything intense—how about a 5-minute warm-up?',
      'Just a friendly wave from FitLens! Drop in whenever you have a spare moment.',
      'Missed you the last few days—want to try a light Quick exercise today?',
      'Whenever you’re ready to stretch your legs, we’ve got a 5-minute session waiting.',
      'Starting again is always easy here—just 5 minutes at your own pace.',
      'A quick hello from your mascot! Ready for a tiny movement break today?',
      'Take your time—when you feel like moving again, we’re ready.',
      'Three days off is great rest. Want to test the waters with 5 light minutes?',
      'Your space is always open—hop in for a quick stretch whenever you’re free.',
    ],
    B: [
      'Miss you! Drop in for 5 minutes when you’re ready.',
      'Your mascot is waiting—up for a quick 5-minute move?',
      'Ready for a light 5-minute session today?',
      'Just checking in—your plan is ready anytime.',
      'Want to ease back in with 5 minutes today?',
      'Say hi to your mascot with a quick stretch!',
    ],
  },
  inactive7: {
    S: [
      'No pressure, no guilt. Your plan is waiting whenever you are.',
      'Taking a break is completely okay. We’ll keep things quiet until you’re ready to return!',
      'Whenever life slows down and you feel like moving again, your mascot will be right here.',
      'Zero guilt, zero notifications after this—just know your space is ready anytime you need it.',
      'Rest up and take care of yourself! Open FitLens whenever you’re ready for a fresh start.',
      'Your rhythm is yours alone. We’ll pause reminders now and welcome you back whenever you tap in.',
      'No countdowns, no guilt trips. Whenever you want a 5-minute stretch, just open the app.',
      'Wishing you a great week ahead! We’ll stay quiet from here until you’re ready to move again.',
    ],
    A: [
      'We’ll pause nudges for now—your plan will be right here whenever you’re ready.',
      'Take all the time you need. Come back whenever moving feels right for you.',
      'Just one last friendly wave—your workouts are saved and waiting anytime.',
      'No rush at all. Whenever you’re ready to pick things back up, we’ll be here.',
      'Enjoy your break! Open the app whenever you’d like a gentle restart.',
      'Pausing reminders so your phone stays peaceful—see you whenever you’re ready!',
      'Your routine isn’t going anywhere. Come back on your own terms, anytime.',
    ],
    B: [],
  },
  pain: {
    S: [
      'Hope you’re feeling more comfortable today. No workouts needed—just take it easy!',
      'Listening to your body was the smartest move last time. Enjoy a restful day today.',
      'Your mascot says: rest comes first! Zero workouts queued—just checking in on you.',
      'Take all the time you need to feel 100% comfortable again. No rush to move today.',
      'Glad you paused when things didn’t feel right. Wishing you a relaxing, easy day!',
      'Rest days are part of the journey too. Keep things super gentle today!',
      'No training reminders today—just a warm check-in to hope you’re feeling better.',
      'You made the right call stopping early last time. Enjoy some well-deserved rest!',
    ],
    A: [
      'Just a gentle check-in—hope you’re feeling comfortable and well-rested today.',
      'Taking things slow today is the best plan. Your workouts can wait as long as needed.',
      'Remember to move only when everything feels comfortable. Have a peaceful day!',
      'Your mascot is rooting for your rest today—no pressure to exercise at all.',
      'Hope you’re having a calm, comfortable day. Come back only when you feel completely ready.',
      'Prioritizing comfort always wins. Enjoy a relaxing break from your routine!',
      'Wishing you a smooth, restful day—your plan will stay paused until you’re ready.',
    ],
    B: [],
  },
};

/** Deterministic FNV-1a 32-bit hash so phrase rotation is varied yet testable. */
function hashSeed(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function poolFor(tier: NudgeTier, style: NudgeStyle = 'warm'): readonly string[] {
  const bank = NUDGE_BANK[tier];
  if (style === 'minimal') return bank.B.length ? bank.B : [...bank.A, ...bank.S];
  if (style === 'all') return [...bank.S, ...bank.A, ...bank.B];
  // 'warm' (default): signature S-tier + warm A-tier
  return [...bank.S, ...bank.A];
}

export function pickPhrase(tier: NudgeTier, seed: string, style: NudgeStyle = 'warm'): string {
  const pool = poolFor(tier, style);
  return pool[hashSeed(seed) % pool.length] ?? NUDGE_BANK[tier].S[0];
}

export function formatPhrase(
  template: string,
  params: { workout?: string; mins?: number } = {},
): string {
  const workout = params.workout?.trim() || 'your workout';
  let out = template.replace(/\{workout\}/g, workout);
  if (params.mins === undefined) return out;
  if (params.mins === 0) {
    out = out
      .replace(/\s*\(\{mins\}\s*mins(?:\s+to\s+go|\s+out)?\)/gi, ' (now)')
      .replace(/\{mins\}-minute\s+/gi, '')
      .replace(/\bin\s+\{mins\}\s*mins\b/gi, 'right now')
      .replace(/\b(?:just|only)\s+\{mins\}\s*mins\s+(?:until|till|left\s+before)\b/gi, 'Time for')
      .replace(/\{mins\}\s*mins\s+(?:until|till|left\s+before|on\s+the\s+clock\s+before|away)\b/gi, 'Time for')
      .replace(/\{mins\}\s*mins\b/gi, 'now');
    return out;
  }
  return out.replace(/\{mins\}/g, String(params.mins));
}
