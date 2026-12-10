/*
 * « Réponse vocale »: what the careers page records, and how it names the
 * file. The server sniffs the bytes (WebM, OGG, MP4/M4A, MP3, AAC, WAV) and
 * takes 8 MB and 2 minutes at most.
 */

/** The longest recording: it stops by itself there. */
export const VOICE_MAX_SECONDS = 120;
export const VOICE_MAX_BYTES = 8 * 1024 * 1024;

/** Opus in WebM (Chrome, Firefox, Android), else AAC in MP4 (Safari, iPhone). */
const RECORDING_TYPES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];

/** The first type the browser records; undefined: its own default. */
export function recordingType(isSupported: (type: string) => boolean): string | undefined {
  return RECORDING_TYPES.find((type) => {
    try {
      return isSupported(type);
    } catch {
      return false;
    }
  });
}

/** The file's extension for a recorded or picked type (« audio/webm;codecs=opus » → webm). */
export function audioExtension(type: string): string {
  const base = type.split(";")[0]?.trim().toLowerCase() ?? "";
  if (base.endsWith("/mp4") || base.endsWith("/x-m4a") || base.endsWith("/m4a")) return "m4a";
  if (base.endsWith("/ogg")) return "ogg";
  if (base.endsWith("/mpeg") || base.endsWith("/mp3")) return "mp3";
  if (base.endsWith("/aac")) return "aac";
  if (base.endsWith("/wav") || base.endsWith("/x-wav") || base.endsWith("/wave")) return "wav";
  return "webm";
}

/** Seconds as « 1:05 ». */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/**
 * Whether this browser can record here. In-app browsers (Facebook,
 * Instagram…) and old phones often cannot: a file picker stands in.
 */
export function canRecord(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.MediaRecorder !== "undefined" &&
    typeof navigator !== "undefined" &&
    typeof navigator.mediaDevices?.getUserMedia === "function"
  );
}
