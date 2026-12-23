import asyncio
import os
import edge_tts

VOICE = "en-US-AvaMultilingualNeural"
RATE = "+10%"
PITCH = "+4Hz"

CLIPS = {
    "up_01_hook.mp3": (
        "Fitness isn't just for athletes! "
        "Meet FitLens — fitness made for everyone."
    ),
    "up_02_beginner.mp3": (
        "Just starting out? No gym, no gear, no problem! "
        "Pick your goal and get an easy, balanced plan in seconds."
    ),
    "up_03_safe.mp3": (
        "Busy day or sore knees? "
        "Tap Safe for Me, and FitLens adapts every workout around your body."
    ),
    "up_04_camera.mp3": (
        "Ready to push harder? "
        "On-device AI counts every rep hands-free — zero video ever saved!"
    ),
    "up_05_outdoor.mp3": (
        "Love moving outdoors? "
        "Track every walk, run, and Health Connect step automatically."
    ),
    "up_06_recap.mp3": (
        "Check in after you train, watch next week adapt, "
        "and celebrate your whole year in motion!"
    ),
    "up_07_outro.mp3": (
        "Every body. Every pace. Every day. "
        "FitLens — Fitness for Everyone!"
    ),
}

async def main():
    out_dir = r"e:\FitLens\promo-video\public\vo-upbeat"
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
        await asyncio.sleep(0.8)

if __name__ == "__main__":
    asyncio.run(main())
