"""Voice-over + word timings for the "Three People" ad (src/FitLensThreePeople.tsx).

Writes public/vo-three/<id>.mp3 and src/vo-three.json (duration + per-word timings),
which the composition reads to size each scene and to drive the burned-in subtitles.
Re-run after changing any line; the video re-times itself.

    python generate_vo_three.py
"""
import asyncio
import json
import os

import edge_tts

# A calmer, more natural read than the old +12% / +5Hz Ava. Swap here to try another voice.
VOICE = "en-US-AndrewMultilingualNeural"
RATE = "+0%"
PITCH = "+0Hz"

LINES = [
    ("minh", "This is Minh. Twenty-one, full-time student. He wants to get fit, but a personal trainer just isn't in the budget."),
    ("linh", "This is Linh. It's her day one. She's motivated, but she has no idea where to start, or if she's doing it right."),
    ("an", "And this is An. Long hours at a desk, and a knee that hurts on bad days. Most workout plans just ignore it."),
    ("reveal", "Three different people. None of them has a coach. Until now. Meet FitLens: a personal trainer that lives in your phone."),
    ("setup", "It starts with you. Your goal, your level, the gear you have, and the areas you need to protect. An marks his knees once, and FitLens never forgets."),
    ("plan", "Then FitLens plans your week. Every muscle balanced, rest days built in, and a body map that shows exactly what you'll train."),
    ("library", "Every workout is checked against your body. Anything that strains An's knees is flagged, before he even starts."),
    ("workout", "During a workout, Linh is guided set by set. FitLens remembers what she did last time. And if anything hurts, one tap stops safely."),
    ("camera", "No trainer to keep count for Minh? His camera does it. FitLens counts every rep, right on the phone, and no video is ever saved."),
    ("outdoor", "Heading outside? Track a walk, a run or a hike with GPS, and your daily steps sync straight from Health Connect."),
    ("checkin", "Gentle reminders keep you on schedule. After each session, a quick check-in. Too hard? Something sore? Next week adjusts, automatically."),
    ("grow", "And the more you show up, the stronger your avatar gets. Level by level, all the way to your year-end Activity Recap."),
    ("outro", "Three people. Three different starts. One trainer that fits them all. FitLens. Fitness for everyone."),
]

OUT_AUDIO = os.path.join(os.path.dirname(__file__), "public", "vo-three")
OUT_JSON = os.path.join(os.path.dirname(__file__), "src", "vo-three.json")
TICKS = 10_000_000  # edge-tts offsets are in 100 ns units
MP3_BPS = 48_000  # edge-tts default: audio-24khz-48kbitrate-mono-mp3


async def synth(clip_id: str, text: str) -> dict:
    path = os.path.join(OUT_AUDIO, f"{clip_id}.mp3")
    for attempt in range(4):
        try:
            comm = edge_tts.Communicate(text, VOICE, rate=RATE, pitch=PITCH, boundary="WordBoundary")
            audio = bytearray()
            words = []
            async for chunk in comm.stream():
                if chunk["type"] == "audio":
                    audio.extend(chunk["data"])
                elif chunk["type"] == "WordBoundary":
                    start = chunk["offset"] / TICKS
                    words.append({"w": chunk["text"], "start": round(start, 3), "end": round(start + chunk["duration"] / TICKS, 3)})
            with open(path, "wb") as f:
                f.write(audio)
            duration = len(audio) * 8 / MP3_BPS
            print(f"{clip_id}: {duration:.2f}s, {len(words)} words")
            return {"id": clip_id, "file": f"vo-three/{clip_id}.mp3", "text": text, "duration": round(duration, 3), "words": words}
        except Exception as exc:  # network hiccups from the free endpoint
            print(f"retry {attempt + 1} for {clip_id}: {exc}")
            await asyncio.sleep(2)
    raise RuntimeError(f"could not synthesise {clip_id}")


async def main() -> None:
    os.makedirs(OUT_AUDIO, exist_ok=True)
    clips = []
    for clip_id, text in LINES:
        clips.append(await synth(clip_id, text))
        await asyncio.sleep(0.5)
    with open(OUT_JSON, "w", encoding="utf-8") as f:
        json.dump({"voice": VOICE, "clips": clips}, f, indent=1, ensure_ascii=False)
    print(f"wrote {OUT_JSON}, total {sum(c['duration'] for c in clips):.1f}s of speech")


if __name__ == "__main__":
    asyncio.run(main())
