import asyncio
import os
import edge_tts

VOICE = "en-US-AndrewMultilingualNeural"
RATE = "-4%"  # calm, deliberate ~125 wpm matching PDF page 15 direction

SCENES = {
    "vo_01_problem.mp3": (
        "Getting fit shouldn't be complicated. "
        "No perfect schedule. No expensive equipment. "
        "No pressure to be someone you're not."
    ),
    "vo_02_made_for_you.mp3": (
        "Every fitness journey is different. "
        "Set your goals, choose your experience level, and build a routine around your time and equipment. "
        "Even tell FitLens which areas need extra care. "
        "Your journey starts with you."
    ),
    "vo_03_planner.mp3": (
        "Meet your personal fitness planner. "
        "With Gemini AI and built-in offline planning rules, FitLens creates a balanced weekly routine with recovery in mind. "
        "Track your muscle groups, adjust your schedule, and explore a library of exercises. "
        "Filter for what you need, create your own workouts, or jump straight into a quick exercise."
    ),
    "vo_04_train.mp3": (
        "When it's time to train, everything is ready. "
        "Pick up where you left off, track every set, and let the timers handle the rest. "
        "With on-device AI pose tracking, count your reps hands-free. "
        "And when you feel pain, stop. "
        "Your video stays on your device, never saved or uploaded."
    ),
    "vo_05_outdoor.mp3": (
        "And fitness doesn't stop indoors. "
        "Walk, run, or hike while tracking your route, distance, pace, and more. "
        "Sync your daily steps with Health Connect, explore your history, and turn every step into measurable progress."
    ),
    "vo_06_progress.mp3": (
        "Progress is personal. "
        "Check in after every workout, reflect on how you feel, and let FitLens adapt your next plan. "
        "Celebrate your achievements, explore your training history, and discover insights that help you improve. "
        "And when the year comes to an end, relive every milestone in your own fitness story."
    ),
    "vo_07_promise.mp3": (
        "Stay on track with reminders that respect your schedule. "
        "Your data stays local. No ads. No forced paywalls. "
        "Just a fitness experience built around you. "
        "FitLens. Fitness for Everyone."
    ),
}

async def main():
    out_dir = r"e:\FitLens\promo-video\public\vo"
    os.makedirs(out_dir, exist_ok=True)
    for filename, text in SCENES.items():
        path = os.path.join(out_dir, filename)
        if os.path.exists(path) and os.path.getsize(path) > 5000:
            print(f"Skipping existing {filename}")
            continue
        for attempt in range(4):
            try:
                communicate = edge_tts.Communicate(text, VOICE, rate=RATE)
                await communicate.save(path)
                print(f"Generated {filename} ({os.path.getsize(path)} bytes)")
                break
            except Exception as exc:
                print(f"Retry {attempt + 1} for {filename}: {exc}")
                await asyncio.sleep(2.5)
        await asyncio.sleep(1.0)

if __name__ == "__main__":
    asyncio.run(main())
