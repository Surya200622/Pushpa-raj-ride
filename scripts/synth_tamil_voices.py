import asyncio
import json
import shutil
import sys
from pathlib import Path

import edge_tts

SRC_MAP = Path("d:/download/gully-rush-coimbatore/scripts/.kanpur_voice_source.json")
TRANS_MAP = Path("d:/download/gully-rush-coimbatore/scripts/.tamil_translations.json")
DONE_PATH = Path("d:/download/gully-rush-coimbatore/scripts/.tamil_synth_done.json")
KANPUR_VOICE_DIR = Path("d:/download/gully-rush-coimbatore/kanpur-game-main/audio/voice")
DIST_VOICE_DIR = Path("d:/download/gully-rush-coimbatore/dist/kanpur-game/audio/voice")


def pick_voice_params(voice_tag: str, gender: str, mood: str, file_name: str):
    """Natural human-sounding Tamil neural voices with ZERO pitch warping."""
    v = (voice_tag or "").lower()
    m = (mood or "").lower()
    h = sum(ord(c) for c in (file_name or ""))

    if gender == "f":
        # Primary: Indian Tamil PallaviNeural (most natural Tamil Nadu tone)
        # Secondary: Singapore Tamil VenbaNeural (clean conversational variety)
        if "radio" in v or "aunty" in v or "elder" in v or "old" in v:
            voice = "ta-IN-PallaviNeural"
        elif "2" in v or "girl" in v or "student" in v or "young" in v:
            voice = "ta-SG-VenbaNeural" if (h % 3 == 0) else "ta-IN-PallaviNeural"
        else:
            voice = "ta-IN-PallaviNeural" if (h % 4 != 0) else "ta-SG-VenbaNeural"

        # NO pitch warping — keep neural prosody 100% natural!
        pitch = "+0Hz"
        if "angry" in m or "shout" in m or "shouting" in m or "excited" in m or "hurt" in m:
            rate = "+4%"
        elif "calm" in m or "sad" in m or "tired" in m:
            rate = "-2%"
        else:
            rate = "+0%"
        return voice, pitch, rate

    # Male cast: Primary Indian Tamil ValluvarNeural (authentic TN accent)
    # Variety: Singapore Tamil AnbuNeural for young/secondary characters (natural conversational tone)
    if "radio" in v or "deep" in v or "police" in v or "havaldar" in v or "chacha" in v or "uncle" in v or "old" in v or "elder" in v:
        voice = "ta-IN-ValluvarNeural"
    elif "young" in v or "student" in v or "bablu" in v or "2" in v or "thin" in v:
        voice = "ta-SG-AnbuNeural" if (h % 3 == 0) else "ta-IN-ValluvarNeural"
    else:
        voice = "ta-IN-ValluvarNeural" if (h % 4 != 0) else "ta-SG-AnbuNeural"

    # ZERO pitch shift — artificial -14Hz/+8Hz shifts made the old audio sound robotic!
    pitch = "+0Hz"
    if "shouting" in m or "angry" in m or "excited" in m or "hurt" in m:
        rate = "+4%"
    elif "calm" in m or "sad" in m or "tired" in m:
        rate = "-2%"
    elif "old" in v or "elder" in v or "chacha" in v:
        rate = "-2%"
    else:
        rate = "+0%"
    return voice, pitch, rate


async def synth_one(sem, key, entry, text_ta, done_set, stats):
    out_file = KANPUR_VOICE_DIR / Path(entry["file"]).name
    dist_file = DIST_VOICE_DIR / Path(entry["file"]).name
    voice, pitch, rate = pick_voice_params(
        entry.get("voice", ""),
        entry.get("gender", "m"),
        entry.get("mood", ""),
        entry.get("file", ""),
    )

    async with sem:
        for attempt in range(1, 5):
            try:
                tmp_file = out_file.with_suffix(".tmp.mp3")
                comm = edge_tts.Communicate(text=text_ta, voice=voice, rate=rate, pitch=pitch)
                await comm.save(str(tmp_file))
                if tmp_file.stat().st_size < 512:
                    raise RuntimeError("Generated MP3 too small")
                shutil.move(str(tmp_file), str(out_file))
                if DIST_VOICE_DIR.exists():
                    shutil.copy2(str(out_file), str(dist_file))
                done_set.add(key)
                stats["ok"] += 1
                if stats["ok"] % 100 == 0 or stats["ok"] == stats["total"]:
                    print(f"Synthesized {stats['ok']}/{stats['total']} (fail={stats['fail']})", flush=True)
                    DONE_PATH.write_text(json.dumps(sorted(done_set)), encoding="utf-8")
                return
            except Exception as e:
                if attempt == 4:
                    stats["fail"] += 1
                    print(f"FAIL {key} ({voice}): {e}", flush=True)
                else:
                    await asyncio.sleep(0.8 * attempt)


async def main():
    source = json.loads(SRC_MAP.read_text(encoding="utf-8"))
    trans = json.loads(TRANS_MAP.read_text(encoding="utf-8"))
    done_set = set(json.loads(DONE_PATH.read_text(encoding="utf-8"))) if DONE_PATH.exists() else set()

    KANPUR_VOICE_DIR.mkdir(parents=True, exist_ok=True)
    jobs = []
    for key, entry in source.items():
        if key in done_set:
            continue
        ta = trans.get(entry.get("hi", ""), "").strip() or entry.get("presetTa", "").strip()
        if not ta:
            ta = "கொஞ்சம் பாத்து போங்கண்ணா!" if entry.get("gender") == "f" else "என்னங்கண்ணா, பாத்து போங்க!"
        jobs.append((key, entry, ta))

    stats = {"ok": 0, "fail": 0, "total": len(jobs)}
    print(f"Already done={len(done_set)}, To synthesize={len(jobs)}", flush=True)
    if not jobs:
        print("All voices already synthesized!")
        return

    sem = asyncio.Semaphore(10)
    await asyncio.gather(*(synth_one(sem, k, e, t, done_set, stats) for k, e, t in jobs))
    DONE_PATH.write_text(json.dumps(sorted(done_set)), encoding="utf-8")
    print(f"COMPLETE! ok={stats['ok']}, fail={stats['fail']}, totalDone={len(done_set)}", flush=True)


if __name__ == "__main__":
    if sys.platform == "win32":
        asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())
    asyncio.run(main())
