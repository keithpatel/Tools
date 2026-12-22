"use client";

import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { ToolLayout } from "@/components/ToolLayout";
import { DropZone } from "@/components/DropZone";
import { Download } from "lucide-react";

export default function WaveformGenerator() {
  const [peaks, setPeaks] = useState<number[]>([]);
  const [barColor, setBarColor] = useState("#6366f1");
  const [bgColor, setBgColor] = useState("#0f172a");
  const [barCount, setBarCount] = useState(120);
  const [style, setStyle] = useState<"bars" | "line">("bars");
  const [fileName, setFileName] = useState("");
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const onFiles = useCallback(async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFileName(f.name.replace(/\.[^.]+$/, ""));
    const ctx = new AudioContext();
    const decoded = await ctx.decodeAudioData(await f.arrayBuffer());
    const data = decoded.getChannelData(0);
    const samples = 240;
    const blockSize = Math.floor(data.length / samples);
    const rawPeaks: number[] = [];
    for (let i = 0; i < samples; i++) {
      let max = 0;
      const start = i * blockSize;
      for (let j = 0; j < blockSize; j++) {
        const v = Math.abs(data[start + j] || 0);
        if (v > max) max = v;
      }
      rawPeaks.push(max);
    }
    const maxPeak = Math.max(...rawPeaks, 0.001);
    setPeaks(rawPeaks.map((p) => p / maxPeak));
    await ctx.close();
  }, []);

  const sampled = useMemo(
    () =>
      peaks.length
        ? Array.from({ length: barCount }, (_, i) => peaks[Math.floor((i / barCount) * peaks.length)] || 0)
        : [],
    [peaks, barCount]
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || sampled.length === 0) return;
    const W = 1200;
    const H = 360;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = barColor;
    ctx.strokeStyle = barColor;

    const padX = 48;
    const usableW = W - padX * 2;
    const midY = H / 2;

    if (style === "bars") {
      const step = usableW / sampled.length;
      const barW = Math.max(2, step * 0.62);
      sampled.forEach((p, i) => {
        const bh = Math.max(4, p * (H * 0.78));
        const x = padX + i * step;
        ctx.beginPath();
        ctx.roundRect(x, midY - bh / 2, barW, bh, barW / 2);
        ctx.fill();
      });
    } else {
      ctx.lineWidth = 3;
      ctx.beginPath();
      sampled.forEach((p, i) => {
        const x = padX + (i / (sampled.length - 1)) * usableW;
        const y = midY - p * (H * 0.38);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.beginPath();
      sampled.forEach((p, i) => {
        const x = padX + (i / (sampled.length - 1)) * usableW;
        const y = midY + p * (H * 0.38);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    }
  }, [sampled, barColor, bgColor, style]);

  const downloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${fileName || "waveform"}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, "image/png");
  };

  const downloadSvg = () => {
    const W = 1200;
    const H = 360;
    const padX = 48;
    const usableW = W - padX * 2;
    const midY = H / 2;
    const step = usableW / Math.max(1, sampled.length);
    const barW = Math.max(2, step * 0.62);
    const bars = sampled
      .map((p, i) => {
        const bh = Math.max(4, p * (H * 0.78));
        const x = (padX + i * step).toFixed(1);
        const y = (midY - bh / 2).toFixed(1);
        return `<rect x="${x}" y="${y}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" rx="${(barW / 2).toFixed(1)}" fill="${barColor}"/>`;
      })
      .join("");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="${bgColor}"/>${bars}</svg>`;
    const blob = new Blob([svg], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${fileName || "waveform"}.svg`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <ToolLayout>
      <div className="space-y-4">
        <DropZone onFiles={onFiles} accept="audio/*" label="Drop an audio file to generate a PNG or SVG waveform" />

        {peaks.length > 0 && (
          <>
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <label className="flex items-center gap-1.5">
                Wave <input type="color" value={barColor} onChange={(e) => setBarColor(e.target.value)} className="w-8 h-8 rounded cursor-pointer" />
              </label>
              <label className="flex items-center gap-1.5">
                Background <input type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)} className="w-8 h-8 rounded cursor-pointer" />
              </label>
              <label className="flex items-center gap-2">
                Bars: {barCount}
                <input type="range" min={32} max={200} value={barCount} onChange={(e) => setBarCount(Number(e.target.value))} className="w-28 accent-accent" />
              </label>
              <select value={style} onChange={(e) => setStyle(e.target.value as "bars" | "line")} className="px-2.5 py-1.5 rounded-lg border border-border bg-surface">
                <option value="bars">Mirrored Bars</option>
                <option value="line">Mirrored Line</option>
              </select>
              <div className="flex gap-2 ml-auto">
                <button type="button" onClick={downloadPng} className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-accent text-white font-semibold hover:bg-brand-700 cursor-pointer">
                  <Download className="w-3.5 h-3.5" /> PNG
                </button>
                <button type="button" onClick={downloadSvg} className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl border border-border-soft bg-surface hover:bg-surface-hover font-semibold cursor-pointer">
                  <Download className="w-3.5 h-3.5" /> SVG
                </button>
              </div>
            </div>

            <div className="rounded-[18px] border border-border-soft overflow-hidden">
              <canvas ref={canvasRef} className="w-full h-auto block" />
            </div>
          </>
        )}
      </div>
    </ToolLayout>
  );
}
