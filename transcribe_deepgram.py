#!/usr/bin/env python3
"""Cloud audio → SRT via Deepgram pre-recorded API (nova-3)."""

from __future__ import annotations

import argparse
import mimetypes
import os
import sys
from dataclasses import dataclass
from pathlib import Path

import httpx

from transcribe_local import (
    SUPPORTED_EXTS,
    segments_to_srt,
    segments_to_txt,
    write_srt,
)

DEEPGRAM_LISTEN = "https://api.deepgram.com/v1/listen"

# Deepgram expects specific Content-Types for some containers.
CONTENT_TYPES = {
    ".wav": "audio/wav",
    ".mp3": "audio/mpeg",
    ".m4a": "audio/mp4",
    ".mp4": "audio/mp4",
    ".aac": "audio/aac",
    ".ogg": "audio/ogg",
    ".flac": "audio/flac",
    ".webm": "audio/webm",
    ".wma": "audio/x-ms-wma",
}


@dataclass
class Segment:
    start: float
    end: float
    text: str


def get_api_key(explicit: str | None = None) -> str:
    key = (explicit or os.environ.get("DEEPGRAM_API_KEY") or "").strip()
    if not key:
        raise RuntimeError(
            "DEEPGRAM_API_KEY belum diset. "
            "Buat key di https://console.deepgram.com/  lalu set env "
            "atau isi di sidebar UI."
        )
    return key


def _content_type(path: Path) -> str:
    suffix = path.suffix.lower()
    if suffix in CONTENT_TYPES:
        return CONTENT_TYPES[suffix]
    guessed, _ = mimetypes.guess_type(str(path))
    return guessed or "application/octet-stream"


def _utterances_to_segments(payload: dict) -> list[Segment]:
    results = payload.get("results") or {}
    utterances = results.get("utterances") or []
    segments: list[Segment] = []
    for utt in utterances:
        text = (utt.get("transcript") or "").strip()
        if not text:
            continue
        speaker = utt.get("speaker")
        if speaker is not None:
            text = f"[Speaker {speaker}] {text}"
        segments.append(
            Segment(
                start=float(utt.get("start") or 0.0),
                end=float(utt.get("end") or 0.0),
                text=text,
            )
        )
    if segments:
        return segments

    # Fallback: whole alternative as one cue (rare if utterances enabled).
    channels = results.get("channels") or []
    if not channels:
        return []
    alt = (channels[0].get("alternatives") or [{}])[0]
    text = (alt.get("transcript") or "").strip()
    words = alt.get("words") or []
    if not text:
        return []
    start = float(words[0]["start"]) if words else 0.0
    end = float(words[-1]["end"]) if words else float(
        (payload.get("metadata") or {}).get("duration") or 0.0
    )
    return [Segment(start=start, end=end, text=text)]


def transcribe_file(
    audio: Path,
    *,
    api_key: str | None = None,
    model: str = "nova-3",
    language: str | None = None,
    diarize: bool = False,
    timeout_s: float = 600.0,
) -> tuple[list[Segment], dict]:
    """Upload a local file to Deepgram; return (segments, meta)."""
    audio = audio.resolve()
    if not audio.is_file():
        raise FileNotFoundError(f"File not found: {audio}")
    if audio.suffix.lower() not in SUPPORTED_EXTS:
        raise ValueError(
            f"Unsupported extension {audio.suffix}. "
            f"Supported: {', '.join(sorted(SUPPORTED_EXTS))}"
        )

    key = get_api_key(api_key)
    params: dict[str, str | bool] = {
        "model": model,
        "smart_format": "true",
        "punctuate": "true",
        "utterances": "true",
    }
    if language:
        params["language"] = language
    if diarize:
        params["diarize"] = "true"

    headers = {
        "Authorization": f"Token {key}",
        "Content-Type": _content_type(audio),
    }

    with audio.open("rb") as fh:
        with httpx.Client(timeout=timeout_s) as client:
            resp = client.post(
                DEEPGRAM_LISTEN,
                params=params,
                headers=headers,
                content=fh.read(),
            )

    if resp.status_code >= 400:
        detail = resp.text[:800]
        raise RuntimeError(f"Deepgram HTTP {resp.status_code}: {detail}")

    payload = resp.json()
    segments = _utterances_to_segments(payload)
    meta = {
        "language": language
        or (
            ((payload.get("results") or {}).get("channels") or [{}])[0]
            .get("detected_language")
            or language
            or "unknown"
        ),
        "language_probability": 1.0,
        "device": "deepgram",
        "compute_type": "cloud",
        "model": model,
        "request_id": (payload.get("metadata") or {}).get("request_id"),
        "duration": (payload.get("metadata") or {}).get("duration"),
    }
    return segments, meta


def parse_args() -> argparse.Namespace:
    p = argparse.ArgumentParser(description="Transcribe audio to SRT via Deepgram.")
    p.add_argument("audio", type=Path)
    p.add_argument("-o", "--out", type=Path, default=None)
    p.add_argument("--model", default="nova-3")
    p.add_argument("--language", default=None, help="e.g. id / en (omit = auto)")
    p.add_argument("--diarize", action="store_true")
    p.add_argument("--txt", action="store_true")
    p.add_argument("--api-key", default=None, help="Override DEEPGRAM_API_KEY")
    return p.parse_args()


def main() -> int:
    args = parse_args()
    audio = args.audio.resolve()
    out_srt = args.out.resolve() if args.out else audio.with_suffix(".srt")
    out_srt.parent.mkdir(parents=True, exist_ok=True)

    print(f"Deepgram model: {args.model}")
    print(f"Input: {audio}")
    segments, meta = transcribe_file(
        audio,
        api_key=args.api_key,
        model=args.model,
        language=args.language,
        diarize=args.diarize,
    )
    print(
        f"Language: {meta['language']} · duration={meta.get('duration')}s · "
        f"request_id={meta.get('request_id')}"
    )
    write_srt(segments, out_srt)
    print(f"Wrote SRT: {out_srt} ({len(segments)} cues)")
    if args.txt:
        out_txt = out_srt.with_suffix(".txt")
        out_txt.write_text(segments_to_txt(segments), encoding="utf-8")
        print(f"Wrote TXT: {out_txt}")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as exc:
        print(f"Error: {exc}", file=sys.stderr)
        sys.exit(1)
