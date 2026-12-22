"use client";

import { useState, useRef, useCallback } from "react";
import { ToolLayout } from "@/components/ToolLayout";
import { DropZone } from "@/components/DropZone";
import { GIFEncoder, quantize, applyPalette } from "gifenc";
import { Download, Loader2, Film } from "lucide-react";

export default function VideoToGif() {
  const [file, setFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState("");
  const [duration, setDuration] = useState(0);
  const [startSec, setStartSec] = useState(0);
  const [endSec, setEndSec] = useState(4);
  const [fps, setFps] = useState(8);
  const [width, setWidth] = useState(480);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [gifUrl, setGifUrl] = useState("");
  const [gifSize, setGifSize] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const onFiles = useCallback((files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    setError(null);
    setGifUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return "";
    });
    setVideoUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(f);
    });
  }, []);

  const convertToGif = async () => {
    const video = videoRef.current;
    if (!video || !file) return;
    const clipLen = Math.max(0.2, endSec - startSec);
    if (clipLen > 20) {
      setError("Keep GIF clips under 20 seconds for best browser performance.");
      return;
    }
    setRunning(true);
    setError(null);
    setProgress(0);

    try {
      const aspect = video.videoHeight / Math.max(1, video.videoWidth);
      const w = Math.round(width);
      const h = Math.max(1, Math.round(w * aspect));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d", { willReadFrequently: true })!;

      const gif = GIFEncoder();
      const totalFrames = Math.max(2, Math.floor(clipLen * fps));
      const delayMs = Math.round(1000 / fps);

      for (let i = 0; i < totalFrames; i++) {
        const targetTime = Math.min(duration, startSec + (i / fps));
        await new Promise<void>((resolve) => {
          const onSeeked = () => {
            video.removeEventListener("seeked", onSeeked);
            resolve();
          };
          video.addEventListener("seeked", onSeeked);
          video.currentTime = targetTime;
        });
        ctx.drawImage(video, 0, 0, w, h);
        const { data } = ctx.getImageData(0, 0, w, h);
        const palette = quantize(data, 256);
        const index = applyPalette(data, palette);
        gif.writeFrame(index, w, h, { palette, delay: delayMs });
        setProgress(Math.round(((i + 1) / totalFrames) * 100));
      }

      gif.finish();
      const blob = new Blob([gif.bytes() as BlobPart], { type: "image/gif" });
      setGifSize(blob.size);
      setGifUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return URL.createObjectURL(blob);
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to encode GIF.");
    } finally {
      setRunning(false);
    }
  };

  return (
    <ToolLayout>
      <div className="space-y-4">
        <DropZone onFiles={onFiles} accept="video/*" label="Drop a video file (MP4, WebM, MOV) to convert to animated GIF" />

        {videoUrl && (
          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-3">
              <video
                ref={videoRef}
                src={videoUrl}
                controls
                muted
                onLoadedMetadata={(e) => {
                  const d = e.currentTarget.duration || 0;
                  setDuration(d);
                  setEndSec(Math.min(4, Number(d.toFixed(1))));
                }}
                className="w-full rounded-xl border border-border-soft bg-black max-h-64"
              />
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <label className="block">
                  <span className="text-text-secondary block mb-1">Start (sec)</span>
                  <input type="number" step="0.1" min={0} max={duration} value={startSec} onChange={(e) => setStartSec(Math.max(0, Number(e.target.value) || 0))} className="w-full px-2.5 py-1.5 rounded-lg border border-border bg-surface font-mono" />
                </label>
                <label className="block">
                  <span className="text-text-secondary block mb-1">End (sec)</span>
                  <input type="number" step="0.1" min={0.2} max={duration} value={endSec} onChange={(e) => setEndSec(Math.min(duration || 60, Number(e.target.value) || 1))} className="w-full px-2.5 py-1.5 rounded-lg border border-border bg-surface font-mono" />
                </label>
                <label className="block">
                  <span className="text-text-secondary block mb-1">FPS: {fps}</span>
                  <input type="range" min={3} max={15} value={fps} onChange={(e) => setFps(Number(e.target.value))} className="w-full accent-accent" />
                </label>
                <label className="block">
                  <span className="text-text-secondary block mb-1">Width: {width}px</span>
                  <input type="range" min={200} max={720} step={20} value={width} onChange={(e) => setWidth(Number(e.target.value))} className="w-full accent-accent" />
                </label>
              </div>
              <button
                type="button"
                onClick={convertToGif}
                disabled={running}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-accent text-white text-xs font-semibold hover:bg-brand-700 disabled:opacity-50 cursor-pointer"
              >
                {running ? <Loader2 className="w-4 h-4 animate-spin" /> : <Film className="w-4 h-4" />}
                {running ? `Encoding GIF ${progress}%...` : "Convert to GIF"}
              </button>
              {running && (
                <div className="h-1.5 w-full rounded-full bg-surface-hover overflow-hidden">
                  <div className="h-full bg-accent transition-all" style={{ width: `${progress}%` }} />
                </div>
              )}
              {error && <p className="text-xs text-error-text">{error}</p>}
            </div>

            <div className="rounded-[18px] border border-border-soft bg-surface p-4 flex flex-col items-center justify-center min-h-[240px]">
              {gifUrl ? (
                <div className="space-y-3 text-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={gifUrl} alt="Generated GIF" className="max-h-64 rounded-lg border border-border-soft mx-auto" />
                  <p className="text-xs text-text-secondary">{(gifSize / 1024).toFixed(1)} KB</p>
                  <a
                    href={gifUrl}
                    download={`${(file?.name || "clip").replace(/\.[^.]+$/, "")}.gif`}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-success text-white text-xs font-semibold hover:opacity-90"
                  >
                    <Download className="w-3.5 h-3.5" /> Download GIF
                  </a>
                </div>
              ) : (
                <p className="text-xs text-text-secondary">Your animated GIF preview will appear here.</p>
              )}
            </div>
          </div>
        )}
      </div>
    </ToolLayout>
  );
}
