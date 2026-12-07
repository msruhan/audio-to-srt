"use client";

import { useMemo, useState } from "react";

type Cue = { start: number; end: number; text: string };

type TranscribeResponse = {
  srt: string;
  txt: string;
  cues: Cue[];
  meta: {
    language: string;
    duration: number | null;
    requestId: string | null;
    model: string;
    cueCount: number;
    filename: string;
  };
  error?: string;
};

const LANGS: { label: string; value: string }[] = [
  { label: "Auto-detect", value: "" },
  { label: "Indonesia (id)", value: "id" },
  { label: "English (en)", value: "en" },
  { label: "Japanese (ja)", value: "ja" },
  { label: "Korean (ko)", value: "ko" },
  { label: "Chinese (zh)", value: "zh" },
];

function downloadText(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function Home() {
  const [file, setFile] = useState<File | null>(null);
  const [language, setLanguage] = useState("");
  const [model, setModel] = useState("nova-3");
  const [diarize, setDiarize] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TranscribeResponse | null>(null);

  const previewUrl = useMemo(
    () => (file ? URL.createObjectURL(file) : null),
    [file],
  );

  const stem = file?.name.replace(/\.[^.]+$/, "") || "transcript";

  async function onTranscribe() {
    if (!file) return;
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const body = new FormData();
      body.set("file", file);
      body.set("model", model);
      if (language) body.set("language", language);
      body.set("diarize", diarize ? "true" : "false");

      const resp = await fetch("/api/transcribe", { method: "POST", body });
      const data = (await resp.json()) as TranscribeResponse & {
        error?: string;
      };
      if (!resp.ok) {
        throw new Error(data.error || `HTTP ${resp.status}`);
      }
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal transcribe");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 px-5 py-12 sm:py-16">
      <header className="space-y-3">
        <p className="font-mono text-xs tracking-[0.2em] text-[var(--muted)] uppercase">
          Deepgram · Nova
        </p>
        <h1 className="font-[family-name:var(--font-display)] text-4xl leading-none tracking-tight text-[var(--ink)] sm:text-5xl">
          Audio → SRT
        </h1>
        <p className="max-w-md text-[var(--muted)]">
          Upload audio, dapatkan subtitle ber-timestamp. API key diset di
          server (Vercel env), bukan di browser.
        </p>
      </header>

      <section className="space-y-5 rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-5 sm:p-6">
        <label className="block space-y-2">
          <span className="text-sm font-medium text-[var(--ink)]">
            File audio
          </span>
          <input
            type="file"
            accept=".wav,.mp3,.m4a,.mp4,.aac,.ogg,.flac,.webm,audio/*,video/mp4"
            onChange={(e) => {
              setFile(e.target.files?.[0] ?? null);
              setResult(null);
              setError(null);
            }}
            className="block w-full text-sm text-[var(--muted)] file:mr-4 file:rounded-full file:border-0 file:bg-[var(--accent)] file:px-4 file:py-2 file:text-sm file:font-medium file:text-[var(--accent-ink)] hover:file:brightness-110"
          />
          <span className="block text-xs text-[var(--muted)]">
            Batas Vercel serverless ~4 MB per request. File lebih besar:
            kompres dulu atau pakai app lokal/Railway.
          </span>
        </label>

        {previewUrl && file ? (
          <audio controls src={previewUrl} className="w-full" />
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1.5 text-sm">
            <span className="font-medium text-[var(--ink)]">Bahasa</span>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-[var(--ink)] outline-none focus:border-[var(--accent)]"
            >
              {LANGS.map((l) => (
                <option key={l.label} value={l.value}>
                  {l.label}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1.5 text-sm">
            <span className="font-medium text-[var(--ink)]">Model</span>
            <select
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className="w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-[var(--ink)] outline-none focus:border-[var(--accent)]"
            >
              <option value="nova-3">nova-3</option>
              <option value="nova-2">nova-2</option>
              <option value="enhanced">enhanced</option>
              <option value="base">base</option>
            </select>
          </label>
        </div>

        <label className="flex items-center gap-2 text-sm text-[var(--ink)]">
          <input
            type="checkbox"
            checked={diarize}
            onChange={(e) => setDiarize(e.target.checked)}
            className="size-4 accent-[var(--accent)]"
          />
          Speaker diarization
        </label>

        <button
          type="button"
          disabled={!file || busy}
          onClick={onTranscribe}
          className="w-full rounded-full bg-[var(--accent)] px-5 py-3 text-sm font-semibold text-[var(--accent-ink)] transition enabled:hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {busy ? "Transcribing…" : "Transcribe → SRT"}
        </button>
      </section>

      {error ? (
        <div className="rounded-2xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      ) : null}

      {result ? (
        <section className="space-y-4">
          <p className="text-sm text-[var(--muted)]">
            {result.meta.cueCount} cues · bahasa{" "}
            <code className="font-mono text-[var(--ink)]">
              {result.meta.language}
            </code>{" "}
            · model{" "}
            <code className="font-mono text-[var(--ink)]">
              {result.meta.model}
            </code>
            {result.meta.duration != null
              ? ` · ${result.meta.duration.toFixed(1)}s`
              : ""}
          </p>

          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() =>
                downloadText(
                  `${stem}.srt`,
                  result.srt,
                  "application/x-subrip",
                )
              }
              className="rounded-full bg-[var(--ink)] px-5 py-3 text-sm font-semibold text-[var(--bg)] hover:opacity-90"
            >
              Download .srt
            </button>
            <button
              type="button"
              onClick={() =>
                downloadText(`${stem}.txt`, result.txt, "text/plain")
              }
              className="rounded-full border border-[var(--line)] bg-[var(--panel)] px-5 py-3 text-sm font-semibold text-[var(--ink)] hover:bg-white"
            >
              Download .txt
            </button>
          </div>

          <pre className="max-h-96 overflow-auto rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-4 font-mono text-xs leading-relaxed text-[var(--ink)] whitespace-pre-wrap">
            {result.srt || "(kosong)"}
          </pre>
        </section>
      ) : null}
    </main>
  );
}
