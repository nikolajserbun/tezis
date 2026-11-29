import "server-only";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";

const uploadsDir = path.join(process.cwd(), "public", "uploads", "speech");

export async function saveAudioInput(input: { audioUrl?: string; audioDataUrl?: string; userId: string }) {
  const src = input.audioDataUrl ?? input.audioUrl;
  if (!src) throw new Error("audioUrl or audioDataUrl is required");
  if (!src.startsWith("data:")) return { audioUrl: src, stored: false };

  const m = src.match(/^data:([^;]+);base64,(.+)$/);
  if (!m) throw new Error("Invalid data URL");
  const mime = m[1].toLowerCase();
  // Serverless filesystems are read-only and ephemeral. Keep the data URL in
  // the database until an object-storage adapter (S3/Blob) is configured.
  if (process.env.VERCEL === "1" || process.env.AUDIO_STORAGE === "db") {
    if (m[2].length > 2_000_000) throw new Error("Audio file is too large (max ~1.5 MB)");
    return { audioUrl: src, stored: false, mimeType: mime };
  }
  const buf = Buffer.from(m[2], "base64");
  const ext = mime.includes("wav") ? "wav" : mime.includes("mpeg") || mime.includes("mp3") ? "mp3" : mime.includes("ogg") ? "ogg" : mime.includes("mp4") ? "mp4" : "webm";
  await mkdir(uploadsDir, { recursive: true });
  const name = `${Date.now()}-${input.userId.slice(0, 8)}-${crypto.randomBytes(6).toString("hex")}.${ext}`;
  const file = path.join(uploadsDir, name);
  await writeFile(file, buf);
  return { audioUrl: `/uploads/speech/${name}`, stored: true, mimeType: mime, bytes: buf.length };
}