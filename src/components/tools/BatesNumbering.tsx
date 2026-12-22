"use client";

import { useState, useCallback } from "react";
import { ToolLayout } from "@/components/ToolLayout";
import { DropZone } from "@/components/DropZone";
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import JSZip from "jszip";
import { Download, Loader2 } from "lucide-react";

type Position = "bottom-right" | "bottom-left" | "bottom-center" | "top-right" | "top-left" | "top-center";

export default function BatesNumbering() {
  const [files, setFiles] = useState<File[]>([]);
  const [prefix, setPrefix] = useState("CASE-");
  const [suffix, setSuffix] = useState("");
  const [startNum, setStartNum] = useState(1);
  const [digits, setDigits] = useState(6);
  const [fontSize, setFontSize] = useState(10);
  const [position, setPosition] = useState<Position>("bottom-right");
  const [colorHex, setColorHex] = useState("#111827");
  const [running, setRunning] = useState(false);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);

  const onFiles = useCallback((incoming: File[]) => {
    setFiles(incoming);
    setDoneMsg(null);
  }, []);

  const hexToRgb = (hex: string) => {
    const clean = hex.replace("#", "");
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;
    return rgb(r || 0, g || 0, b || 0);
  };

  const applyBates = async () => {
    if (files.length === 0) return;
    setRunning(true);
    setDoneMsg(null);
    try {
      let counter = startNum;
      const color = hexToRgb(colorHex);
      const outputs: { name: string; bytes: Uint8Array }[] = [];

      for (const f of files) {
        const pdf = await PDFDocument.load(await f.arrayBuffer());
        const font = await pdf.embedFont(StandardFonts.HelveticaBold);
        const pages = pdf.getPages();
        for (const page of pages) {
          const { width, height } = page.getSize();
          const label = `${prefix}${String(counter).padStart(digits, "0")}${suffix}`;
          const tw = font.widthOfTextAtSize(label, fontSize);
          const margin = 22;
          const x = position.endsWith("left")
            ? margin
            : position.endsWith("center")
              ? (width - tw) / 2
              : width - tw - margin;
          const y = position.startsWith("top") ? height - margin - fontSize : margin;
          page.drawText(label, { x, y, size: fontSize, font, color });
          counter++;
        }
        outputs.push({ name: `bates-${f.name}`, bytes: await pdf.save() });
      }

      if (outputs.length === 1) {
        const blob = new Blob([outputs[0].bytes as BlobPart], { type: "application/pdf" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = outputs[0].name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      } else {
        const zip = new JSZip();
        outputs.forEach((o) => zip.file(o.name, o.bytes));
        const blob = await zip.generateAsync({ type: "blob" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "bates-numbered-pdfs.zip";
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }

      const endNum = counter - 1;
      setDoneMsg(
        `Stamped ${endNum - startNum + 1} page(s): ${prefix}${String(startNum).padStart(digits, "0")}${suffix} → ${prefix}${String(endNum).padStart(digits, "0")}${suffix}`
      );
    } finally {
      setRunning(false);
    }
  };

  const sample = `${prefix}${String(startNum).padStart(digits, "0")}${suffix}`;

  return (
    <ToolLayout>
      <div className="space-y-4">
        <DropZone onFiles={onFiles} accept=".pdf" multiple label="Drop one or more PDFs to apply sequential Bates numbering" />

        <div className="grid sm:grid-cols-3 gap-3 text-xs">
          <label className="block">
            <span className="text-text-secondary block mb-1">Prefix</span>
            <input value={prefix} onChange={(e) => setPrefix(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-border bg-surface font-mono" />
          </label>
          <label className="block">
            <span className="text-text-secondary block mb-1">Start Number</span>
            <input type="number" min={0} value={startNum} onChange={(e) => setStartNum(Math.max(0, Number(e.target.value) || 0))} className="w-full px-3 py-2 rounded-lg border border-border bg-surface font-mono" />
          </label>
          <label className="block">
            <span className="text-text-secondary block mb-1">Suffix</span>
            <input value={suffix} onChange={(e) => setSuffix(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-border bg-surface font-mono" />
          </label>
          <label className="block">
            <span className="text-text-secondary block mb-1">Zero-Padding Digits</span>
            <input type="number" min={1} max={12} value={digits} onChange={(e) => setDigits(Math.min(12, Math.max(1, Number(e.target.value) || 6)))} className="w-full px-3 py-2 rounded-lg border border-border bg-surface font-mono" />
          </label>
          <label className="block">
            <span className="text-text-secondary block mb-1">Position</span>
            <select value={position} onChange={(e) => setPosition(e.target.value as Position)} className="w-full px-3 py-2 rounded-lg border border-border bg-surface">
              <option value="bottom-right">Bottom Right</option>
              <option value="bottom-center">Bottom Center</option>
              <option value="bottom-left">Bottom Left</option>
              <option value="top-right">Top Right</option>
              <option value="top-center">Top Center</option>
              <option value="top-left">Top Left</option>
            </select>
          </label>
          <div className="flex gap-2">
            <label className="flex-1 block">
              <span className="text-text-secondary block mb-1">Font px</span>
              <input type="number" min={6} max={24} value={fontSize} onChange={(e) => setFontSize(Number(e.target.value) || 10)} className="w-full px-2 py-2 rounded-lg border border-border bg-surface font-mono" />
            </label>
            <label className="block">
              <span className="text-text-secondary block mb-1">Color</span>
              <input type="color" value={colorHex} onChange={(e) => setColorHex(e.target.value)} className="w-12 h-9 rounded border border-border bg-surface cursor-pointer" />
            </label>
          </div>
        </div>

        <div className="p-3 rounded-xl border border-border-soft bg-surface-hover/50 text-xs flex items-center justify-between">
          <span className="text-text-secondary">Preview first stamp:</span>
          <span className="font-mono font-bold text-text-primary">{sample}</span>
        </div>

        <button
          type="button"
          onClick={applyBates}
          disabled={running || files.length === 0}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-accent text-white text-xs font-semibold hover:bg-brand-700 disabled:opacity-50 cursor-pointer"
        >
          {running ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
          {running ? "Stamping PDFs..." : `Apply Bates Numbers (${files.length} file${files.length === 1 ? "" : "s"})`}
        </button>

        {doneMsg && <p className="text-xs text-success font-medium">{doneMsg}</p>}
      </div>
    </ToolLayout>
  );
}
