"use client";

import { useState, useCallback } from "react";
import { ToolLayout } from "@/components/ToolLayout";
import { DropZone } from "@/components/DropZone";
import { Download, Loader2, Volume2 } from "lucide-react";

function audioBufferToWav(buffer: AudioBuffer): Blob {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const length = buffer.length * numChannels * 2 + 44;
  const ab = new ArrayBuffer(length);
  const view = new DataView(ab);
  const writeStr = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
  };
  writeStr(0, "RIFF");
  view.setUint32(4, length - 8, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * 2, true);
  view.setUint16(32, numChannels * 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, buffer.length * numChannels * 2, true);

  let offset = 44;
  const channels = Array.from({ length: numChannels }, (_, c) => buffer.getChannelData(c));
  for (let i = 0; i < buffer.length; i++) {
    for (let c = 0; c < numChannels; c++) {
      const s = Math.max(-1, Math.min(1, channels[c][i]));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      offset += 2;
    }
  }
  return new Blob([ab], { type: "audio/wav" });
}

export default function AudioNormalizer() {
  const [file, setFile] = useState<File | null>(null);
  const [mode, setMode] = useState<"normalize" | "boost">("normalize");
  const [targetDb, setTargetDb] = useState(-1);
  const [gainDb, setGainDb] = useState(6);
  const [stats, setStats] = useState<{ peakDb: number; rmsDb: number; duration: number } | null>(null);
  const [running, setRunning] = useState(false);
  const [outUrl, setOutUrl] = useState("");
  const [error, setError] = useState<string | null>(null);

  const onFiles = useCallback(async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    setError(null);
    setStats(null);
    setOutUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return "";
    });
    try {
      const ctx = new AudioContext();
      const decoded = await ctx.decodeAudioData(await f.arrayBuffer());
      let peak = 0;
      let sumSq = 0;
      let count = 0;
      for (let c = 0; c < decoded.numberOfChannels; c++) {
        const data = decoded.getChannelData(c);
        for (let i = 0; i < data.length; i++) {
          const v = Math.abs(data[i]);
          if (v > peak) peak = v;
          sumSq += data[i] * data[i];
          count++;
        }
      }
      const rms = Math.sqrt(sumSq / Math.max(1, count));
      setStats({
        peakDb: peak > 0 ? 20 * Math.log10(peak) : -Infinity,
        rmsDb: rms > 0 ? 20 * Math.log10(rms) : -Infinity,
        duration: decoded.duration,
      });
      await ctx.close();
    } catch {
      setError("Could not decode audio file.");
    }
  }, []);

  const process = async () => {
    if (!file) return;
    setRunning(true);
    setError(null);
    try {
      const ctx = new AudioContext();
      const decoded = await ctx.decodeAudioData(await file.arrayBuffer());
      let peak = 0;
      for (let c = 0; c < decoded.numberOfChannels; c++) {
        const data = decoded.getChannelData(c);
        for (let i = 0; i < data.length; i++) {
          const v = Math.abs(data[i]);
          if (v > peak) peak = v;
        }
      }
      const targetLinear = Math.pow(10, targetDb / 20);
      const gain = mode === "normalize" ? (peak > 0 ? targetLinear / peak : 1) : Math.pow(10, gainDb / 20);

      for (let c = 0; c < decoded.numberOfChannels; c++) {
        const data = decoded.getChannelData(c);
        for (let i = 0; i < data.length; i++) {
          // Soft clip limiter to prevent harsh digital distortion
          const s = data[i] * gain;
          data[i] = Math.abs(s) > 0.98 ? Math.tanh(s) : s;
        }
      }
      const wavBlob = audioBufferToWav(decoded);
      setOutUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return URL.createObjectURL(wavBlob);
      });
      await ctx.close();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Processing failed.");
    } finally {
      setRunning(false);
    }
  };

  return (
    <ToolLayout>
      <div className="space-y-4">
        <DropZone onFiles={onFiles} accept="audio/*" label="Drop an audio file (MP3, WAV, M4A, OGG) to normalize or boost volume" />

        {stats && (
          <div className="grid sm:grid-cols-3 gap-3 text-xs">
            <div className="rounded-xl border border-border-soft bg-surface p-3.5">
              <span className="text-text-secondary">Peak Level</span>
              <p className="text-lg font-mono font-bold mt-0.5">{stats.peakDb.toFixed(1)} dBFS</p>
            </div>
            <div className="rounded-xl border border-border-soft bg-surface p-3.5">
              <span className="text-text-secondary">RMS Loudness</span>
              <p className="text-lg font-mono font-bold mt-0.5">{stats.rmsDb.toFixed(1)} dBFS</p>
            </div>
            <div className="rounded-xl border border-border-soft bg-surface p-3.5">
              <span className="text-text-secondary">Duration</span>
              <p className="text-lg font-mono font-bold mt-0.5">{stats.duration.toFixed(1)} s</p>
            </div>
          </div>
        )}

        {file && (
          <div className="rounded-[18px] border border-border-soft bg-surface p-4 space-y-4 text-xs">
            <div className="inline-flex p-1 rounded-xl border border-border-soft bg-surface-hover gap-1">
              <button type="button" onClick={() => setMode("normalize")} className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${mode === "normalize" ? "bg-accent text-white" : ""}`}>
                Peak Normalize
              </button>
              <button type="button" onClick={() => setMode("boost")} className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${mode === "boost" ? "bg-accent text-white" : ""}`}>
                Manual Volume Boost
              </button>
            </div>

            {mode === "normalize" ? (
              <label className="block max-w-sm">
                <span className="text-text-secondary">Target Peak: {targetDb} dBFS</span>
                <input type="range" min={-12} max={0} step={0.5} value={targetDb} onChange={(e) => setTargetDb(Number(e.target.value))} className="w-full accent-accent mt-1" />
              </label>
            ) : (
              <label className="block max-w-sm">
                <span className="text-text-secondary">Gain: {gainDb >= 0 ? `+${gainDb}` : gainDb} dB</span>
                <input type="range" min={-12} max={18} step={0.5} value={gainDb} onChange={(e) => setGainDb(Number(e.target.value))} className="w-full accent-accent mt-1" />
              </label>
            )}

            <button
              type="button"
              onClick={process}
              disabled={running}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-accent text-white font-semibold hover:bg-brand-700 disabled:opacity-50 cursor-pointer"
            >
              {running ? <Loader2 className="w-4 h-4 animate-spin" /> : <Volume2 className="w-4 h-4" />}
              {running ? "Processing..." : "Process & Export WAV"}
            </button>
          </div>
        )}

        {error && <p className="text-xs text-error-text">{error}</p>}

        {outUrl && (
          <div className="rounded-[18px] border border-border-soft bg-surface p-4 space-y-3">
            <audio controls src={outUrl} className="w-full" />
            <a
              href={outUrl}
              download={`normalized-${(file?.name || "audio").replace(/\.[^.]+$/, "")}.wav`}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-success text-white text-xs font-semibold hover:opacity-90"
            >
              <Download className="w-3.5 h-3.5" /> Download WAV
            </a>
          </div>
        )}
      </div>
    </ToolLayout>
  );
}
