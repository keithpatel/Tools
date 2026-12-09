"use client";

import Link from "next/link";
import { ArrowRight, FileCheck, X } from "lucide-react";
import { useWorkflowStore } from "@/lib/useWorkflowStore";
import { getToolBySlug } from "@/data/tools";
import { getToolSuggestions } from "@/data/workflow";

function sizeOf(o: unknown): string {
  try {
    const d = (o as { data?: Blob }).data;
    if (d instanceof Blob) return `${(d.size / 1024).toFixed(1)} KB`;
  } catch {}
  return "";
}

/** Session-only dock showing the last tool output, quick next-tool links, and discard. */
export function RecentOutputDock() {
  const { pending, clear } = useWorkflowStore();
  if (!pending) return null;
  const source = getToolBySlug(pending.sourceToolSlug);
  const batch = pending.type === "file-batch";
  const label = batch
    ? `${(pending as { items: unknown[] }).items.length} files`
    : (pending as { filename?: string }).filename || pending.type;

  const nextSlugs = getToolSuggestions(pending.sourceToolSlug, pending.type, 2);

  return (
    <div
      className="fixed bottom-20 md:bottom-6 left-4 z-40 flex items-center gap-2.5 pl-3 pr-2 py-2 bg-surface-raised border border-border shadow-xl rounded-2xl text-sm max-w-[calc(100vw-2rem)]"
      role="status"
    >
      <span className="flex items-center justify-center w-8 h-8 rounded-xl bg-success-soft border border-success-border shrink-0">
        <FileCheck className="w-4 h-4 text-success" aria-hidden="true" />
      </span>
      <span className="min-w-0">
        <span className="block text-xs font-semibold truncate">
          Output ready{source ? ` · ${source.name}` : ""}
        </span>
        <span className="block text-[11px] text-text-secondary truncate">
          {label} {sizeOf(pending)}
        </span>
      </span>

      {nextSlugs.length > 0 && (
        <div className="hidden sm:flex items-center gap-1.5 pl-1">
          {nextSlugs.map((slug) => {
            const t = getToolBySlug(slug);
            if (!t) return null;
            return (
              <Link
                key={slug}
                href={`/tools/${slug}`}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-brand-50 dark:bg-brand-950 border border-brand-200/60 dark:border-brand-800/60 text-[11px] font-semibold text-accent hover:bg-accent hover:text-white transition-colors whitespace-nowrap"
              >
                {t.name}
                <ArrowRight className="w-3 h-3" aria-hidden="true" />
              </Link>
            );
          })}
        </div>
      )}

      <button
        onClick={clear}
        aria-label="Discard output"
        className="p-2 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl hover:bg-surface-hover transition-colors cursor-pointer"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
