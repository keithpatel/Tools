"use client";

import { useState } from "react";
import JSZip from "jszip";
import { Download, Archive, Loader2, CheckCircle2, AlertCircle, Trash2, Play, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";

export type BatchStatus = "queued" | "processing" | "done" | "error";

export interface BatchQueueItem {
  id: string;
  file: File;
  status: BatchStatus;
  output?: Blob;
  outputName?: string;
  error?: string;
}

interface BatchQueueProps {
  items: BatchQueueItem[];
  onProcessAll: () => void;
  onRemove: (id: string) => void;
  onClear: () => void;
  processing: boolean;
  progress: number;
  zipFilename?: string;
  actionLabel?: string;
  onResetStatuses?: () => void;
}

function fmtSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function BatchQueue({
  items,
  onProcessAll,
  onRemove,
  onClear,
  processing,
  progress,
  zipFilename = "batch-output.zip",
  actionLabel = "Process All",
  onResetStatuses,
}: BatchQueueProps) {
  const [zipping, setZipping] = useState(false);

  if (items.length === 0) return null;

  const doneItems = items.filter((i) => i.status === "done" && i.output);
  const errorCount = items.filter((i) => i.status === "error").length;
  const totalIn = doneItems.reduce((sum, i) => sum + i.file.size, 0);
  const totalOut = doneItems.reduce((sum, i) => sum + (i.output?.size || 0), 0);
  const totalSavedPct = totalIn > 0 ? ((1 - totalOut / totalIn) * 100).toFixed(1) : null;

  const downloadOne = (item: BatchQueueItem) => {
    if (!item.output) return;
    const url = URL.createObjectURL(item.output);
    const a = document.createElement("a");
    a.href = url;
    a.download = item.outputName || item.file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const downloadZip = async () => {
    if (doneItems.length === 0) return;
    setZipping(true);
    try {
      const zip = new JSZip();
      const usedNames = new Map<string, number>();
      for (const item of doneItems) {
        let name = item.outputName || item.file.name;
        const count = usedNames.get(name) || 0;
        if (count > 0) {
          const dot = name.lastIndexOf(".");
          name = dot > 0 ? `${name.slice(0, dot)}-${count}${name.slice(dot)}` : `${name}-${count}`;
        }
        usedNames.set(item.outputName || item.file.name, count + 1);
        zip.file(name, item.output!);
      }
      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = zipFilename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } finally {
      setZipping(false);
    }
  };

  return (
    <div className="mt-5 rounded-[18px] border border-border-soft bg-surface overflow-hidden">
      {/* Header / Controls */}
      <div className="p-4 border-b border-border-soft flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-heading font-semibold text-text-primary">
            Batch Queue · {items.length} file{items.length === 1 ? "" : "s"}
          </p>
          <p className="text-xs text-text-secondary mt-0.5">
            {doneItems.length} done
            {errorCount > 0 ? ` · ${errorCount} failed` : ""}
            {totalSavedPct !== null && (
              <span className={Number(totalSavedPct) >= 0 ? "text-success font-medium" : "text-warning-text font-medium"}>
                {" "}· {Number(totalSavedPct) >= 0 ? `Saved ${totalSavedPct}%` : `+${Math.abs(Number(totalSavedPct))}%`} ({fmtSize(totalIn)} → {fmtSize(totalOut)})
              </span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onProcessAll}
            disabled={processing}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-accent text-white text-xs font-semibold hover:bg-brand-700 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer min-h-[36px]"
          >
            {processing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
            {processing ? `Processing ${progress}%` : actionLabel}
          </button>

          {doneItems.length > 0 && (
            <button
              type="button"
              onClick={downloadZip}
              disabled={zipping}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-success text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer min-h-[36px]"
            >
              {zipping ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Archive className="w-3.5 h-3.5" />}
              Download ZIP ({doneItems.length})
            </button>
          )}

          {onResetStatuses && doneItems.length > 0 && !processing && (
            <button
              type="button"
              onClick={onResetStatuses}
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-border-soft hover:bg-surface-hover text-xs text-text-secondary cursor-pointer min-h-[36px]"
              title="Re-queue all files"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={onClear}
            disabled={processing}
            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-border-soft hover:bg-error-soft hover:text-error-text hover:border-error-border text-xs text-text-secondary cursor-pointer disabled:opacity-50 min-h-[36px]"
            title="Clear queue"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Progress Bar */}
      {processing && (
        <div className="h-1.5 w-full bg-surface-hover">
          <div className="h-full bg-accent transition-all duration-200" style={{ width: `${progress}%` }} />
        </div>
      )}

      {/* Items List */}
      <div className="max-h-80 overflow-y-auto divide-y divide-border-soft">
        {items.map((item) => {
          const pct =
            item.output && item.file.size > 0
              ? ((1 - item.output.size / item.file.size) * 100).toFixed(1)
              : null;
          return (
            <div key={item.id} className="px-4 py-2.5 flex items-center gap-3 text-xs hover:bg-surface-hover/50">
              <span className="shrink-0">
                {item.status === "processing" ? (
                  <Loader2 className="w-4 h-4 text-accent animate-spin" />
                ) : item.status === "done" ? (
                  <CheckCircle2 className="w-4 h-4 text-success" />
                ) : item.status === "error" ? (
                  <AlertCircle className="w-4 h-4 text-error-text" />
                ) : (
                  <span className="block w-2.5 h-2.5 rounded-full bg-border mx-[3px]" />
                )}
              </span>

              <div className="min-w-0 flex-1">
                <p className="font-medium text-text-primary truncate">{item.file.name}</p>
                <p className="text-[11px] text-text-secondary truncate">
                  {fmtSize(item.file.size)}
                  {item.output && (
                    <>
                      {" "}→ {fmtSize(item.output.size)}{" "}
                      <span
                        className={cn(
                          "font-semibold",
                          Number(pct) >= 0 ? "text-success" : "text-warning-text"
                        )}
                      >
                        ({Number(pct) >= 0 ? `-${pct}%` : `+${Math.abs(Number(pct))}%`})
                      </span>
                    </>
                  )}
                  {item.error && <span className="text-error-text"> · {item.error}</span>}
                </p>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {item.output && (
                  <button
                    type="button"
                    onClick={() => downloadOne(item)}
                    className="p-1.5 rounded-lg hover:bg-surface-hover text-accent cursor-pointer"
                    title="Download file"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                )}
                {!processing && (
                  <button
                    type="button"
                    onClick={() => onRemove(item.id)}
                    className="p-1.5 rounded-lg hover:bg-error-soft text-text-secondary hover:text-error-text cursor-pointer"
                    title="Remove from queue"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
