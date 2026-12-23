"use client";
/** Records a short message and turns it into 16 kHz mono WAV, the one format every side agrees on. */
export const MAX_SECONDS = 50;
const RATE = 16_000;

export interface Recording {
  stop: () => Promise<string | null>;
  cancel: () => void;
}
export const canRecord = () => typeof window !== "undefined" && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== "undefined" && typeof OfflineAudioContext !== "undefined";

/** Rejects when the microphone isn't allowed. `stop` gives base64, or null when nothing was heard. */
export async function record(): Promise<Recording> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
  const rec = new MediaRecorder(stream);
  const parts: Blob[] = [];
  rec.ondataavailable = (e) => e.data.size && parts.push(e.data);
  const ended = new Promise<void>((r) => (rec.onstop = () => r()));
  rec.start();
  const off = () => {
    if (rec.state !== "inactive") rec.stop();
    stream.getTracks().forEach((t) => t.stop());
  };
  return {
    cancel: off,
    stop: async () => {
      off();
      await ended;
      if (!parts.length) return null;
      return toWav(await new Blob(parts, { type: rec.mimeType }).arrayBuffer());
    },
  };
}

async function toWav(raw: ArrayBuffer): Promise<string | null> {
  const probe = new OfflineAudioContext(1, 1, RATE);
  const sound = await probe.decodeAudioData(raw); // already at 16 kHz: the context decides
  const n = Math.min(sound.length, MAX_SECONDS * RATE);
  const ctx = new OfflineAudioContext(1, Math.max(1, n), RATE);
  const src = ctx.createBufferSource();
  src.buffer = sound;
  src.connect(ctx.destination);
  src.start();
  const pcm = (await ctx.startRendering()).getChannelData(0);
  if (n < RATE * 0.4 || !pcm.some((v) => Math.abs(v) > 0.012)) return null;
  return base64(wav(pcm));
}

export function wav(pcm: Float32Array): Uint8Array {
  const out = new DataView(new ArrayBuffer(44 + pcm.length * 2));
  const text = (at: number, s: string) => [...s].forEach((c, i) => out.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF");
  out.setUint32(4, 36 + pcm.length * 2, true);
  text(8, "WAVEfmt ");
  out.setUint32(16, 16, true);
  out.setUint16(20, 1, true);
  out.setUint16(22, 1, true);
  out.setUint32(24, RATE, true);
  out.setUint32(28, RATE * 2, true);
  out.setUint16(32, 2, true);
  out.setUint16(34, 16, true);
  text(36, "data");
  out.setUint32(40, pcm.length * 2, true);
  for (let i = 0; i < pcm.length; i++) out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, pcm[i])) * 32767, true);
  return new Uint8Array(out.buffer);
}
export function base64(b: Uint8Array): string {
  let s = "";
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
}
