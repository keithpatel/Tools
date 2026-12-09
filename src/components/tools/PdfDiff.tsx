"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { loadPdfjs } from "@/lib/pdf";
import { FileDiff, Upload, ChevronLeft, ChevronRight, Eye, RotateCcw } from "lucide-react";

export default function PdfDiff() {
  const [fileA, setFileA] = useState<File | null>(null);
  const [fileB, setFileB] = useState<File | null>(null);
  const [pageCountA, setPageCountA] = useState(0);
  const [pageCountB, setPageCountB] = useState(0);
  const [pageNum, setPageNum] = useState(1);
  const [showOverlay, setShowOverlay] = useState(true);
  const [diffPercent, setDiffPercent] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const canvasARef = useRef<HTMLCanvasElement>(null);
  const canvasBRef = useRef<HTMLCanvasElement>(null);
  const canvasDiffRef = useRef<HTMLCanvasElement>(null);
  const inputARef = useRef<HTMLInputElement>(null);
  const inputBRef = useRef<HTMLInputElement>(null);

  const maxPages = Math.max(pageCountA, pageCountB);

  const renderComparison = useCallback(async () => {
    if (!fileA || !fileB) return;
    setLoading(true);
    setError("");
    try {
      const pdfjs = await loadPdfjs();
      const [bufA, bufB] = await Promise.all([fileA.arrayBuffer(), fileB.arrayBuffer()]);
      const [docA, docB] = await Promise.all([
        pdfjs.getDocument({ data: new Uint8Array(bufA) }).promise,
        pdfjs.getDocument({ data: new Uint8Array(bufB) }).promise,
      ]);

      setPageCountA(docA.numPages);
      setPageCountB(docB.numPages);

      const scale = 1.25;
      const renderPage = async (doc: typeof docA, num: number, canvas: HTMLCanvasElement | null) => {
        if (!canvas) return null;
        const ctx = canvas.getContext("2d");
        if (!ctx) return null;
        if (num > doc.numPages) {
          canvas.width = 400;
          canvas.height = 520;
          ctx.fillStyle = "#f4f4f6";
          ctx.fillRect(0, 0, 400, 520);
          ctx.fillStyle = "#71717f";
          ctx.font = "14px sans-serif";
          ctx.textAlign = "center";
          ctx.fillText(`No page ${num} in this PDF`, 200, 260);
          return ctx.getImageData(0, 0, canvas.width, canvas.height);
        }
        const page = await doc.getPage(num);
        const vp = page.getViewport({ scale });
        canvas.width = Math.floor(vp.width);
        canvas.height = Math.floor(vp.height);
        await page.render({ canvasContext: ctx, viewport: vp } as unknown as Parameters<typeof page.render>[0]).promise;
        return ctx.getImageData(0, 0, canvas.width, canvas.height);
      };

      const [imgA, imgB] = await Promise.all([
        renderPage(docA, pageNum, canvasARef.current),
        renderPage(docB, pageNum, canvasBRef.current),
      ]);

      if (imgA && imgB && canvasDiffRef.current) {
        const w = Math.max(imgA.width, imgB.width);
        const h = Math.max(imgA.height, imgB.height);
        const diffCanvas = canvasDiffRef.current;
        diffCanvas.width = w;
        diffCanvas.height = h;
        const dCtx = diffCanvas.getContext("2d");
        if (dCtx) {
          const out = dCtx.createImageData(w, h);
          let changedPixels = 0;
          const totalPixels = w * h;

          for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
              const outIdx = (y * w + x) * 4;
              const inA = x < imgA.width && y < imgA.height;
              const inB = x < imgB.width && y < imgB.height;
              const idxA = (y * imgA.width + x) * 4;
              const idxB = (y * imgB.width + x) * 4;

              const rA = inA ? imgA.data[idxA] : 255;
              const gA = inA ? imgA.data[idxA + 1] : 255;
              const bA = inA ? imgA.data[idxA + 2] : 255;

              const rB = inB ? imgB.data[idxB] : 255;
              const gB = inB ? imgB.data[idxB + 1] : 255;
              const bB = inB ? imgB.data[idxB + 2] : 255;

              const delta = Math.abs(rA - rB) + Math.abs(gA - gB) + Math.abs(bA - bB);
              if (delta > 35) {
                changedPixels++;
                out.data[outIdx] = 220;
                out.data[outIdx + 1] = 38;
                out.data[outIdx + 2] = 38;
                out.data[outIdx + 3] = 230;
              } else {
                // Dimmed grayscale context
                const lum = Math.round((rB + gB + bB) / 3);
                const faded = Math.min(255, Math.round(lum * 0.4 + 150));
                out.data[outIdx] = faded;
                out.data[outIdx + 1] = faded;
                out.data[outIdx + 2] = faded;
                out.data[outIdx + 3] = 255;
              }
            }
          }
          dCtx.putImageData(out, 0, 0);
          setDiffPercent(Number(((changedPixels / totalPixels) * 100).toFixed(2)));
        }
      }
    } catch {
      setError("Could not render one or both PDFs. Make sure neither file is password-protected.");
    } finally {
      setLoading(false);
    }
  }, [fileA, fileB, pageNum]);

  useEffect(() => {
    if (fileA && fileB) {
      void renderComparison();
    }
  }, [fileA, fileB, pageNum, renderComparison]);

  const reset = () => {
    setFileA(null);
    setFileB(null);
    setPageCountA(0);
    setPageCountB(0);
    setPageNum(1);
    setDiffPercent(null);
    setError("");
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div
          onClick={() => inputARef.current?.click()}
          className="rounded-[18px] border-2 border-dashed border-border-soft hover:border-accent/50 bg-surface p-5 text-center cursor-pointer transition-all"
        >
          <input
            ref={inputARef}
            type="file"
            accept=".pdf,application/pdf"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) {
                setFileA(f);
                setPageNum(1);
              }
              e.target.value = "";
            }}
          />
          <Upload className="w-6 h-6 mx-auto mb-2 text-accent" />
          <p className="text-sm font-semibold text-text-primary">
            {fileA ? fileA.name : "Upload Original PDF (A)"}
          </p>
          <p className="text-xs text-text-secondary mt-0.5">
            {fileA ? `${pageCountA || "..."} pages · ${(fileA.size / 1024).toFixed(1)} KB` : "Click to select PDF A"}
          </p>
        </div>

        <div
          onClick={() => inputBRef.current?.click()}
          className="rounded-[18px] border-2 border-dashed border-border-soft hover:border-accent/50 bg-surface p-5 text-center cursor-pointer transition-all"
        >
          <input
            ref={inputBRef}
            type="file"
            accept=".pdf,application/pdf"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) {
                setFileB(f);
                setPageNum(1);
              }
              e.target.value = "";
            }}
          />
          <Upload className="w-6 h-6 mx-auto mb-2 text-accent" />
          <p className="text-sm font-semibold text-text-primary">
            {fileB ? fileB.name : "Upload Revised PDF (B)"}
          </p>
          <p className="text-xs text-text-secondary mt-0.5">
            {fileB ? `${pageCountB || "..."} pages · ${(fileB.size / 1024).toFixed(1)} KB` : "Click to select PDF B"}
          </p>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-error-soft border border-error-border text-error-text text-sm">
          {error}
        </div>
      )}

      {fileA && fileB && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-surface border border-border-soft">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={pageNum <= 1 || loading}
                onClick={() => setPageNum((p) => Math.max(1, p - 1))}
                className="p-2 rounded-lg border border-border-soft hover:bg-surface-hover disabled:opacity-40 cursor-pointer"
                aria-label="Previous page"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-semibold px-2">
                Page {pageNum} of {maxPages || 1}
              </span>
              <button
                type="button"
                disabled={pageNum >= maxPages || loading}
                onClick={() => setPageNum((p) => Math.min(maxPages, p + 1))}
                className="p-2 rounded-lg border border-border-soft hover:bg-surface-hover disabled:opacity-40 cursor-pointer"
                aria-label="Next page"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {diffPercent !== null && (
                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full border ${
                    diffPercent === 0
                      ? "bg-success-soft border-success-border text-success-text"
                      : "bg-warning-soft border-warning-border text-warning-text"
                  }`}
                >
                  <FileDiff className="w-3.5 h-3.5" />
                  {diffPercent === 0 ? "Identical page" : `${diffPercent}% pixel difference`}
                </span>
              )}
              <button
                type="button"
                onClick={() => setShowOverlay((s) => !s)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                  showOverlay
                    ? "bg-accent text-white border-accent"
                    : "bg-surface border-border-soft text-text-secondary hover:text-text-primary"
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                {showOverlay ? "Hide Diff Overlay" : "Show Diff Overlay"}
              </button>
              <button
                type="button"
                onClick={reset}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-medium border border-border-soft hover:bg-surface-hover cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            </div>
          </div>

          <div className={`grid gap-4 ${showOverlay ? "grid-cols-1 lg:grid-cols-3" : "grid-cols-1 md:grid-cols-2"}`}>
            <div className="rounded-2xl border border-border-soft bg-surface p-3">
              <p className="text-xs font-semibold text-text-secondary mb-2 truncate">Original (A): {fileA.name}</p>
              <div className="overflow-auto max-h-[600px] rounded-xl border border-border-soft bg-surface-hover">
                <canvas ref={canvasARef} className="w-full h-auto block" />
              </div>
            </div>

            <div className="rounded-2xl border border-border-soft bg-surface p-3">
              <p className="text-xs font-semibold text-text-secondary mb-2 truncate">Revised (B): {fileB.name}</p>
              <div className="overflow-auto max-h-[600px] rounded-xl border border-border-soft bg-surface-hover">
                <canvas ref={canvasBRef} className="w-full h-auto block" />
              </div>
            </div>

            {showOverlay && (
              <div className="rounded-2xl border border-border-soft bg-surface p-3">
                <p className="text-xs font-semibold text-error-text mb-2">Highlighted Differences (Red)</p>
                <div className="overflow-auto max-h-[600px] rounded-xl border border-border-soft bg-surface-hover">
                  <canvas ref={canvasDiffRef} className="w-full h-auto block" />
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
