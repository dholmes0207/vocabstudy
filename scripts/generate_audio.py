#!/usr/bin/env python3
"""
Pre-render high-quality Neural TTS audio for a VocaStudy language pack using
edge-tts (Microsoft Edge online neural voices — free, no API key).

Supports MULTIPLE voices. For each voice it writes:
  public/audio/<code>/<voiceKey>/w<id>.mp3   -> the headword
  public/audio/<code>/<voiceKey>/e<id>.mp3   -> the example sentence
and a manifest the app reads to offer a voice picker:
  public/audio/<code>/index.json  -> { "default": <key>, "voices": [...] }

The clips are not committed: the R2 bucket that serves /audio/* is their only
home (docs/design/audio-r2.md). The workflow "Generate audio" lists what the
bucket has, passes it with --have, records only what is missing or stale into
public/audio (ignored by git) and uploads that. Only the manifest and the
record of example sentences (scripts/audio-texts/) stay in the repository.

The app plays the clips (letting the user choose a voice) and only falls back
to the browser's Web Speech API when a clip is missing. The script is
resumable — it skips clips that already exist locally or in the bucket.

Example clips must say what the card shows. The sentence each clip was recorded
from is kept in scripts/audio-texts/<code>.json; when an example is rewritten
(scripts/patch_words.py) the next run notices the mismatch and re-records just
that clip, for every voice. src/lib/packAudio.test.ts fails while any clip is
stale; --check (with --have) fails while any clip is missing from the bucket. `--seed-texts` records the current sentences for clips that already
exist, without synthesising anything (one-off bootstrap).

Usage:
  python3 scripts/generate_audio.py                     # all voices, words+examples (en)
  python3 scripts/generate_audio.py --code ko           # Korean pack, its own voices
  python3 scripts/generate_audio.py --voices aria       # only the "aria" voice
  python3 scripts/generate_audio.py --code en --no-examples
  python3 scripts/generate_audio.py --limit 20          # quick test on first 20
  python3 scripts/generate_audio.py --seed-texts        # bootstrap the sentence record
  python3 scripts/generate_audio.py --code ko --have have.txt          # skip what the bucket has
  python3 scripts/generate_audio.py --code ko --have have.txt --check  # list clips still missing

To add/change voices, edit VOICES_BY_CODE below (pick from `edge-tts --list-voices`).
Requires: pip install edge-tts
"""
import argparse
import asyncio
import json
import os
import sys

import edge_tts

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# Voices offered to the user, per language pack. First entry is the default.
# `key` is the folder name and the value stored in settings; `label` is shown in
# the UI. Keys are unique across packs, so a saved choice never points at a
# voice of another language.
VOICES_BY_CODE = {
    "en": [
        {"key": "aria", "voice": "en-US-AriaNeural", "label": "Aria — Nữ (Mỹ) 🇺🇸", "gender": "female"},
        {"key": "guy", "voice": "en-US-GuyNeural", "label": "Guy — Nam (Mỹ) 🇺🇸", "gender": "male"},
    ],
    "ko": [
        {"key": "sunhi", "voice": "ko-KR-SunHiNeural", "label": "SunHi — Nữ (Seoul) 🇰🇷", "gender": "female"},
        {"key": "injoon", "voice": "ko-KR-InJoonNeural", "label": "InJoon — Nam (Seoul) 🇰🇷", "gender": "male"},
    ],
    "zh": [
        {"key": "xiaoxiao", "voice": "zh-CN-XiaoxiaoNeural", "label": "Xiaoxiao — Nữ (Phổ thông) 🇨🇳", "gender": "female"},
        {"key": "yunxi", "voice": "zh-CN-YunxiNeural", "label": "Yunxi — Nam (Phổ thông) 🇨🇳", "gender": "male"},
    ],
}


def voices_for(code: str) -> list[dict]:
    if code not in VOICES_BY_CODE:
        sys.exit(f"No voices for pack '{code}'. Add them to VOICES_BY_CODE.")
    return VOICES_BY_CODE[code]


