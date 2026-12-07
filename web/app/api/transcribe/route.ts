import { NextResponse } from "next/server";
import { transcribeWithDeepgram } from "@/lib/deepgram";
import { cuesToSrt, cuesToTxt } from "@/lib/srt";

export const maxDuration = 60;

/** Vercel serverless request body limit is ~4.5MB. Keep a safe margin. */
const MAX_BYTES = 4 * 1024 * 1024;

const ALLOWED = new Set([
  "audio/wav",
  "audio/x-wav",
  "audio/mpeg",
  "audio/mp3",
  "audio/mp4",
  "audio/m4a",
  "audio/x-m4a",
  "audio/aac",
  "audio/ogg",
  "audio/flac",
  "audio/webm",
  "video/mp4",
  "video/webm",
  "application/octet-stream",
]);

function contentTypeFor(file: File): string {
  if (file.type && ALLOWED.has(file.type)) return file.type;
  const name = file.name.toLowerCase();
  if (name.endsWith(".wav")) return "audio/wav";
  if (name.endsWith(".mp3")) return "audio/mpeg";
  if (name.endsWith(".m4a")) return "audio/mp4";
  if (name.endsWith(".mp4")) return "audio/mp4";
  if (name.endsWith(".aac")) return "audio/aac";
  if (name.endsWith(".ogg")) return "audio/ogg";
  if (name.endsWith(".flac")) return "audio/flac";
  if (name.endsWith(".webm")) return "audio/webm";
  return "application/octet-stream";
}

export async function POST(req: Request) {
  const apiKey = process.env.DEEPGRAM_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "DEEPGRAM_API_KEY belum diset di environment Vercel / .env.local",
      },
      { status: 500 },
    );
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json(
      { error: "Body harus multipart form-data dengan field `file`." },
      { status: 400 },
    );
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "Field `file` wajib (audio)." },
      { status: 400 },
    );
  }

  if (file.size <= 0) {
    return NextResponse.json({ error: "File kosong." }, { status: 400 });
  }

  if (file.size > MAX_BYTES) {
    return NextResponse.json(
      {
        error: `File terlalu besar untuk Vercel serverless (${(file.size / 1024 / 1024).toFixed(1)} MB). Batas ~4 MB. Kompres audio atau pakai app Streamlit lokal/Railway untuk file besar.`,
      },
      { status: 413 },
    );
  }

  const model = String(form.get("model") || "nova-3");
  const languageRaw = String(form.get("language") || "").trim();
  const language = languageRaw || null;
  const diarize = String(form.get("diarize") || "") === "true";

  try {
    const bytes = await file.arrayBuffer();
    const result = await transcribeWithDeepgram({
      apiKey,
      bytes,
      contentType: contentTypeFor(file),
      model,
      language,
      diarize,
    });

    const srt = cuesToSrt(result.cues);
    const txt = cuesToTxt(result.cues);

    return NextResponse.json({
      srt,
      txt,
      cues: result.cues,
      meta: {
        language: result.language,
        duration: result.duration,
        requestId: result.requestId,
        model: result.model,
        cueCount: result.cues.filter((c) => c.text.trim()).length,
        filename: file.name,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Transcribe gagal";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
