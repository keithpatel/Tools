"use client";

import { useState } from "react";
import { Share2, Check, AlertCircle } from "lucide-react";
import { buildPresetUrl } from "@/lib/useShareablePreset";
import { cn } from "@/lib/utils";

interface SharePresetButtonProps<T extends Record<string, unknown>> {
  getPreset: () => T;
  label?: string;
  className?: string;
  disabled?: boolean;
  title?: string;
}

/**
 * Reusable button that encodes safe tool settings into the URL `#preset=` hash
 * and copies the shareable link to the clipboard. Never encodes user files.
 */
export function SharePresetButton<T extends Record<string, unknown>>({
  getPreset,
  label = "Share preset",
  className,
  disabled,
  title = "Copy shareable link with these settings (stored in URL hash, never uploaded)",
}: SharePresetButtonProps<T>) {
  const [status, setStatus] = useState<"idle" | "copied" | "error">("idle");

  const handleCopy = async () => {
    try {
      const url = buildPresetUrl(getPreset());
      window.history.replaceState(null, "", url);
      await navigator.clipboard.writeText(url);
      setStatus("copied");
    } catch {
      setStatus("error");
    }
    setTimeout(() => setStatus("idle"), 2200);
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      disabled={disabled}
      title={title}
      className={cn(
        "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-surface hover:bg-surface-hover hover:border-accent/40 text-xs font-medium text-text-secondary hover:text-text-primary transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed min-h-[34px]",
        status === "copied" && "border-success/50 text-success",
        status === "error" && "border-error-border text-error-text",
        className
      )}
    >
      {status === "copied" ? (
        <>
          <Check className="w-3.5 h-3.5" />
          Link copied
        </>
      ) : status === "error" ? (
        <>
          <AlertCircle className="w-3.5 h-3.5" />
          Copy failed
        </>
      ) : (
        <>
          <Share2 className="w-3.5 h-3.5" />
          {label}
        </>
      )}
    </button>
  );
}
