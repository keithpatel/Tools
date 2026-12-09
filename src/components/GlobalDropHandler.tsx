"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, FileUp, X } from "lucide-react";
import { tools, getToolBySlug } from "@/data/tools";
import { analyzeDroppedFiles, type FileDetectionResult } from "@/lib/smartDetect";
import { useDropQueue } from "@/lib/useDropQueue";

/** Global drag-drop: drop a file anywhere outside a DropZone → smart-detect & suggest compatible tools. */
export function GlobalDropHandler() {
  const router = useRouter();
  const { push } = useDropQueue();
  const [staged, setStaged] = useState<File[] | null>(null);
  const [detection, setDetection] = useState<FileDetectionResult | null>(null);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    if (!detection?.suggestions?.length) return;
    for (const { slug } of detection.suggestions.slice(0, 6)) {
      router.prefetch(`/tools/${slug}`);
    }
  }, [detection, router]);

  useEffect(() => {
    let depth = 0;
    const onDragEnter = (e: DragEvent) => {
      const t = e.target as HTMLElement | null;
      if (t?.closest?.("[data-dropzone]")) return;
      if (!e.dataTransfer?.types?.includes("Files")) return;
      depth++;
      setDragging(true);
    };
    const onDragLeave = () => {
      depth = Math.max(0, depth - 1);
      if (depth === 0) setDragging(false);
    };
    const onDrop = (e: DragEvent) => {
      const t = e.target as HTMLElement | null;
      if (t?.closest?.("[data-dropzone]")) {
        setDragging(false);
        depth = 0;
        return; // let the local DropZone handle it
      }
      const files = e.dataTransfer?.files ? Array.from(e.dataTransfer.files) : [];
      if (!files.length) return;
      e.preventDefault();
      setDragging(false);
      depth = 0;
      setStaged(files);
      void analyzeDroppedFiles(files).then(setDetection);
    };
    const onDragOver = (e: DragEvent) => {
      const t = e.target as HTMLElement | null;
      if (!t?.closest?.("[data-dropzone]") && e.dataTransfer?.types?.includes("Files")) e.preventDefault();
    };
    window.addEventListener("dragenter", onDragEnter);
    window.addEventListener("dragleave", onDragLeave);
    window.addEventListener("drop", onDrop);
    window.addEventListener("dragover", onDragOver);
    return () => {
      window.removeEventListener("dragenter", onDragEnter);
      window.removeEventListener("dragleave", onDragLeave);
      window.removeEventListener("drop", onDrop);
      window.removeEventListener("dragover", onDragOver);
    };
  }, []);

  if (!dragging && !staged) return null;

  const dismiss = () => {
    setStaged(null);
    setDetection(null);
  };

  const go = () => {
    if (staged) {
      push(staged);
      window.dispatchEvent(new CustomEvent("tool-drop-queue"));
    }
    dismiss();
  };

  return (
    <>
      {dragging && !staged && (
        <div className="fixed inset-0 z-[60] pointer-events-none flex items-center justify-center bg-accent/10 backdrop-blur-[1px]">
          <div className="px-6 py-4 rounded-2xl bg-surface-raised border-2 border-dashed border-accent shadow-xl text-sm font-semibold flex items-center gap-2">
            <FileUp className="w-5 h-5 text-accent" /> Drop file anywhere to find the right tool
          </div>
        </div>
      )}
      {staged && (
        <div
          className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-4 bg-black/40 backdrop-blur-[1px]"
          role="dialog"
          aria-label="Choose a tool for dropped file"
          onClick={dismiss}
        >
          <div
            className="w-full max-w-md bg-surface-raised border border-border rounded-2xl shadow-2xl p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 mb-1">
              <FileUp className="w-4 h-4 text-accent shrink-0" />
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-accent/10 text-accent">
                {detection?.detectionBadge || "..."}
              </span>
              <h2 className="text-sm font-bold truncate">
                {detection?.primaryLabel || `Analyzing ${staged.length} file${staged.length > 1 ? "s" : ""}...`}
              </h2>
              <button onClick={dismiss} aria-label="Dismiss" className="ml-auto p-2 min-w-[36px] min-h-[36px] rounded-lg hover:bg-surface-hover cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-text-secondary mb-3 truncate">
              {detection?.subtitle || staged[0]?.name}
            </p>
            <div className="grid gap-1.5 max-h-72 overflow-y-auto">
              {(detection?.suggestions || []).slice(0, 6).map(({ slug, reason }) => {
                const t = getToolBySlug(slug);
                if (!t) return null;
                return (
                  <Link
                    key={slug}
                    href={`/tools/${slug}`}
                    prefetch={true}
                    onClick={go}
                    className="group flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-border-soft hover:border-accent/50 hover:bg-accent/5 text-left transition-all min-h-[44px] cursor-pointer"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium group-hover:text-accent transition-colors truncate">{t.name}</div>
                      {reason && <div className="text-[11px] text-text-secondary truncate">{reason}</div>}
                    </div>
                    <span className="text-[11px] text-text-secondary uppercase tracking-wider shrink-0">
                      {tools.find((x) => x.slug === slug)?.category}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-text-secondary/50 group-hover:text-accent shrink-0" />
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
