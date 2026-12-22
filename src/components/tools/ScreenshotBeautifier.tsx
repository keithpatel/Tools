"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { ToolLayout } from "@/components/ToolLayout";
import { DropZone } from "@/components/DropZone";
import { Download, Copy, Check } from "lucide-react";

const BG_PRESETS = [
  { label: "Indigo", css: "linear-gradient(135deg, #6366f1 0%, #a855f7 100%)", c1: "#6366f1", c2: "#a855f7" },
  { label: "Sunset", css: "linear-gradient(135deg, #f97316 0%, #ec4899 100%)", c1: "#f97316", c2: "#ec4899" },
  { label: "Ocean", css: "linear-gradient(135deg, #06b6d4 0%, #3b82f6 100%)", c1: "#06b6d4", c2: "#3b82f6" },
  { label: "Mint", css: "linear-gradient(135deg, #10b981 0%, #0d9488 100%)", c1: "#10b981", c2: "#0d9488" },
  { label: "Slate", css: "linear-gradient(135deg, #1e293b 0%, #475569 100%)", c1: "#1e293b", c2: "#475569" },
  { label: "Peach", css: "linear-gradient(135deg, #fde68a 0%, #fca5a5 100%)", c1: "#fde68a", c2: "#fca5a5" },
];

export default function ScreenshotBeautifier() {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [presetIdx, setPresetIdx] = useState(0);
  const [padding, setPadding] = useState(64);
  const [radius, setRadius] = useState(16);
  const [shadow, setShadow] = useState(32);
  const [frame, setFrame] = useState<"none" | "macos" | "dark">("macos");
  const [copied, setCopied] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const onFiles = useCallback((files: File[]) => {
    const f = files[0];
    if (!f) return;
    const url = URL.createObjectURL(f);
    const image = new Image();
    image.onload = () => {
      setImg(image);
      URL.revokeObjectURL(url);
    };
    image.src = url;
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !img) return;
    const ctx = canvas.getContext("2d")!;
    const barH = frame === "none" ? 0 : 38;
    const w = img.naturalWidth + padding * 2;
    const h = img.naturalHeight + barH + padding * 2;
    canvas.width = w;
    canvas.height = h;

    const bg = BG_PRESETS[presetIdx];
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, bg.c1);
    grad.addColorStop(1, bg.c2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const x = padding;
    const y = padding;
    const cw = img.naturalWidth;
    const ch = img.naturalHeight + barH;

    // Shadow behind window
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.35)";
    ctx.shadowBlur = shadow * 1.8;
    ctx.shadowOffsetY = shadow * 0.45;
    ctx.beginPath();
    ctx.roundRect(x, y, cw, ch, radius);
    ctx.fillStyle = frame === "dark" ? "#111827" : "#ffffff";
    ctx.fill();
    ctx.restore();

    // Clip rounded window
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, cw, ch, radius);
    ctx.clip();

    if (frame !== "none") {
      ctx.fillStyle = frame === "dark" ? "#1f2937" : "#f3f4f6";
      ctx.fillRect(x, y, cw, barH);
      const dots = ["#ef4444", "#f59e0b", "#10b981"];
      dots.forEach((color, idx) => {
        ctx.beginPath();
        ctx.arc(x + 18 + idx * 18, y + barH / 2, 5.5, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
      });
    }

    ctx.drawImage(img, x, y + barH, img.naturalWidth, img.naturalHeight);
    ctx.restore();
  }, [img, presetIdx, padding, radius, shadow, frame]);

  const downloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "beautified-screenshot.png";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, "image/png");
  };

  const copyPng = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob(async (blob) => {
      if (!blob) return;
      try {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      } catch {}
    }, "image/png");
  };

  return (
    <ToolLayout>
      <div className="space-y-4">
        <DropZone onFiles={onFiles} accept="image/*" label="Drop a screenshot to create a polished mockup" />

        {img && (
          <div className="grid lg:grid-cols-[280px_1fr] gap-5">
            <div className="rounded-[18px] border border-border-soft bg-surface p-4 space-y-4 text-xs">
              <div>
                <p className="font-semibold text-text-secondary mb-2">Background</p>
                <div className="grid grid-cols-3 gap-2">
                  {BG_PRESETS.map((p, i) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => setPresetIdx(i)}
                      style={{ background: p.css }}
                      className={`h-9 rounded-lg border-2 cursor-pointer transition-transform ${
                        i === presetIdx ? "border-text-primary scale-105" : "border-transparent"
                      }`}
                      title={p.label}
                    />
                  ))}
                </div>
              </div>

              <label className="block">
                <span className="text-text-secondary">Padding: {padding}px</span>
                <input type="range" min={16} max={140} value={padding} onChange={(e) => setPadding(Number(e.target.value))} className="w-full accent-accent mt-1" />
              </label>

              <label className="block">
                <span className="text-text-secondary">Corner Radius: {radius}px</span>
                <input type="range" min={0} max={40} value={radius} onChange={(e) => setRadius(Number(e.target.value))} className="w-full accent-accent mt-1" />
              </label>

              <label className="block">
                <span className="text-text-secondary">Shadow: {shadow}px</span>
                <input type="range" min={0} max={64} value={shadow} onChange={(e) => setShadow(Number(e.target.value))} className="w-full accent-accent mt-1" />
              </label>

              <div>
                <p className="font-semibold text-text-secondary mb-1.5">Window Frame</p>
                <div className="grid grid-cols-3 gap-1.5">
                  {(["none", "macos", "dark"] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setFrame(f)}
                      className={`py-1.5 rounded-lg border text-xs capitalize cursor-pointer ${
                        frame === f ? "bg-accent text-white border-accent" : "border-border-soft hover:bg-surface-hover"
                      }`}
                    >
                      {f === "none" ? "None" : f === "macos" ? "Light" : "Dark"}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-2 pt-2">
                <button type="button" onClick={downloadPng} className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-accent text-white font-semibold hover:bg-brand-700 cursor-pointer">
                  <Download className="w-4 h-4" /> Download PNG
                </button>
                <button type="button" onClick={copyPng} className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl border border-border-soft hover:bg-surface-hover font-medium cursor-pointer">
                  {copied ? <Check className="w-4 h-4 text-success" /> : <Copy className="w-4 h-4" />}
                  {copied ? "Copied!" : "Copy Image"}
                </button>
              </div>
            </div>

            <div className="rounded-[18px] border border-border-soft bg-surface-hover/50 p-4 flex items-center justify-center overflow-auto">
              <canvas ref={canvasRef} className="max-w-full max-h-[520px] rounded-xl shadow-sm" />
            </div>
          </div>
        )}
      </div>
    </ToolLayout>
  );
}
