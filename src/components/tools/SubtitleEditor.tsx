"use client";

import { useState, useCallback } from "react";
import { ToolLayout } from "@/components/ToolLayout";
import { DropZone } from "@/components/DropZone";
import { Download, Plus, Trash2, Clock } from "lucide-react";

interface Cue {
  id: number;
  startMs: number;
  endMs: number;
  text: string;
}

function parseTimeToMs(str: string): number {
  const m = str.trim().match(/(?:(\d{1,2}):)?(\d{2}):(\d{2})[,.](\d{3})/);
  if (!m) return 0;
  const h = Number(m[1] || 0);
  const min = Number(m[2]);
  const s = Number(m[3]);
  const ms = Number(m[4]);
  return ((h * 60 + min) * 60 + s) * 1000 + ms;
}

function fmtTime(ms: number, sep: "," | "."): string {
  const clamped = Math.max(0, Math.round(ms));
  const h = Math.floor(clamped / 3_600_000);
  const m = Math.floor((clamped % 3_600_000) / 60_000);
  const s = Math.floor((clamped % 60_000) / 1000);
  const r = clamped % 1000;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}${sep}${String(r).padStart(3, "0")}`;
}

function parseSubtitles(raw: string): Cue[] {
  const cleaned = raw.replace(/\r\n/g, "\n").replace(/^WEBVTT.*?\n\n/i, "").trim();
  if (!cleaned) return [];
  const blocks = cleaned.split(/\n{2,}/);
  const cues: Cue[] = [];
  let id = 1;
  for (const block of blocks) {
    const lines = block.split("\n").map((l) => l.trimEnd());
    const timeIdx = lines.findIndex((l) => l.includes("-->"));
    if (timeIdx === -1) continue;
    const [startStr, endStr] = lines[timeIdx].split("-->");
    const text = lines.slice(timeIdx + 1).join("\n").trim();
    cues.push({
      id: id++,
      startMs: parseTimeToMs(startStr),
      endMs: parseTimeToMs(endStr.split(" ")[0]),
      text,
    });
  }
  return cues;
}

const SAMPLE_SRT = `1
00:00:01,000 --> 00:00:03,500
Welcome to MultiTool Subtitle Editor.

2
00:00:04,000 --> 00:00:07,200
Shift timestamps, edit cues, and convert SRT to VTT.`;

export default function SubtitleEditor() {
  const [cues, setCues] = useState<Cue[]>(() => parseSubtitles(SAMPLE_SRT));
  const [shiftMs, setShiftMs] = useState(500);

  const onFiles = useCallback(async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    const text = await f.text();
    setCues(parseSubtitles(text));
  }, []);

  const applyShift = (delta: number) => {
    setCues((prev) =>
      prev.map((c) => ({
        ...c,
        startMs: Math.max(0, c.startMs + delta),
        endMs: Math.max(0, c.endMs + delta),
      }))
    );
  };

  const download = (format: "srt" | "vtt" | "txt") => {
    let content = "";
    if (format === "srt") {
      content = cues
        .map((c, i) => `${i + 1}\n${fmtTime(c.startMs, ",")} --> ${fmtTime(c.endMs, ",")}\n${c.text}`)
        .join("\n\n");
    } else if (format === "vtt") {
      content =
        "WEBVTT\n\n" +
        cues
          .map((c) => `${fmtTime(c.startMs, ".")} --> ${fmtTime(c.endMs, ".")}\n${c.text}`)
          .join("\n\n");
    } else {
      content = cues.map((c) => c.text).join("\n");
    }
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `subtitles.${format}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <ToolLayout>
      <div className="space-y-4">
        <DropZone onFiles={onFiles} accept=".srt,.vtt,.txt" label="Drop an .SRT or .VTT subtitle file to edit & convert" />

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-border-soft bg-surface">
            <Clock className="w-3.5 h-3.5 text-text-secondary" />
            <input
              type="number"
              value={shiftMs}
              onChange={(e) => setShiftMs(Number(e.target.value) || 0)}
              className="w-20 px-1.5 py-0.5 rounded border border-border bg-surface font-mono"
            />
            <span>ms</span>
            <button type="button" onClick={() => applyShift(-Math.abs(shiftMs))} className="px-2 py-1 rounded bg-surface-hover hover:bg-accent/15 cursor-pointer">
              − Shift
            </button>
            <button type="button" onClick={() => applyShift(Math.abs(shiftMs))} className="px-2 py-1 rounded bg-surface-hover hover:bg-accent/15 cursor-pointer">
              + Shift
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              const last = cues[cues.length - 1];
              const start = last ? last.endMs + 200 : 0;
              setCues([...cues, { id: Date.now(), startMs: start, endMs: start + 2500, text: "New caption" }]);
            }}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-border-soft bg-surface hover:bg-surface-hover cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add Cue
          </button>

          <div className="flex gap-1.5 ml-auto">
            <button type="button" onClick={() => download("srt")} className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-accent text-white font-semibold hover:bg-brand-700 cursor-pointer">
              <Download className="w-3.5 h-3.5" /> .SRT
            </button>
            <button type="button" onClick={() => download("vtt")} className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-border-soft bg-surface hover:bg-surface-hover font-semibold cursor-pointer">
              <Download className="w-3.5 h-3.5" /> .VTT
            </button>
            <button type="button" onClick={() => download("txt")} className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-border-soft bg-surface hover:bg-surface-hover cursor-pointer">
              <Download className="w-3.5 h-3.5" /> .TXT
            </button>
          </div>
        </div>

        <div className="space-y-2 max-h-[460px] overflow-y-auto">
          {cues.map((cue, idx) => (
            <div key={cue.id} className="rounded-xl border border-border-soft bg-surface p-3 space-y-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold text-text-secondary w-6">#{idx + 1}</span>
                <input
                  defaultValue={fmtTime(cue.startMs, ",")}
                  key={`s-${cue.id}-${cue.startMs}`}
                  onBlur={(e) => {
                    const ms = parseTimeToMs(e.target.value);
                    setCues((prev) => prev.map((c) => (c.id === cue.id ? { ...c, startMs: ms } : c)));
                  }}
                  className="w-32 px-2 py-1 rounded border border-border bg-surface font-mono"
                />
                <span>→</span>
                <input
                  defaultValue={fmtTime(cue.endMs, ",")}
                  key={`e-${cue.id}-${cue.endMs}`}
                  onBlur={(e) => {
                    const ms = parseTimeToMs(e.target.value);
                    setCues((prev) => prev.map((c) => (c.id === cue.id ? { ...c, endMs: ms } : c)));
                  }}
                  className="w-32 px-2 py-1 rounded border border-border bg-surface font-mono"
                />
                <button
                  type="button"
                  onClick={() => setCues(cues.filter((c) => c.id !== cue.id))}
                  className="ml-auto p-1.5 rounded hover:bg-error-soft text-error-text cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <textarea
                value={cue.text}
                onChange={(e) => setCues(cues.map((c) => (c.id === cue.id ? { ...c, text: e.target.value } : c)))}
                rows={2}
                className="w-full px-2.5 py-1.5 rounded border border-border bg-surface-hover/30 text-xs"
              />
            </div>
          ))}
        </div>
      </div>
    </ToolLayout>
  );
}
