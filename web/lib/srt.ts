export type Cue = {
  start: number;
  end: number;
  text: string;
};

export function formatSrtTimestamp(seconds: number): string {
  const msTotal = Math.max(0, Math.round(seconds * 1000));
  const hours = Math.floor(msTotal / 3_600_000);
  const minutes = Math.floor((msTotal % 3_600_000) / 60_000);
  const secs = Math.floor((msTotal % 60_000) / 1000);
  const ms = msTotal % 1000;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")},${String(ms).padStart(3, "0")}`;
}

export function cuesToSrt(cues: Cue[]): string {
  const lines: string[] = [];
  let i = 1;
  for (const cue of cues) {
    const text = cue.text.trim();
    if (!text) continue;
    lines.push(String(i));
    lines.push(
      `${formatSrtTimestamp(cue.start)} --> ${formatSrtTimestamp(cue.end)}`,
    );
    lines.push(text);
    lines.push("");
    i += 1;
  }
  return lines.join("\n");
}

export function cuesToTxt(cues: Cue[]): string {
  return cues
    .map((c) => c.text.trim())
    .filter(Boolean)
    .join("\n");
}
