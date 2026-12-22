"use client";

import { useState, useCallback } from "react";
import { ToolLayout } from "@/components/ToolLayout";
import { DropZone } from "@/components/DropZone";

const PRINT_PRESETS = [
  { label: "4 × 6 in (Photo)", wIn: 4, hIn: 6 },
  { label: "5 × 7 in", wIn: 5, hIn: 7 },
  { label: "8 × 10 in", wIn: 8, hIn: 10 },
  { label: "US Letter (8.5 × 11 in)", wIn: 8.5, hIn: 11 },
  { label: "A4 (210 × 297 mm)", wIn: 8.27, hIn: 11.69 },
  { label: "A3 (297 × 420 mm)", wIn: 11.69, hIn: 16.54 },
  { label: "Poster (18 × 24 in)", wIn: 18, hIn: 24 },
];

export default function DpiCalculator() {
  const [pxW, setPxW] = useState(3000);
  const [pxH, setPxH] = useState(2000);
  const [dpi, setDpi] = useState(300);
  const [loadedName, setLoadedName] = useState<string | null>(null);

  const onFiles = useCallback((files: File[]) => {
    const f = files[0];
    if (!f) return;
    const url = URL.createObjectURL(f);
    const img = new Image();
    img.onload = () => {
      setPxW(img.naturalWidth);
      setPxH(img.naturalHeight);
      setLoadedName(f.name);
      URL.revokeObjectURL(url);
    };
    img.src = url;
  }, []);

  const wIn = dpi > 0 ? pxW / dpi : 0;
  const hIn = dpi > 0 ? pxH / dpi : 0;
  const wCm = wIn * 2.54;
  const hCm = hIn * 2.54;
  const megapixels = ((pxW * pxH) / 1_000_000).toFixed(2);
  const ratio = pxH > 0 ? (pxW / pxH).toFixed(2) : "—";

  const qualityLabel =
    dpi >= 300 ? "Print / Gallery Quality" : dpi >= 150 ? "Good for Posters / Drafts" : "Screen / Viewing Distance";

  return (
    <ToolLayout>
      <div className="space-y-5">
        <DropZone
          onFiles={onFiles}
          accept="image/*"
          label={loadedName ? `Loaded: ${loadedName} (${pxW} × ${pxH} px) — drop another to update` : "Optional: drop an image to auto-read pixel dimensions"}
        />

        <div className="grid sm:grid-cols-3 gap-3">
          <label className="rounded-xl border border-border-soft bg-surface p-3.5 text-xs">
            <span className="text-text-secondary block mb-1">Width (pixels)</span>
            <input type="number" min={1} value={pxW} onChange={(e) => setPxW(Math.max(1, Number(e.target.value) || 1))} className="w-full px-2.5 py-1.5 rounded-lg border border-border bg-surface text-sm font-mono" />
          </label>
          <label className="rounded-xl border border-border-soft bg-surface p-3.5 text-xs">
            <span className="text-text-secondary block mb-1">Height (pixels)</span>
            <input type="number" min={1} value={pxH} onChange={(e) => setPxH(Math.max(1, Number(e.target.value) || 1))} className="w-full px-2.5 py-1.5 rounded-lg border border-border bg-surface text-sm font-mono" />
          </label>
          <label className="rounded-xl border border-border-soft bg-surface p-3.5 text-xs">
            <span className="text-text-secondary block mb-1">Target DPI / PPI</span>
            <input type="number" min={10} max={1200} value={dpi} onChange={(e) => setDpi(Math.max(1, Number(e.target.value) || 300))} className="w-full px-2.5 py-1.5 rounded-lg border border-border bg-surface text-sm font-mono" />
          </label>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {[72, 150, 240, 300, 600].map((val) => (
            <button
              key={val}
              type="button"
              onClick={() => setDpi(val)}
              className={`px-3 py-1 rounded-full text-xs border cursor-pointer ${
                dpi === val ? "bg-accent text-white border-accent" : "border-border-soft bg-surface hover:border-accent/40"
              }`}
            >
              {val} DPI
            </button>
          ))}
        </div>

        <div className="grid sm:grid-cols-3 gap-3">
          <div className="rounded-[18px] border border-border-soft bg-surface p-4">
            <p className="text-xs text-text-secondary">Print Size (Inches)</p>
            <p className="text-xl font-heading font-bold mt-1">{wIn.toFixed(2)}″ × {hIn.toFixed(2)}″</p>
          </div>
          <div className="rounded-[18px] border border-border-soft bg-surface p-4">
            <p className="text-xs text-text-secondary">Print Size (Centimeters)</p>
            <p className="text-xl font-heading font-bold mt-1">{wCm.toFixed(1)} × {hCm.toFixed(1)} cm</p>
          </div>
          <div className="rounded-[18px] border border-border-soft bg-surface p-4">
            <p className="text-xs text-text-secondary">Resolution Info</p>
            <p className="text-sm font-heading font-bold mt-1">{megapixels} MP · Ratio {ratio}:1</p>
            <p className="text-[11px] text-success mt-0.5">{qualityLabel}</p>
          </div>
        </div>

        <div className="rounded-[18px] border border-border-soft bg-surface overflow-hidden">
          <div className="px-4 py-3 border-b border-border-soft text-xs font-heading font-semibold">
            Required Pixels at {dpi} DPI for Standard Print Sizes
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-surface-hover/60 text-left text-text-secondary">
                  <th className="px-4 py-2 font-medium">Print Size</th>
                  <th className="px-4 py-2 font-medium">Required Pixels</th>
                  <th className="px-4 py-2 font-medium">Your Image Fits?</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-soft">
                {PRINT_PRESETS.map((p) => {
                  const reqW = Math.round(p.wIn * dpi);
                  const reqH = Math.round(p.hIn * dpi);
                  const fits = (pxW >= reqW && pxH >= reqH) || (pxW >= reqH && pxH >= reqW);
                  return (
                    <tr key={p.label}>
                      <td className="px-4 py-2.5 font-medium">{p.label}</td>
                      <td className="px-4 py-2.5 font-mono">{reqW.toLocaleString()} × {reqH.toLocaleString()} px</td>
                      <td className={`px-4 py-2.5 font-semibold ${fits ? "text-success" : "text-warning-text"}`}>
                        {fits ? "Yes ✓" : "Lower DPI / Upscale"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </ToolLayout>
  );
}
