import asyncio
import os
import edge_tts

VOICE = "en-US-AvaMultilingualNeural"
RATE = "+12%"
PITCH = "+5Hz"

CLIPS = {
    "ap_01_three.mp3": "Six months off. Day one. Or week fourteen.",
    "ap_02_popup.mp3": "One tap changes everything. Meet FitLens!",
    "ap_03_profile.mp3": "Your goals. No gear needed. Protect sore joints. Level up your buddy!",
    "ap_04_plan.mp3": "Gemini AI builds your week, maps every muscle, and protects your rest days!",
    "ap_05_library.mp3": "Easy, medium, or hard. Tap Safe for Me — or jump into a quick exercise!",
    "ap_06_workout.mp3": "Reuse your last weights, nail your rest timer, and stop safely if anything hurts.",
    "ap_07_camera.mp3": "Hands-free AI counts every rep on your device — zero video ever saved!",
    "ap_08_outdoor.mp3": "Walk, run, or hike with GPS — and turn Health Connect steps straight into distance!",
    "ap_09_checkin.mp3": "Check in so next week adapts, share your card, keep your streak, and ask FitLens!",
    "ap_10_recap.mp3": "Relive your whole year with music in your Activity Recap!",
    "ap_11_outro.mp3": "Private. Local-first. No ads. FitLens — Fitness for Everyone!",
}

async def main():
    out_dir = r"e:\FitLens\promo-video\public\vo-apple"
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
        await asyncio.sleep(0.6)

if __name__ == "__main__":
    asyncio.run(main())
