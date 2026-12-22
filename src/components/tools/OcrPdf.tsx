"use client";

import { useState, useCallback } from "react";
import { ToolLayout } from "@/components/ToolLayout";
import { DropZone } from "@/components/DropZone";
import { loadTesseract } from "@/lib/loadTesseract";
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import * as pdfjsLib from "pdfjs-dist";
import { Download, Loader2, ScanText, Info } from "lucide-react";

pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;

export default function OcrPdf() {
  const [file, setFile] = useState<File | null>(null);
  const [lang, setLang] = useState("eng");
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState("");
  const [extracted, setExtracted] = useState("");
  const [outputBlob, setOutputBlob] = useState<Blob | null>(null);
  const [error, setError] = useState<string | null>(null);

  const onFiles = useCallback((files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    setExtracted("");
    setOutputBlob(null);
    setError(null);
  }, []);

  const runOcrPdf = async () => {
    if (!file) return;
    setRunning(true);
    setError(null);
    setExtracted("");
    setOutputBlob(null);
    setProgress(0);
    try {
      setStatus("Loading OCR engine...");
      const Tesseract = await loadTesseract();
      const srcBytes = new Uint8Array(await file.arrayBuffer());
      const srcPdf = await pdfjsLib.getDocument({ data: srcBytes }).promise;
      const outPdf = await PDFDocument.create();
      const font = await outPdf.embedFont(StandardFonts.Helvetica);

      const totalPages = srcPdf.numPages;
      const pageTexts: string[] = [];

      for (let i = 1; i <= totalPages; i++) {
        setStatus(`Rendering page ${i} of ${totalPages}...`);
        const page = await srcPdf.getPage(i);
        const origVp = page.getViewport({ scale: 1 });
        const renderScale = 1.75;
        const vp = page.getViewport({ scale: renderScale });

        const canvas = document.createElement("canvas");
        canvas.width = vp.width;
        canvas.height = vp.height;
        const ctx = canvas.getContext("2d")!;
        await page.render({ canvas, viewport: vp }).promise;

        setStatus(`Running OCR on page ${i} of ${totalPages}...`);
        const res = await Tesseract.recognize(canvas, lang, {
          logger: (m) => {
            if (typeof m.progress === "number") {
              const overall = ((i - 1) + m.progress) / totalPages;
              setProgress(Math.round(overall * 100));
            }
          },
        });

        pageTexts.push(`--- Page ${i} ---\n${res.data.text || ""}`);

        const jpegData = canvas.toDataURL("image/jpeg", 0.85);
        const jpgBytes = Uint8Array.from(atob(jpegData.split(",")[1]), (c) => c.charCodeAt(0));
        const jpgImg = await outPdf.embedJpg(jpgBytes);

        const newPage = outPdf.addPage([origVp.width, origVp.height]);
        newPage.drawImage(jpgImg, { x: 0, y: 0, width: origVp.width, height: origVp.height });

        // Overlay invisible searchable text layer using detected word bounding boxes
        const words = res.data.words || [];
        for (const w of words) {
          if (!w.text || !w.bbox) continue;
          const safe = w.text.replace(/[^\x20-\x7E]/g, " ");
          if (!safe.trim()) continue;
          const x = w.bbox.x0 / renderScale;
          const h = (w.bbox.y1 - w.bbox.y0) / renderScale;
          const y = origVp.height - w.bbox.y1 / renderScale;
          const fontSize = Math.max(6, Math.min(48, h * 0.85));
          try {
            newPage.drawText(safe, {
              x,
              y,
              size: fontSize,
              font,
              color: rgb(0, 0, 0),
              opacity: 0.001,
            });
          } catch {}
        }
      }

      const outBytes = await outPdf.save();
      setOutputBlob(new Blob([outBytes as BlobPart], { type: "application/pdf" }));
      setExtracted(pageTexts.join("\n\n"));
      setProgress(100);
      setStatus("Complete");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to create searchable PDF.");
    } finally {
      setRunning(false);
    }
  };

  const downloadPdf = () => {
    if (!outputBlob || !file) return;
    const url = URL.createObjectURL(outputBlob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `searchable-${file.name}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <ToolLayout>
      <div className="space-y-4">
        <div className="flex items-start gap-2 p-3 rounded-xl bg-info-soft text-info-text text-xs">
          <Info className="w-4 h-4 shrink-0 mt-0.5" />
          <span>Turns scanned PDFs into searchable PDFs with an invisible text layer — 100% in your browser via PDF.js, Tesseract.js, and pdf-lib.</span>
        </div>

        <DropZone onFiles={onFiles} accept=".pdf" label="Drop a scanned PDF to make it searchable" />

        {file && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-text-primary">{file.name}</span>
              <select
                value={lang}
                onChange={(e) => setLang(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-border bg-surface text-xs"
              >
                <option value="eng">English</option>
                <option value="spa">Spanish</option>
                <option value="fra">French</option>
                <option value="deu">German</option>
                <option value="ita">Italian</option>
              </select>
              <button
                type="button"
                onClick={runOcrPdf}
                disabled={running}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-accent text-white text-xs font-semibold hover:bg-brand-700 disabled:opacity-50 cursor-pointer min-h-[38px]"
              >
                {running ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ScanText className="w-3.5 h-3.5" />}
                {running ? `${status} (${progress}%)` : "Create Searchable PDF"}
              </button>
              {outputBlob && (
                <button
                  type="button"
                  onClick={downloadPdf}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-success text-white text-xs font-semibold hover:opacity-90 cursor-pointer min-h-[38px]"
                >
                  <Download className="w-3.5 h-3.5" /> Download Searchable PDF
                </button>
              )}
            </div>

            {running && (
              <div className="h-2 w-full rounded-full bg-surface-hover overflow-hidden">
                <div className="h-full bg-accent transition-all duration-200" style={{ width: `${progress}%` }} />
              </div>
            )}

            {error && <p className="text-xs text-error-text">{error}</p>}

            {extracted && (
              <div>
                <label className="text-xs font-semibold text-text-secondary block mb-1">Recognized Text Preview</label>
                <textarea readOnly value={extracted} className="w-full h-56 p-3 rounded-xl border border-border bg-surface text-xs font-mono" />
              </div>
            )}
          </div>
        )}
      </div>
    </ToolLayout>
  );
}
