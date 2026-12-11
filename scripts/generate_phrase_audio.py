#!/usr/bin/env python3
"""
Pre-render neural TTS for the everyday-phrases pack ("Mẫu câu giao tiếp"),
in the same voices as the word audio (see generate_audio.py).

Writes public/audio/<code>/<voiceKey>/p<id>.mp3 for every phrase in
public/data/phrases/<code>.json. The clips are not committed: they go to the R2
bucket (docs/design/audio-r2.md), and --have lists what it already holds.
Resumable: clips on disk or in the bucket are skipped unless the phrase text
changed — the text each clip was recorded from is kept in
scripts/audio-texts/phrases-<code>.json, and src/lib/packAudio.test.ts fails
while any clip is stale; --check fails while any clip is missing.

Usage:
  python3 scripts/generate_phrase_audio.py            # en, all voices
  python3 scripts/generate_phrase_audio.py --code en --voices aria
  python3 scripts/generate_phrase_audio.py --code ko  # Korean phrases, Korean voices
  python3 scripts/generate_phrase_audio.py --code ko --have have.txt --check
Requires: pip install edge-tts
"""
import argparse
import asyncio
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from generate_audio import ROOT, clip_exists, load_have, speakable, synth, voices_for  # noqa: E402


async def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--code", default="en")
    ap.add_argument("--voices", nargs="*", help="voice keys (default: all)")
    ap.add_argument("--rate", default="-5%", help="a touch slower than normal speech")
    ap.add_argument("--have", help="file of bucket keys already recorded, one per line")
    ap.add_argument("--check", action="store_true", help="only list clips missing from --have and disk; fail if any")
    args = ap.parse_args()
    have = load_have(args.have)

    pack_path = os.path.join(ROOT, "public", "data", "phrases", f"{args.code}.json")
    with open(pack_path, encoding="utf-8") as f:
        pack = json.load(f)
    phrases = [p for t in pack["topics"] for p in t["phrases"]]

    texts_path = os.path.join(ROOT, "scripts", "audio-texts", f"phrases-{args.code}.json")
    recorded: dict[str, str] = {}
    if os.path.exists(texts_path):
        with open(texts_path, encoding="utf-8") as f:
            recorded = json.load(f)

    voices = [v for v in voices_for(args.code) if not args.voices or v["key"] in args.voices]

    if args.check:
        missing = [
            f"{args.code}/{v['key']}/p{p['id']}.mp3"
            for v in voices
            for p in phrases
            if not clip_exists(args.code, v["key"], f"p{p['id']}.mp3", have)
        ]
        for key in missing[:20]:
            print(f"  missing: {key}", file=sys.stderr)
        if missing:
            sys.exit(f"{len(missing)} phrase clip(s) missing — run the script again to record them.")
        print(f"All {len(phrases)} phrases have their clips in {len(voices)} voice(s).")
        return

    sem = asyncio.Semaphore(6)
    jobs = []
    paths: list[str] = []
    for v in voices:
        folder = os.path.join(ROOT, "public", "audio", args.code, v["key"])
        os.makedirs(folder, exist_ok=True)
        for p in phrases:
            path = os.path.join(folder, f"p{p['id']}.mp3")
            fresh = (
                clip_exists(args.code, v["key"], f"p{p['id']}.mp3", have)
                and recorded.get(str(p["id"])) == p["en"]
            )
            if not fresh:
                jobs.append(synth(speakable(p["en"]), path, v["voice"], args.rate, sem))
                paths.append(path)

    print(f"{len(phrases)} phrases × {len(voices)} voices — {len(jobs)} clips to record")
    results = await asyncio.gather(*jobs)
    if not all(results):
        for path, ok in zip(paths, results):  # never upload a broken file
            if not ok and os.path.exists(path):
                os.remove(path)
        sys.exit("some clips failed — run again to retry")

    for p in phrases:
        recorded[str(p["id"])] = p["en"]
    with open(texts_path, "w", encoding="utf-8") as f:
        json.dump(dict(sorted(recorded.items(), key=lambda kv: int(kv[0]))), f, ensure_ascii=False, indent=1)
        f.write("\n")
    print("Done.")


if __name__ == "__main__":
    asyncio.run(main())