def speakable(text: str) -> str:
    # Chinese examples carry zero-width spaces between words (for tap-to-look-up);
    # they are not for the voice.
    return text.replace("\u200b", "")

# Optional per-word pronunciation overrides for the WORD clip (examples always
# read naturally in context). Map a headword to the exact text to synthesize.
# NOTE: a lone "a" is read by every TTS as the letter name /eɪ/ rather than the
# article /ə/; adding a carrier word ("a dog") is the only way to get the article
# sound, but per user preference we keep "a / an" read plainly (no override).
PRON_OVERRIDES: dict[str, str] = {}


def load_have(path: str | None) -> set[str]:
    """Bucket keys already recorded ("ko/sunhi/w12.mp3"), one per line."""
    if not path:
        return set()
    with open(path, encoding="utf-8") as f:
        return {line.strip() for line in f if line.strip()}


def clip_exists(code: str, voice: str, name: str, have: set[str]) -> bool:
    """The clip is on disk (just recorded) or already in the bucket."""
    key = f"{code}/{voice}/{name}"
    return key in have or os.path.exists(os.path.join(ROOT, "public", "audio", key))


def word_text(word: str) -> str:
    if word in PRON_OVERRIDES:
        return PRON_OVERRIDES[word]
    # "anybody / anyone" -> "anybody, anyone" so the voice doesn't read a slash.
    return ", ".join(speakable(p).strip() for p in word.split("/") if p.strip())


async def synth(text: str, path: str, voice: str, rate: str, sem: asyncio.Semaphore) -> bool:
    async with sem:
        for attempt in range(3):
            try:
                communicate = edge_tts.Communicate(text, voice, rate=rate)
                await communicate.save(path)
                if os.path.getsize(path) > 0:
                    return True
            except Exception as e:  # network hiccup -> retry
                if attempt == 2:
                    print(f"  ! failed: {path} ({e})", file=sys.stderr)
                await asyncio.sleep(1.5 * (attempt + 1))
        return False


