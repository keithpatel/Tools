"use client";

import { useEffect, useState } from "react";

const MAX_PRESET_BYTES = 16_384;
const HASH_PREFIX = "#preset=";

function toBase64Url(json: string): string {
  const bytes = new TextEncoder().encode(json);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(encoded: string): string | null {
  try {
    const padLen = (4 - (encoded.length % 4)) % 4;
    const b64 = encoded.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat(padLen);
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

/**
 * Encode a plain JSON-serializable tool settings object into a shareable URL
 * using the `#preset=` hash fragment so settings are never sent to servers or
 * leaked via HTTP Referer headers. Never pass user files or blobs here.
 */
export function buildPresetUrl<T extends Record<string, unknown>>(preset: T): string {
  const json = JSON.stringify(preset);
  if (json.length > MAX_PRESET_BYTES) {
    throw new Error("Preset is too large to share via URL.");
  }
  const encoded = toBase64Url(json);
  const url = new URL(window.location.href);
  url.hash = `preset=${encoded}`;
  return url.toString();
}

/** Read and decode a `#preset=` JSON object from the current window hash. */
export function readPresetFromHash<T extends Record<string, unknown>>(): Partial<T> | null {
  if (typeof window === "undefined") return null;
  try {
    const hash = window.location.hash || "";
    if (!hash.startsWith(HASH_PREFIX)) return null;
    const encoded = hash.slice(HASH_PREFIX.length);
    if (!encoded) return null;
    const raw = fromBase64Url(encoded);
    if (!raw || raw.length > MAX_PRESET_BYTES) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    return parsed as Partial<T>;
  } catch {
    return null;
  }
}

/**
 * React hook that loads a preset from the URL hash once on mount (if present)
 * and calls `onLoad` with the decoded partial settings object.
 */
export function useShareablePreset<T extends Record<string, unknown>>(
  onLoad: (preset: Partial<T>) => void
) {
  const [loadedFromUrl] = useState<boolean>(() => readPresetFromHash<T>() !== null);

  useEffect(() => {
    const preset = readPresetFromHash<T>();
    if (preset) {
      onLoad(preset);
    }
    // Intentionally run once on mount to avoid overwriting user edits
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { loadedFromUrl };
}
