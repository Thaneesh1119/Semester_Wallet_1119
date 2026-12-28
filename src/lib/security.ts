import { SUPPORTED_UPLOAD_EXTENSIONS } from "./constants";

export const MAX_UPLOAD_BYTES = (Number(process.env.NEXT_PUBLIC_MAX_UPLOAD_MB) || 25) * 1024 * 1024;

export interface FileValidationResult {
  valid: boolean;
  error?: string;
  extension: string;
}

export function validateUploadFile(file: { name: string; size: number; type?: string }): FileValidationResult {
  const lower = file.name.toLowerCase();
  const dotIdx = lower.lastIndexOf(".");
  const ext = dotIdx >= 0 ? lower.slice(dotIdx) : "";

  if (!SUPPORTED_UPLOAD_EXTENSIONS.includes(ext as (typeof SUPPORTED_UPLOAD_EXTENSIONS)[number])) {
    return {
      valid: false,
      extension: ext,
      error: `Unsupported file format "${ext || "unknown"}". Allowed formats: PDF, DOCX, PPTX, XLSX, JPG, PNG, TXT, C, C++, Python, and Java.`,
    };
  }
  if (file.size <= 0) {
    return { valid: false, extension: ext, error: "File appears to be empty." };
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return {
      valid: false,
      extension: ext,
      error: `File exceeds the maximum allowed size of ${Math.round(MAX_UPLOAD_BYTES / (1024 * 1024))} MB.`,
    };
  }
  return { valid: true, extension: ext };
}

export function sanitizeText(input: string, maxLength = 5000): string {
  return input
    .replace(/\u0000/g, "")
    .trim()
    .slice(0, maxLength);
}

export function sanitizeFilename(name: string): string {
  return name
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .replace(/_{2,}/g, "_")
    .slice(0, 120);
}

// Lightweight in-memory server-side rate limiter (per process; pair with Redis/Upstash in multi-region prod)
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

export function checkRateLimit(key: string, limit = 20, windowMs = 60_000): { allowed: boolean; remaining: number } {
  const now = Date.now();
  const entry = rateBuckets.get(key);
  if (!entry || now > entry.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: limit - 1 };
  }
  if (entry.count >= limit) {
    return { allowed: false, remaining: 0 };
  }
  entry.count += 1;
  return { allowed: true, remaining: limit - entry.count };
}
