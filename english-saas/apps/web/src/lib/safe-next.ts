export function safeNext(value: string | null | undefined, fallback = "/app"): string {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return fallback;
  // Node/browsers both treat `/\evil.com` as a protocol-relative URL.
  if (value.includes("\\") || /%5c/i.test(value)) return fallback;
  if (/[\u0000-\u001f\u007f]/.test(value)) return fallback;
  return value;
}
