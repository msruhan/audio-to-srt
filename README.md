# Audio → SRT

Convert audio (`.wav` / `.m4a` / `.mp3` / …) into timed `.srt` subtitles.

## Options

| Path | Where | Notes |
|------|--------|--------|
| **`web/`** | Vercel (Next.js + Deepgram) | Recommended for Mac / no GPU. Set `DEEPGRAM_API_KEY` in Vercel env. Root Directory = `web`. |
| Streamlit (`app.py`) | Local / Railway | Deepgram **or** local Whisper |
| CLI (`transcribe.ps1`) | Local | `-Engine deepgram` or `local` |

### Deploy web to Vercel

1. Import this repo in Vercel  
2. **Root Directory:** `web`  
3. Environment variable: `DEEPGRAM_API_KEY`  
4. Deploy  

See [`web/README.md`](web/README.md).

---

## Streamlit / local engines

1. **Deepgram (cloud, recommended for Mac / no GPU)** — Nova-3, fast, pay-per-minute
2. **Local faster-whisper** — private, needs GPU for speed

## Requirements

- Python 3.12+
- [ffmpeg](https://ffmpeg.org/) on `PATH` (local engine / non-WAV)
- For Deepgram: API key from https://console.deepgram.com/signup
- For local: NVIDIA GPU optional; CPU works but slower

## Setup (Windows)

```powershell
cd audio-to-srt
.\setup_local.ps1
copy .env.example .env
# edit .env → set DEEPGRAM_API_KEY=...
```

## Web UI

```powershell
.\run_web.ps1
```

Open http://localhost:8501 — pilih engine Deepgram atau Lokal, upload audio, download `.srt`.

## CLI

```powershell
# Deepgram cloud
.\transcribe.ps1 -Engine deepgram -Audio "C:\path\to\file.m4a" -Language id -Txt

# Local Whisper
.\transcribe.ps1 -Engine local -Audio "C:\path\to\file.m4a" -Language id -Vad -Txt
```

## Project layout

| File | Role |
|------|------|
| `app.py` | Streamlit web UI |
| `transcribe_deepgram.py` | Deepgram pre-recorded → SRT |
| `transcribe_local.py` | Local Whisper → SRT |
| `transcribe.ps1` | CLI wrapper |
| `setup_local.ps1` | Create venv + install deps |
| `run_web.ps1` | Start Streamlit |
| `.env.example` | API key template |

`.venv` and `.env` are not committed.
