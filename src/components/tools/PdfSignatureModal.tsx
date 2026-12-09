"use client";

import { useState, useRef, useEffect } from "react";
import { PenLine, Type, Upload, Eraser, X, Check } from "lucide-react";

type Tab = "draw" | "type" | "upload";

export function PdfSignatureModal({
  open,
  onClose,
  onApply,
  initialColor = "#111111",
}: {
  open: boolean;
  onClose: () => void;
  onApply: (dataUrl: string) => void;
  initialColor?: string;
}) {
  const [tab, setTab] = useState<Tab>("draw");
  const [color, setColor] = useState(initialColor);
  const [typedName, setTypedName] = useState("");
  const [hasStroke, setHasStroke] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawing = useRef(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const getPos = (e: React.MouseEvent | React.TouchEvent) => {
    const c = canvasRef.current;
    if (!c) return { x: 0, y: 0 };
    const r = c.getBoundingClientRect();
    const cx = "touches" in e ? e.touches[0].clientX : (e as React.MouseEvent).clientX;
    const cy = "touches" in e ? e.touches[0].clientY : (e as React.MouseEvent).clientY;
    return {
      x: ((cx - r.left) / r.width) * c.width,
      y: ((cy - r.top) / r.height) * c.height,
    };
  };

  const start = (e: React.MouseEvent | React.TouchEvent) => {
    const c = canvasRef.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    drawing.current = true;
    setHasStroke(true);
    const { x, y } = getPos(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.strokeStyle = color;
    ctx.lineWidth = 3.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    e.preventDefault();
  };

  const move = (e: React.MouseEvent | React.TouchEvent) => {
    if (!drawing.current) return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const { x, y } = getPos(e);
    ctx.lineTo(x, y);
    ctx.stroke();
    e.preventDefault();
  };

  const end = () => {
    drawing.current = false;
  };

  const clearCanvas = () => {
    const c = canvasRef.current;
    c?.getContext("2d")?.clearRect(0, 0, c.width, c.height);
    setHasStroke(false);
  };

  const applyDraw = () => {
    const c = canvasRef.current;
    if (!c || !hasStroke) return;
    onApply(c.toDataURL("image/png"));
    onClose();
  };

  const applyTyped = () => {
    const name = typedName.trim();
    if (!name) return;
    const c = document.createElement("canvas");
    c.width = 600;
    c.height = 160;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.fillStyle = color;
    ctx.font = "italic 64px Georgia, 'Brush Script MT', cursive, serif";
    ctx.textBaseline = "middle";
    ctx.fillText(name, 20, 84, 560);
    onApply(c.toDataURL("image/png"));
    onClose();
  };

  const onUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const rd = new FileReader();
    rd.onload = () => {
      if (typeof rd.result === "string") {
        onApply(rd.result);
        onClose();
      }
    };
    rd.readAsDataURL(f);
    e.target.value = "";
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-label="Create signature"
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-border bg-surface-raised shadow-2xl p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-heading font-bold text-text-primary">Add Signature</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close signature modal"
            className="p-2 rounded-lg hover:bg-surface-hover text-text-secondary cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-surface-hover border border-border-soft">
          {(
            [
              { id: "draw" as Tab, label: "Draw", icon: PenLine },
              { id: "type" as Tab, label: "Type", icon: Type },
              { id: "upload" as Tab, label: "Upload", icon: Upload },
            ]
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                tab === id
                  ? "bg-surface text-accent shadow-resting"
                  : "text-text-secondary hover:text-text-primary"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>

        {tab !== "upload" && (
          <div className="flex items-center gap-2 text-xs text-text-secondary">
            <span>Ink color:</span>
            {["#111111", "#1d4ed8", "#be185d", "#047857"].map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                  color === c ? "border-accent scale-110" : "border-transparent"
                }`}
                style={{ backgroundColor: c }}
                aria-label={`Ink color ${c}`}
              />
            ))}
          </div>
        )}

        {tab === "draw" && (
          <div className="space-y-3">
            <div className="rounded-xl border-2 border-dashed border-border bg-white overflow-hidden">
              <canvas
                ref={canvasRef}
                width={520}
                height={180}
                onMouseDown={start}
                onMouseMove={move}
                onMouseUp={end}
                onMouseLeave={end}
                onTouchStart={start}
                onTouchMove={move}
                onTouchEnd={end}
                className="w-full h-44 cursor-crosshair touch-none block"
              />
            </div>
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={clearCanvas}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border-soft text-xs font-medium text-text-secondary hover:bg-surface-hover cursor-pointer"
              >
                <Eraser className="w-3.5 h-3.5" />
                Clear
              </button>
              <button
                type="button"
                disabled={!hasStroke}
                onClick={applyDraw}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-accent text-white text-xs font-semibold hover:bg-accent-dark disabled:opacity-40 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                Use Signature
              </button>
            </div>
          </div>
        )}

        {tab === "type" && (
          <div className="space-y-3">
            <input
              type="text"
              value={typedName}
              onChange={(e) => setTypedName(e.target.value)}
              placeholder="Type your full name..."
              autoFocus
              className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-surface text-sm outline-none focus:border-accent"
            />
            <div className="h-28 rounded-xl border border-border-soft bg-white flex items-center justify-center px-4 overflow-hidden">
              {typedName.trim() ? (
                <span
                  className="text-3xl italic truncate"
                  style={{ fontFamily: "Georgia, cursive, serif", color }}
                >
                  {typedName}
                </span>
              ) : (
                <span className="text-xs text-gray-400">Signature preview</span>
              )}
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                disabled={!typedName.trim()}
                onClick={applyTyped}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-accent text-white text-xs font-semibold hover:bg-accent-dark disabled:opacity-40 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                Use Signature
              </button>
            </div>
          </div>
        )}

        {tab === "upload" && (
          <label className="flex flex-col items-center justify-center h-40 rounded-xl border-2 border-dashed border-border hover:border-accent/50 bg-surface cursor-pointer transition-colors">
            <Upload className="w-6 h-6 text-accent mb-2" />
            <span className="text-sm font-medium text-text-primary">Upload signature image</span>
            <span className="text-xs text-text-secondary mt-0.5">PNG (transparent) or JPG</span>
            <input type="file" accept="image/*" onChange={onUpload} className="hidden" />
          </label>
        )}
      </div>
    </div>
  );
}