async def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--code", default="en", help="language pack code (default en)")
    ap.add_argument("--voices", default="", help="comma-separated voice keys (default: all in VOICES)")
    ap.add_argument("--rate", default="+0%", help="speaking rate, e.g. -10%")
    ap.add_argument("--concurrency", type=int, default=8)
    ap.add_argument("--limit", type=int, default=0, help="only first N words (0 = all)")
    ap.add_argument("--no-examples", action="store_true", help="skip example sentences")
    ap.add_argument("--seed-texts", action="store_true", help="record current sentences for existing clips, synthesise nothing")
    ap.add_argument("--have", help="file of bucket keys already recorded, one per line")
    ap.add_argument("--check", action="store_true", help="only list clips missing from --have and disk; fail if any")
    args = ap.parse_args()

    all_voices = voices_for(args.code)
    selected = set(k.strip() for k in args.voices.split(",") if k.strip())
    voices = [v for v in all_voices if not selected or v["key"] in selected]
    if not voices:
        sys.exit(f"No matching voices. Available keys: {[v['key'] for v in all_voices]}")

    pack_path = os.path.join(ROOT, "public", "data", f"{args.code}.json")
    with open(pack_path, encoding="utf-8") as f:
        pack = json.load(f)
    words = pack["words"]
    if args.limit:
        words = words[: args.limit]

    code_dir = os.path.join(ROOT, "public", "audio", args.code)
    os.makedirs(code_dir, exist_ok=True)

    # Write/refresh the voice manifest the app reads.
    manifest = {"default": all_voices[0]["key"], "voices": [{"key": v["key"], "label": v["label"], "voice": v["voice"], "gender": v["gender"]} for v in all_voices]}
    with open(os.path.join(code_dir, "index.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)

    # Which sentence each example clip was recorded from (shared by all voices).
    texts_path = os.path.join(ROOT, "scripts", "audio-texts", f"{args.code}.json")
    os.makedirs(os.path.dirname(texts_path), exist_ok=True)
    texts: dict[str, str] = {}
    if os.path.exists(texts_path):
        with open(texts_path, encoding="utf-8") as f:
            texts = json.load(f)

    def save_texts() -> None:
        ordered = {k: texts[k] for k in sorted(texts, key=int)}
        with open(texts_path, "w", encoding="utf-8") as f:
            json.dump(ordered, f, ensure_ascii=False, indent=2)
            f.write("\n")

    have = load_have(args.have)

    if args.check:
        missing = [
            f"{args.code}/{v['key']}/{kind}{w['id']}.mp3"
            for v in voices
            for w in words
            for kind in (["w", "e"] if w.get("exampleEn") and not args.no_examples else ["w"])
            if not clip_exists(args.code, v["key"], f"{kind}{w['id']}.mp3", have)
        ]
        for key in missing[:20]:
            print(f"  missing: {key}", file=sys.stderr)
        if missing:
            sys.exit(f"{len(missing)} clip(s) missing — run the script again to record them.")
        print(f"All {len(words)} words have their clips in {len(voices)} voice(s).")
        return

    if args.seed_texts:
        seeded = 0
        for w in words:
            clips_ok = all(clip_exists(args.code, v["key"], f"e{w['id']}.mp3", have) for v in all_voices)
            if w.get("exampleEn") and clips_ok and str(w["id"]) not in texts:
                texts[str(w["id"])] = w["exampleEn"]
                seeded += 1
        save_texts()
        print(f"Seeded {seeded} sentence(s) into {os.path.relpath(texts_path, ROOT)}.")
        return

    sem = asyncio.Semaphore(args.concurrency)
    tasks = []
    paths: list[str] = []
    # id -> list of pending example tasks; the record is updated only when every
    # voice re-recorded the new sentence.
    example_jobs: dict[str, list] = {}
    for v in voices:
        out_dir = os.path.join(code_dir, v["key"])
        os.makedirs(out_dir, exist_ok=True)
        for w in words:
            wid = w["id"]
            wpath = os.path.join(out_dir, f"w{wid}.mp3")
            if not clip_exists(args.code, v["key"], f"w{wid}.mp3", have):
                tasks.append(asyncio.ensure_future(synth(word_text(w["word"]), wpath, v["voice"], args.rate, sem)))
                paths.append(wpath)
            if not args.no_examples and w.get("exampleEn"):
                epath = os.path.join(out_dir, f"e{wid}.mp3")
                stale = texts.get(str(wid)) != w["exampleEn"]
                if stale or not clip_exists(args.code, v["key"], f"e{wid}.mp3", have):
                    task = asyncio.ensure_future(synth(speakable(w["exampleEn"]), epath, v["voice"], args.rate, sem))
                    example_jobs.setdefault(str(wid), []).append(task)
                    tasks.append(task)
                    paths.append(epath)

    planned = len(tasks)
    print(f"Voices: {[v['key'] for v in voices]} | words: {len(words)} | files to generate: {planned}")
    if not tasks:
        print("Nothing to do — all files already exist and match their sentences.")
        return

    done = 0
    for coro in asyncio.as_completed(tasks):
        await coro
        done += 1
        if done % 100 == 0 or done == planned:
            print(f"  {done}/{planned} generated…", flush=True)

    by_id = {str(w["id"]): w for w in words}
    for wid, jobs in example_jobs.items():
        if all(j.result() for j in jobs) and len(jobs) == len(voices) == len(all_voices):
            texts[wid] = by_id[wid]["exampleEn"]
    save_texts()

    # A failed clip may leave an empty or cut-off file: never let it be uploaded.
    failed = [p for p, t in zip(paths, tasks) if not t.result()]
    for p in failed:
        if os.path.exists(p):
            os.remove(p)
    print(f"Done. Recorded {planned - len(failed)} clip(s) into public/audio/{args.code}/, {len(failed)} failed.")


if __name__ == "__main__":
    asyncio.run(main())
