"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as LucideIcons from "lucide-react";
import { categories, getToolBySlug } from "@/data/tools";
import { ToolIcon } from "@/components/ToolIcon";
import {
  analyzeDroppedFiles,
  detectTextFormat,
  type SmartDetectionResult,
} from "@/lib/smartDetect";
import { useDropQueue } from "@/lib/useDropQueue";
import { cn } from "@/lib/utils";

export function SmartDropHub() {
  const router = useRouter();
  const { push, pushText } = useDropQueue();
  const inputRef = useRef<HTMLInputElement>(null);

  const [dragging, setDragging] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState<SmartDetectionResult | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [pasteHint, setPasteHint] = useState<string | null>(null);
  const [navigatingSlug, setNavigatingSlug] = useState<string | null>(null);

  // Prefetch suggested tool routes immediately so clicking redirects without delay
  useEffect(() => {
    if (!result?.suggestions?.length) return;
    for (const { slug } of result.suggestions) {
      router.prefetch(`/tools/${slug}`);
    }
  }, [result, router]);

  // Clean up object URL on preview change or unmount
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleFiles = useCallback(async (files: File[]) => {
    if (!files.length) return;
    setPasteHint(null);
    setAnalyzing(true);
    try {
      const detected = await analyzeDroppedFiles(files);
      setResult(detected);

      // Create thumbnail preview for first renderable image
      const firstImg = detected.files.find(
        (f) => f.category === "image" && f.subFormat !== "heic"
      );
      if (firstImg) {
        const url = URL.createObjectURL(firstImg.file);
        setPreviewUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return url;
        });
      } else {
        setPreviewUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return null;
        });
      }
    } finally {
      setAnalyzing(false);
    }
  }, []);

  const handleText = useCallback((text: string) => {
    if (!text.trim()) return;
    setPasteHint(null);
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setResult(detectTextFormat(text));
  }, []);

  // Listen to global Ctrl+V / Cmd+V paste events while on the homepage
  useEffect(() => {
    const onPasteFiles = (e: Event) => {
      const detail = (e as CustomEvent<{ files: File[] }>).detail;
      if (detail?.files?.length) {
        void handleFiles(detail.files);
      }
    };
    const onPasteText = (e: Event) => {
      const detail = (e as CustomEvent<{ text: string }>).detail;
      if (detail?.text) {
        handleText(detail.text);
      }
    };
    window.addEventListener("tool-paste-files", onPasteFiles);
    window.addEventListener("tool-paste-text", onPasteText);
    return () => {
      window.removeEventListener("tool-paste-files", onPasteFiles);
      window.removeEventListener("tool-paste-text", onPasteText);
    };
  }, [handleFiles, handleText]);

  const handleClipboardButton = async () => {
    setPasteHint(null);
    try {
      if (navigator.clipboard?.read) {
        const items = await navigator.clipboard.read();
        const extractedFiles: File[] = [];
        for (const item of items) {
          const imageType = item.types.find((t) => t.startsWith("image/"));
          if (imageType) {
            const blob = await item.getType(imageType);
            const ext = imageType.split("/")[1]?.replace("jpeg", "jpg") || "png";
            extractedFiles.push(
              new File([blob], `pasted-image.${ext}`, { type: imageType })
            );
          }
        }
        if (extractedFiles.length > 0) {
          await handleFiles(extractedFiles);
          return;
        }
      }
      if (navigator.clipboard?.readText) {
        const text = await navigator.clipboard.readText();
        if (text && text.trim()) {
          handleText(text);
          return;
        }
      }
      setPasteHint("Clipboard is empty — copy a file, image, or text first, or press Ctrl+V.");
    } catch {
      setPasteHint("Press Ctrl+V (or ⌘V) anywhere on this page to paste directly.");
    }
  };

  const queueForTool = (slug: string) => {
    if (!result || navigatingSlug) return;
    setNavigatingSlug(slug);
    if (result.kind === "files") {
      push(result.files.map((f) => f.file));
      window.dispatchEvent(new CustomEvent("tool-drop-queue"));
    } else {
      pushText(result.text);
    }
  };

  const reset = () => {
    setResult(null);
    setPasteHint(null);
    setNavigatingSlug(null);
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
  };

  return (
    <div
      data-dropzone="true"
      onDragOver={(e) => {
        if (e.dataTransfer?.types?.includes("Files")) {
          e.preventDefault();
          setDragging(true);
        }
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          setDragging(false);
        }
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        const files = Array.from(e.dataTransfer.files || []);
        if (files.length) void handleFiles(files);
      }}
      className={cn(
        "mt-5 w-full max-w-2xl mx-auto rounded-[20px] border transition-all duration-200 text-left",
        dragging
          ? "border-accent border-2 bg-brand-50/70 dark:bg-brand-950/60 shadow-hover scale-[1.01]"
          : "border-border-soft bg-surface/95 backdrop-blur shadow-resting"
      )}
    >
      <input
        ref={inputRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files || []);
          if (files.length) void handleFiles(files);
          e.target.value = "";
        }}
      />

      {!result ? (
        <div className="p-4 sm:p-5 flex flex-col sm:flex-row items-center gap-4">
          <div className="flex items-center gap-3.5 flex-1 min-w-0">
            <div className="w-11 h-11 rounded-[14px] bg-brand-50 dark:bg-brand-950 border border-brand-200/60 dark:border-brand-800/60 flex items-center justify-center shrink-0">
              {analyzing ? (
                <LucideIcons.Loader2 className="w-5 h-5 text-accent animate-spin" />
              ) : (
                <LucideIcons.Sparkles className="w-5 h-5 text-accent" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-heading font-semibold text-text-primary">
                Smart File &amp; Paste Detector
              </p>
              <p className="text-xs text-text-secondary mt-0.5 leading-relaxed">
                Drop any PDF, JPEG, PNG, HEIC, video, ZIP — or press{" "}
                <kbd className="px-1.5 py-0.5 text-[10px] font-mono bg-surface-hover border border-border-soft rounded">
                  Ctrl+V
                </kbd>{" "}
                to auto-detect &amp; jump to the right tool.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-accent text-white text-xs font-semibold hover:bg-accent-dark transition-colors cursor-pointer"
            >
              <LucideIcons.FileUp className="w-3.5 h-3.5" />
              Choose File
            </button>
            <button
              type="button"
              onClick={handleClipboardButton}
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl border border-border-soft bg-surface-hover/70 hover:border-accent/40 hover:text-accent text-xs font-semibold text-text-primary transition-colors cursor-pointer"
            >
              <LucideIcons.ClipboardPaste className="w-3.5 h-3.5" />
              Paste
            </button>
          </div>
        </div>
      ) : (
        <div className="p-4 sm:p-5">
          {/* Detected Header */}
          <div className="flex items-start gap-3 pb-3.5 border-b border-border-soft">
            {previewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewUrl}
                alt="Dropped preview"
                className="w-12 h-12 rounded-xl object-cover border border-border-soft shrink-0 bg-surface-hover"
              />
            ) : (
              <div className="w-12 h-12 rounded-xl bg-brand-50 dark:bg-brand-950 border border-brand-200/60 dark:border-brand-800/60 flex items-center justify-center shrink-0">
                {result.kind === "files" ? (
                  <LucideIcons.FileCheck2 className="w-5 h-5 text-accent" />
                ) : (
                  <LucideIcons.FileCode2 className="w-5 h-5 text-accent" />
                )}
              </div>
            )}

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-accent/10 text-accent">
                  {result.detectionBadge}
                </span>
                <h3 className="text-sm font-heading font-bold text-text-primary truncate">
                  {result.kind === "files" ? result.primaryLabel : result.formatLabel}
                </h3>
              </div>
              <p className="text-xs text-text-secondary truncate mt-0.5">
                {result.subtitle}
              </p>
              {result.kind === "files" && result.files[0]?.reason && (
                <p className="text-[11px] text-text-secondary/80 mt-0.5">
                  {result.files[0].reason}
                </p>
              )}
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-text-secondary hover:text-text-primary hover:bg-surface-hover transition-colors cursor-pointer"
                title="Choose another file"
              >
                Change
              </button>
              <button
                type="button"
                onClick={reset}
                aria-label="Clear detected item"
                className="p-2 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-text-secondary hover:text-text-primary hover:bg-surface-hover transition-colors cursor-pointer"
              >
                <LucideIcons.X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Suggested Tools */}
          <div className="pt-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary mb-2">
              Recommended Tools — Click to open with your {result.kind === "files" ? "file" : "content"}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {result.suggestions.map(({ slug, reason }) => {
                const tool = getToolBySlug(slug);
                if (!tool) return null;
                const cat = categories.find((c) => c.id === tool.category);
                return (
                  <Link
                    key={slug}
                    href={`/tools/${slug}`}
                    prefetch={true}
                    onClick={() => queueForTool(slug)}
                    className="group flex items-center gap-3 p-2.5 rounded-xl border border-border-soft bg-surface hover:border-accent/50 hover:bg-accent/5 transition-all text-left min-h-[52px] cursor-pointer"
                  >
                    <span
                      className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: cat ? `${cat.color}14` : undefined,
                        color: cat?.color,
                      }}
                    >
                      <ToolIcon name={tool.icon} className="w-[18px] h-[18px]" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-semibold text-text-primary group-hover:text-accent transition-colors truncate">
                        {tool.name}
                      </span>
                      <span className="block text-[11px] text-text-secondary truncate">
                        {reason || tool.description}
                      </span>
                    </span>
                    {navigatingSlug === slug ? (
                      <LucideIcons.Loader2 className="w-3.5 h-3.5 text-accent animate-spin shrink-0" />
                    ) : (
                      <LucideIcons.ArrowRight className="w-3.5 h-3.5 text-text-secondary/50 group-hover:text-accent group-hover:translate-x-0.5 transition-all shrink-0" />
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {pasteHint && (
        <div className="px-4 pb-3 text-xs text-warning-text flex items-center gap-1.5">
          <LucideIcons.Info className="w-3.5 h-3.5 shrink-0" />
          <span>{pasteHint}</span>
        </div>
      )}
    </div>
  );
}
