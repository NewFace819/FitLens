import asyncio
import os
import edge_tts

VOICE = "en-US-AvaMultilingualNeural"
RATE = "+12%"
PITCH = "+5Hz"

CLIPS = {
    "st_01_three.mp3": (
        "Quit the gym for months? Starting your very first day? "
        "Or already loving your routine? Three different journeys!"
    ),
    "st_02_popup.mp3": (
        "One tap from FitLens brings everyone together. "
        "Welcome to fitness for everyone!"
    ),
    "st_03_onboarding.mp3": (
        "Set your goals, train with or without gear, protect sore joints, "
        "and level up your FitLens buddy!"
    ),
    "st_04_planner.mp3": (
        "Tap Build My Week! Gemini AI maps every muscle, "
        "protects rest days, and schedules around your life!"
    ),
    "st_05_library.mp3": (
        "Pick Easy, Medium, or Hard, flip on Safe for Me, "
        "customize sets, or jump into a quick exercise!"
    ),
    "st_06_camera.mp3": (
        "Reuse your last weights, tap I feel pain anytime, "
        "and count reps hands-free with on-device AI — zero video saved!"
    ),
    "st_07_outdoor.mp3": (
        "Move outdoors with GPS routes for walks, runs, and hikes — "
        "plus Health Connect steps synced straight into distance!"
    ),
    "st_08_recap_outro.mp3": (
        "Check in so next week adapts, share your win, ask FitLens, "
        "and relive your Yearly Recap! FitLens — Fitness for Everyone!"
    ),
}

async def main():
    out_dir = r"e:\FitLens\promo-video\public\vo-story"
    os.makedirs(out_dir, exist_ok=True)
    for filename, text in CLIPS.items():
        path = os.path.join(out_dir, filename)
        for attempt in range(4):
            try:
                comm = edge_tts.Communicate(text, VOICE, rate=RATE, pitch=PITCH)
                await comm.save(path)
                print(f"Generated {filename} ({os.path.getsize(path)} bytes)")
                break
            except Exception as exc:
                print(f"Retry {attempt + 1} for {filename}: {exc}")
                await asyncio.sleep(2)
        await asyncio.sleep(0.7)

if __name__ == "__main__":
    asyncio.run(main())
