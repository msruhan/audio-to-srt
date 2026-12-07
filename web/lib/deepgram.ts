import { type Cue } from "./srt";

const DEEPGRAM_LISTEN = "https://api.deepgram.com/v1/listen";

export type DeepgramResult = {
  cues: Cue[];
  language: string;
  duration: number | null;
  requestId: string | null;
  model: string;
};

type DeepgramResponse = {
  metadata?: {
    request_id?: string;
    duration?: number;
  };
  results?: {
    utterances?: Array<{
      start?: number;
      end?: number;
      transcript?: string;
      speaker?: number;
    }>;
    channels?: Array<{
      detected_language?: string;
      alternatives?: Array<{
        transcript?: string;
        words?: Array<{ start: number; end: number }>;
      }>;
    }>;
  };
};

function utterancesToCues(payload: DeepgramResponse): Cue[] {
  const utterances = payload.results?.utterances ?? [];
  const cues: Cue[] = [];
  for (const utt of utterances) {
    let text = (utt.transcript ?? "").trim();
    if (!text) continue;
    if (utt.speaker !== undefined && utt.speaker !== null) {
      text = `[Speaker ${utt.speaker}] ${text}`;
    }
    cues.push({
      start: Number(utt.start ?? 0),
      end: Number(utt.end ?? 0),
      text,
    });
  }
  if (cues.length) return cues;

  const alt = payload.results?.channels?.[0]?.alternatives?.[0];
  const text = (alt?.transcript ?? "").trim();
  if (!text) return [];
  const words = alt?.words ?? [];
  const start = words[0]?.start ?? 0;
  const end = words.at(-1)?.end ?? payload.metadata?.duration ?? 0;
  return [{ start, end, text }];
}

export async function transcribeWithDeepgram(options: {
  apiKey: string;
  bytes: ArrayBuffer;
  contentType: string;
  model?: string;
  language?: string | null;
  diarize?: boolean;
}): Promise<DeepgramResult> {
  const model = options.model ?? "nova-3";
  const params = new URLSearchParams({
    model,
    smart_format: "true",
    punctuate: "true",
    utterances: "true",
  });
  if (options.language) params.set("language", options.language);
  if (options.diarize) params.set("diarize", "true");

  const resp = await fetch(`${DEEPGRAM_LISTEN}?${params}`, {
    method: "POST",
    headers: {
      Authorization: `Token ${options.apiKey}`,
      "Content-Type": options.contentType || "application/octet-stream",
    },
    body: options.bytes,
  });

  if (!resp.ok) {
    const detail = (await resp.text()).slice(0, 800);
    throw new Error(`Deepgram HTTP ${resp.status}: ${detail}`);
  }

  const payload = (await resp.json()) as DeepgramResponse;
  const cues = utterancesToCues(payload);
  return {
    cues,
    language:
      options.language ||
      payload.results?.channels?.[0]?.detected_language ||
      "unknown",
    duration: payload.metadata?.duration ?? null,
    requestId: payload.metadata?.request_id ?? null,
    model,
  };
}
