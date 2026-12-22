"use client";

import { useState, useCallback } from "react";
import { ToolLayout } from "@/components/ToolLayout";
import { DropZone } from "@/components/DropZone";
import { loadTesseract } from "@/lib/loadTesseract";
import { useWorkflowStore } from "@/lib/useWorkflowStore";
import { Copy, Check, Download, Loader2, ScanText, Info } from "lucide-react";

const LANGUAGES = [
  { code: "eng", label: "English" },
  { code: "spa", label: "Spanish" },
  { code: "fra", label: "French" },
  { code: "deu", label: "German" },
  { code: "ita", label: "Italian" },
  { code: "por", label: "Portuguese" },
  { code: "hin", label: "Hindi" },
  { code: "jpn", label: "Japanese" },
  { code: "chi_sim", label: "Chinese (Simplified)" },
];

export default function OcrImage() {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>("");
  const [lang, setLang] = useState("eng");
  const [text, setText] = useState("");
  const [confidence, setConfidence] = useState<number | null>(null);
  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState("");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const { sendOutput } = useWorkflowStore();

  const onFiles = useCallback((files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(f);
    });
    setText("");
    setConfidence(null);
    setError(null);
  }, []);

  const runOcr = async () => {
    if (!file) return;
    setRunning(true);
    setError(null);
    setProgress(0);
    setStatus("Loading OCR engine...");
    try {
      const Tesseract = await loadTesseract();
      const result = await Tesseract.recognize(file, lang, {
        logger: (m) => {
          setStatus(m.status);
          if (typeof m.progress === "number") {
            setProgress(Math.round(m.progress * 100));
          }
        },
      });
      const extracted = result.data.text || "";
      setText(extracted);
      setConfidence(Math.round(result.data.confidence || 0));
      sendOutput({
        type: "text",
        data: extracted,
        filename: `${file.name.replace(/\.[^.]+$/, "")}.txt`,
        sourceToolSlug: "ocr-image",
        createdAt: Date.now(),
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "OCR failed.");
    } finally {
      setRunning(false);
    }
  };

  const copyText = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const downloadTxt = () => {
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(file?.name || "ocr-output").replace(/\.[^.]+$/, "")}.txt`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <ToolLayout
      faq={[
        { q: "Are my images uploaded to a server?", a: "No. Tesseract.js runs completely inside your browser. Only the OCR runtime and language model are fetched once from jsDelivr CDN on first use." },
        { q: "Can I use this offline?", a: "Yes, after caching the OCR pack in the Offline Pack Manager and scanning once in your chosen language." },
      ]}
    >
      <div className="space-y-4">
        <div className="flex items-start gap-2 p-3 rounded-xl bg-info-soft text-info-text text-xs">
          <Info className="w-4 h-4 shrink-0 mt-0.5" />
          <span>Runs 100% locally via Tesseract.js. First scan downloads the OCR engine (~70 KB) and selected language model (~4 MB) into your browser cache.</span>
        </div>

        <DropZone onFiles={onFiles} accept="image/*" label="Drop an image (PNG, JPG, WebP) to extract text" />

        {file && (
          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-3">
              <div className="rounded-xl border border-border-soft bg-surface p-2 overflow-hidden flex items-center justify-center min-h-[220px]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={previewUrl} alt="OCR preview" className="max-h-72 object-contain rounded-lg" />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={lang}
                  onChange={(e) => setLang(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-border bg-surface text-xs"
                  aria-label="OCR language"
                >
                  {LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>{l.label}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={runOcr}
                  disabled={running}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-accent text-white text-xs font-semibold hover:bg-brand-700 disabled:opacity-50 cursor-pointer min-h-[38px]"
                >
                  {running ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ScanText className="w-3.5 h-3.5" />}
                  {running ? `${status || "Scanning"} ${progress}%` : "Extract Text"}
                </button>
              </div>
              {running && (
                <div className="h-1.5 w-full rounded-full bg-surface-hover overflow-hidden">
                  <div className="h-full bg-accent transition-all duration-150" style={{ width: `${progress}%` }} />
                </div>
              )}
              {error && <p className="text-xs text-error-text">{error}</p>}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-text-secondary">
                  Extracted Text {confidence !== null ? `· ${confidence}% confidence` : ""}
                </span>
                {text && (
                  <div className="flex items-center gap-1.5">
                    <button type="button" onClick={copyText} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-border-soft text-xs hover:bg-surface-hover cursor-pointer">
                      {copied ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5" />}
                      {copied ? "Copied" : "Copy"}
                    </button>
                    <button type="button" onClick={downloadTxt} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-border-soft text-xs hover:bg-surface-hover cursor-pointer">
                      <Download className="w-3.5 h-3.5" /> .txt
                    </button>
                  </div>
                )}
              </div>
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Click Extract Text to run OCR..."
                className="w-full h-72 p-3 rounded-xl border border-border bg-surface text-xs font-mono leading-relaxed"
              />
            </div>
          </div>
        )}
      </div>
    </ToolLayout>
  );
}
