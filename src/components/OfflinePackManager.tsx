"use client";

import { useState, useEffect, useCallback } from "react";
import { Download, Trash2, CheckCircle2, WifiOff, HardDrive, Loader2, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";

const OFFLINE_CACHE = "multitool-offline-packs-v1";

interface OfflinePack {
  id: string;
  title: string;
  description: string;
  estimatedSize: string;
  urls: string[];
  note?: string;
}

const OFFLINE_PACKS: OfflinePack[] = [
  {
    id: "app-shell",
    title: "Core App Shell & Pages",
    description: "Caches the homepage, Pipeline Builder, Guides, About, and Offline Manager for instant offline launch.",
    estimatedSize: "~200 KB",
    urls: ["/", "/pipeline", "/guides", "/about", "/offline", "/manifest.json", "/icon-192.svg", "/icon-512.svg"],
  },
  {
    id: "pdf-worker",
    title: "PDF.js Rendering Worker",
    description: "Pre-caches the PDF.js worker script used by PDF to Images, Compress PDF, Visual Diff, and OCR PDF.",
    estimatedSize: "~1.2 MB",
    urls: [
      "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/6.1.200/pdf.worker.min.mjs",
    ],
    note: "External CDN asset — cached once locally so PDF tools work in airplane mode.",
  },
  {
    id: "ocr-engine",
    title: "OCR Engine (Tesseract.js Script)",
    description: "Caches the Tesseract.js browser OCR runtime so you can extract text from images and PDFs offline.",
    estimatedSize: "~70 KB (+ language pack on first use)",
    urls: [
      "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js",
    ],
    note: "Language training data (~4 MB for English) is downloaded and cached by Tesseract on first scan.",
  },
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function OfflinePackManager() {
  const [supported, setSupported] = useState(true);
  const [cachedUrls, setCachedUrls] = useState<Set<string>>(new Set());
  const [storageInfo, setStorageInfo] = useState<{ usage?: number; quota?: number; cacheCount: number }>({
    cacheCount: 0,
  });
  const [busyPack, setBusyPack] = useState<string | null>(null);
  const [clearing, setClearing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState<string | null>(null);

  const inspectCaches = useCallback(async () => {
    if (typeof window === "undefined" || !("caches" in window)) {
      setSupported(false);
      return;
    }
    const keys = await caches.keys();
    const allUrls = new Set<string>();
    let totalEntries = 0;

    for (const key of keys) {
      const cache = await caches.open(key);
      const reqs = await cache.keys();
      totalEntries += reqs.length;
      for (const req of reqs) {
        allUrls.add(req.url);
        try {
          const u = new URL(req.url);
          if (u.origin === window.location.origin) {
            allUrls.add(u.pathname);
          }
        } catch {}
      }
    }
    setCachedUrls(allUrls);

    let usage: number | undefined;
    let quota: number | undefined;
    try {
      if (navigator.storage?.estimate) {
        const est = await navigator.storage.estimate();
        usage = est.usage;
        quota = est.quota;
      }
    } catch {}
    setStorageInfo({ usage, quota, cacheCount: totalEntries });
  }, []);

  useEffect(() => {
    void inspectCaches();
  }, [inspectCaches]);

  const isPackCached = (pack: OfflinePack) => {
    return pack.urls.every((u) => {
      if (cachedUrls.has(u)) return true;
      if (u.startsWith("/") && typeof window !== "undefined") {
        return cachedUrls.has(window.location.origin + u);
      }
      return false;
    });
  };

  const downloadPack = async (pack: OfflinePack) => {
    if (!("caches" in window)) return;
    setBusyPack(pack.id);
    setProgress(0);
    setMessage(null);
    let ok = 0;
    let fail = 0;

    try {
      const cache = await caches.open(OFFLINE_CACHE);
      for (let i = 0; i < pack.urls.length; i++) {
        const url = pack.urls[i];
        try {
          const resp = await fetch(url, { mode: url.startsWith("http") ? "cors" : "same-origin" });
          if (resp.ok) {
            await cache.put(url, resp.clone());
            ok++;
          } else {
            fail++;
          }
        } catch {
          fail++;
        }
        setProgress(Math.round(((i + 1) / pack.urls.length) * 100));
      }
      setMessage(
        fail === 0
          ? `Cached "${pack.title}" (${ok}/${pack.urls.length} assets). Ready for offline use.`
          : `Cached ${ok}/${pack.urls.length} assets (${fail} failed — check network or CORS policy).`
      );
      await inspectCaches();
    } finally {
      setBusyPack(null);
    }
  };

  const clearAllCaches = async () => {
    if (!("caches" in window)) return;
    setClearing(true);
    setMessage(null);
    try {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
      setMessage("All offline caches cleared.");
      await inspectCaches();
    } catch {
      setMessage("Failed to clear offline caches.");
    } finally {
      setClearing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-[18px] border border-border-soft bg-surface p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-brand-50 dark:bg-brand-950 border border-brand-200/60 dark:border-brand-800/60 flex items-center justify-center shrink-0">
            <HardDrive className="w-5 h-5 text-accent" />
          </div>
          <div>
            <h2 className="text-sm font-heading font-semibold text-text-primary">Browser Cache Status</h2>
            <p className="text-xs text-text-secondary mt-0.5">
              {supported
                ? `${storageInfo.cacheCount} cached asset${storageInfo.cacheCount === 1 ? "" : "s"}${
                    storageInfo.usage !== undefined ? ` · ${formatBytes(storageInfo.usage)} used` : ""
                  }${storageInfo.quota ? ` of ${formatBytes(storageInfo.quota)} available` : ""}`
                : "Cache Storage API is not supported in this browser."}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={clearAllCaches}
          disabled={!supported || clearing || storageInfo.cacheCount === 0}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-border-soft bg-surface hover:bg-error-soft hover:border-error-border hover:text-error-text text-xs font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer min-h-[38px]"
        >
          {clearing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
          Clear Cache
        </button>
      </div>

      {message && (
        <div className="p-3 rounded-xl border border-border-soft bg-surface-hover text-xs text-text-primary flex items-center gap-2">
          <WifiOff className="w-4 h-4 text-accent shrink-0" />
          <span>{message}</span>
        </div>
      )}

      <div className="space-y-3">
        {OFFLINE_PACKS.map((pack) => {
          const cached = isPackCached(pack);
          const isBusy = busyPack === pack.id;
          return (
            <div
              key={pack.id}
              className="rounded-[18px] border border-border-soft bg-surface p-5 flex flex-col sm:flex-row sm:items-center gap-4"
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm font-heading font-semibold text-text-primary">{pack.title}</h3>
                  <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-surface-hover text-text-secondary">
                    {pack.estimatedSize}
                  </span>
                  {cached && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-success-soft text-success-text border border-success-border">
                      <CheckCircle2 className="w-3 h-3" /> Cached
                    </span>
                  )}
                </div>
                <p className="text-xs text-text-secondary mt-1 leading-relaxed">{pack.description}</p>
                {pack.note && <p className="text-[11px] text-text-secondary/75 mt-1">{pack.note}</p>}
                {isBusy && (
                  <div className="mt-3 h-1.5 w-full rounded-full bg-surface-hover overflow-hidden">
                    <div
                      className="h-full bg-accent transition-all duration-200"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => downloadPack(pack)}
                disabled={!supported || busyPack !== null}
                className={cn(
                  "inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer min-h-[40px] shrink-0 disabled:opacity-50 disabled:cursor-not-allowed",
                  cached
                    ? "border border-border-soft bg-surface-hover hover:border-accent/40 text-text-primary"
                    : "bg-accent text-white hover:bg-brand-700"
                )}
              >
                {isBusy ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Caching {progress}%
                  </>
                ) : (
                  <>
                    <Download className="w-3.5 h-3.5" />
                    {cached ? "Refresh Pack" : "Cache for Offline"}
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>

      <div className="rounded-[18px] border border-border-soft bg-surface-hover/50 p-4 flex items-start gap-2.5 text-xs text-text-secondary">
        <ShieldCheck className="w-4 h-4 text-success shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          All packs are strictly opt-in and stored locally in your browser&apos;s Cache Storage. Heavy AI background
          removal models (ONNX/WASM, ~40–80 MB) are cached automatically only if you open the Background Remover tool.
        </p>
      </div>
    </div>
  );
}
