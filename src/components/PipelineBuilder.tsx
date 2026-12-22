"use client";

import { useState, useEffect } from "react";
import JSZip from "jszip";
import {
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Play,
  Download,
  Archive,
  Save,
  Loader2,
  Workflow,
  Copy,
  Check,
} from "lucide-react";
import { DropZone } from "@/components/DropZone";
import { cn } from "@/lib/utils";
import {
  BUILTIN_PRESETS,
  STEP_CATALOG,
  runImagePipeline,
  runPdfPipeline,
  runTextPipeline,
  type PipelineDomain,
  type PipelinePreset,
  type PipelineResultItem,
  type PipelineStep,
  type PipelineStepType,
} from "@/lib/pipelineEngine";

const STORAGE_KEY = "multitool-custom-pipelines";
const MAX_STEPS = 4;

function fmtSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function PipelineBuilder() {
  const [domain, setDomain] = useState<PipelineDomain>("image");
  const [steps, setSteps] = useState<PipelineStep[]>(BUILTIN_PRESETS[0].steps);
  const [customPresets, setCustomPresets] = useState<PipelinePreset[]>([]);
  const [presetName, setPresetName] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [textInput, setTextInput] = useState("");
  const [textOutput, setTextOutput] = useState("");
  const [results, setResults] = useState<PipelineResultItem[]>([]);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusLabel, setStatusLabel] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [copiedText, setCopiedText] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setCustomPresets(parsed);
      }
    } catch {}
  }, []);

  const persistPresets = (next: PipelinePreset[]) => {
    setCustomPresets(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {}
  };

  const domainSteps = (Object.entries(STEP_CATALOG) as [PipelineStepType, (typeof STEP_CATALOG)[PipelineStepType]][])
    .filter(([, meta]) => meta.domain === domain);

  const switchDomain = (next: PipelineDomain) => {
    setDomain(next);
    setFiles([]);
    setResults([]);
    setTextOutput("");
    setError(null);
    const preset = BUILTIN_PRESETS.find((p) => p.domain === next);
    setSteps(preset ? preset.steps.map((s) => ({ ...s, id: `${Date.now()}-${Math.random()}` })) : []);
  };

  const addStep = (type: PipelineStepType) => {
    if (steps.length >= MAX_STEPS) return;
    setSteps([
      ...steps,
      {
        id: `${Date.now()}-${Math.random()}`,
        type,
        params: { ...STEP_CATALOG[type].defaultParams },
      },
    ]);
  };

  const removeStep = (id: string) => setSteps(steps.filter((s) => s.id !== id));

  const moveStep = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= steps.length) return;
    const copy = [...steps];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    setSteps(copy);
  };

  const updateParam = (id: string, key: string, value: string | number | boolean) => {
    setSteps(steps.map((s) => (s.id === id ? { ...s, params: { ...s.params, [key]: value } } : s)));
  };

  const loadPreset = (preset: PipelinePreset) => {
    setDomain(preset.domain);
    setSteps(preset.steps.map((s) => ({ ...s, id: `${Date.now()}-${Math.random()}`, params: { ...s.params } })));
    setResults([]);
    setError(null);
  };

  const savePreset = () => {
    const name = presetName.trim();
    if (!name || steps.length < 2) return;
    const next: PipelinePreset = {
      id: `custom-${Date.now()}`,
      name,
      description: steps.map((s) => STEP_CATALOG[s.type].label).join(" → "),
      domain,
      steps: steps.map((s) => ({ ...s, params: { ...s.params } })),
    };
    persistPresets([next, ...customPresets]);
    setPresetName("");
  };

  const deletePreset = (id: string) => persistPresets(customPresets.filter((p) => p.id !== id));

  const run = async () => {
    setError(null);
    if (steps.length === 0) {
      setError("Add at least one step to run the pipeline.");
      return;
    }
    if (domain === "text") {
      setTextOutput(runTextPipeline(textInput, steps));
      return;
    }
    if (files.length === 0) {
      setError(`Drop at least one ${domain.toUpperCase()} file first.`);
      return;
    }
    setRunning(true);
    setProgress(0);
    setResults([]);
    try {
      const res =
        domain === "image"
          ? await runImagePipeline(files, steps, (p, l) => {
              setProgress(p);
              setStatusLabel(l);
            })
          : await runPdfPipeline(files, steps, (p, l) => {
              setProgress(p);
              setStatusLabel(l);
            });
      setResults(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Pipeline failed. Check file types and step settings.");
    } finally {
      setRunning(false);
    }
  };

  const downloadOne = (item: PipelineResultItem) => {
    const url = URL.createObjectURL(item.blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = item.filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const downloadZip = async () => {
    const zip = new JSZip();
    results.forEach((r) => zip.file(r.filename, r.blob));
    const blob = await zip.generateAsync({ type: "blob" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `pipeline-${domain}-output.zip`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const allPresets = [...customPresets, ...BUILTIN_PRESETS];

  return (
    <div className="space-y-6">
      {/* Domain Tabs */}
      <div className="inline-flex p-1 rounded-xl border border-border-soft bg-surface gap-1">
        {(["image", "pdf", "text"] as PipelineDomain[]).map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => switchDomain(d)}
            className={cn(
              "px-4 py-2 rounded-lg text-xs font-semibold capitalize transition-all cursor-pointer min-h-[36px]",
              domain === d ? "bg-accent text-white shadow-xs" : "text-text-secondary hover:text-text-primary"
            )}
          >
            {d} Pipeline
          </button>
        ))}
      </div>

      {/* Presets Row */}
      <div>
        <h2 className="text-xs font-semibold uppercase tracking-wider text-text-secondary mb-2">
          Saved &amp; Built-in Presets
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {allPresets.map((p) => (
            <div
              key={p.id}
              className="rounded-xl border border-border-soft bg-surface hover:border-accent/40 p-3 flex flex-col justify-between gap-2 transition-colors"
            >
              <button type="button" onClick={() => loadPreset(p)} className="text-left cursor-pointer">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-text-primary truncate">{p.name}</span>
                  <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-surface-hover text-text-secondary shrink-0">
                    {p.domain}
                  </span>
                </div>
                <p className="text-[11px] text-text-secondary mt-1 line-clamp-2">{p.description}</p>
              </button>
              {!p.builtIn && (
                <button
                  type="button"
                  onClick={() => deletePreset(p.id)}
                  className="text-[10px] text-error-text hover:underline self-end cursor-pointer"
                >
                  Delete preset
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Step Chain Builder */}
      <div className="rounded-[18px] border border-border-soft bg-surface p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Workflow className="w-4 h-4 text-accent" />
            <h2 className="text-sm font-heading font-semibold">
              Pipeline Steps ({steps.length}/{MAX_STEPS})
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <input
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
              placeholder="Preset name..."
              className="px-3 py-1.5 text-xs rounded-lg border border-border bg-surface text-text-primary w-40"
            />
            <button
              type="button"
              onClick={savePreset}
              disabled={!presetName.trim() || steps.length < 2}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-border-soft bg-surface-hover hover:border-accent/40 text-xs font-medium disabled:opacity-40 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" /> Save Preset
            </button>
          </div>
        </div>

        <div className="space-y-2.5">
          {steps.map((step, idx) => {
            const meta = STEP_CATALOG[step.type];
            return (
              <div
                key={step.id}
                className="rounded-xl border border-border-soft bg-surface-hover/40 p-3.5 flex flex-col sm:flex-row sm:items-center gap-3"
              >
                <div className="flex items-center gap-2.5 flex-1 min-w-0">
                  <span className="w-6 h-6 rounded-full bg-accent text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-text-primary">{meta.label}</p>
                    <p className="text-[11px] text-text-secondary truncate">{meta.description}</p>
                  </div>
                </div>

                {/* Inline step parameters */}
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {step.type === "img-resize" && (
                    <label className="flex items-center gap-1.5">
                      Max px
                      <input
                        type="number"
                        value={Number(step.params.maxWidth)}
                        onChange={(e) => updateParam(step.id, "maxWidth", Number(e.target.value) || 1200)}
                        className="w-20 px-2 py-1 rounded border border-border bg-surface text-xs"
                      />
                    </label>
                  )}
                  {step.type === "img-compress" && (
                    <label className="flex items-center gap-1.5">
                      Quality {step.params.quality}%
                      <input
                        type="range"
                        min={15}
                        max={95}
                        value={Number(step.params.quality)}
                        onChange={(e) => updateParam(step.id, "quality", Number(e.target.value))}
                        className="w-24 accent-accent"
                      />
                    </label>
                  )}
                  {step.type === "img-convert" && (
                    <select
                      value={String(step.params.format)}
                      onChange={(e) => updateParam(step.id, "format", e.target.value)}
                      className="px-2 py-1 rounded border border-border bg-surface text-xs"
                    >
                      <option value="image/webp">WebP</option>
                      <option value="image/jpeg">JPEG</option>
                      <option value="image/png">PNG</option>
                    </select>
                  )}
                  {(step.type === "img-rotate" || step.type === "pdf-rotate") && (
                    <select
                      value={String(step.params.degrees)}
                      onChange={(e) => updateParam(step.id, "degrees", Number(e.target.value))}
                      className="px-2 py-1 rounded border border-border bg-surface text-xs"
                    >
                      <option value="90">90°</option>
                      <option value="180">180°</option>
                      <option value="270">270°</option>
                    </select>
                  )}
                  {(step.type === "img-watermark" || step.type === "pdf-watermark") && (
                    <input
                      value={String(step.params.text)}
                      onChange={(e) => updateParam(step.id, "text", e.target.value)}
                      placeholder="Watermark text"
                      className="w-36 px-2 py-1 rounded border border-border bg-surface text-xs"
                    />
                  )}
                  {step.type === "txt-case" && (
                    <select
                      value={String(step.params.mode)}
                      onChange={(e) => updateParam(step.id, "mode", e.target.value)}
                      className="px-2 py-1 rounded border border-border bg-surface text-xs"
                    >
                      <option value="lower">lowercase</option>
                      <option value="upper">UPPERCASE</option>
                      <option value="title">Title Case</option>
                    </select>
                  )}
                  {step.type === "txt-sort" && (
                    <select
                      value={String(step.params.direction)}
                      onChange={(e) => updateParam(step.id, "direction", e.target.value)}
                      className="px-2 py-1 rounded border border-border bg-surface text-xs"
                    >
                      <option value="asc">A → Z</option>
                      <option value="desc">Z → A</option>
                    </select>
                  )}
                  {step.type === "txt-replace" && (
                    <>
                      <input
                        value={String(step.params.find)}
                        onChange={(e) => updateParam(step.id, "find", e.target.value)}
                        placeholder="Find"
                        className="w-24 px-2 py-1 rounded border border-border bg-surface text-xs"
                      />
                      <input
                        value={String(step.params.replace)}
                        onChange={(e) => updateParam(step.id, "replace", e.target.value)}
                        placeholder="Replace"
                        className="w-24 px-2 py-1 rounded border border-border bg-surface text-xs"
                      />
                    </>
                  )}
                </div>

                {/* Reorder / Remove */}
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => moveStep(idx, -1)}
                    disabled={idx === 0}
                    className="p-1.5 rounded hover:bg-surface disabled:opacity-30 cursor-pointer"
                    aria-label="Move step up"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveStep(idx, 1)}
                    disabled={idx === steps.length - 1}
                    className="p-1.5 rounded hover:bg-surface disabled:opacity-30 cursor-pointer"
                    aria-label="Move step down"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeStep(step.id)}
                    className="p-1.5 rounded hover:bg-error-soft text-text-secondary hover:text-error-text cursor-pointer"
                    aria-label="Remove step"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Add Step Buttons */}
        {steps.length < MAX_STEPS && (
          <div className="pt-2 flex flex-wrap gap-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary mr-1 self-center">
              Add step:
            </span>
            {domainSteps.map(([type, meta]) => (
              <button
                key={type}
                type="button"
                onClick={() => addStep(type)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full border border-border-soft bg-surface hover:border-accent/40 hover:text-accent text-xs transition-colors cursor-pointer"
              >
                <Plus className="w-3 h-3" /> {meta.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Input Area */}
      {domain === "text" ? (
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-semibold text-text-secondary block mb-1.5">Input Text</label>
            <textarea
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder="Paste text lines to process..."
              className="w-full h-48 p-3 rounded-xl border border-border bg-surface text-xs font-mono"
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-text-secondary">Output Text</label>
              {textOutput && (
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(textOutput);
                    setCopiedText(true);
                    setTimeout(() => setCopiedText(false), 1800);
                  }}
                  className="inline-flex items-center gap-1 text-xs text-accent cursor-pointer"
                >
                  {copiedText ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedText ? "Copied" : "Copy"}
                </button>
              )}
            </div>
            <textarea
              readOnly
              value={textOutput}
              placeholder="Run pipeline to see output..."
              className="w-full h-48 p-3 rounded-xl border border-border bg-surface-hover/50 text-xs font-mono"
            />
          </div>
        </div>
      ) : (
        <DropZone
          onFiles={(incoming) => {
            setFiles(incoming);
            setResults([]);
            setError(null);
          }}
          accept={domain === "image" ? "image/*,.heic,.heif" : ".pdf"}
          multiple
          label={
            files.length > 0
              ? `${files.length} file${files.length === 1 ? "" : "s"} selected (${fmtSize(files.reduce((s, f) => s + f.size, 0))}) — drop to replace`
              : `Drop ${domain === "image" ? "images (PNG, JPG, WebP, HEIC)" : "PDF files"} to run pipeline`
          }
        />
      )}

      {error && (
        <div className="p-3 rounded-xl bg-error-soft border border-error-border text-xs text-error-text">
          {error}
        </div>
      )}

      {/* Run Button & Progress */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={run}
          disabled={running || steps.length === 0}
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-accent text-white text-sm font-semibold hover:bg-brand-700 disabled:opacity-50 cursor-pointer min-h-[46px]"
        >
          {running ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
          {running ? `Running ${progress}%...` : "Run Pipeline"}
        </button>

        {results.length > 1 && (
          <button
            type="button"
            onClick={downloadZip}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-success text-white text-sm font-semibold hover:opacity-90 cursor-pointer min-h-[46px]"
          >
            <Archive className="w-4 h-4" />
            Download All as ZIP ({results.length})
          </button>
        )}

        {running && statusLabel && <span className="text-xs text-text-secondary truncate">{statusLabel}</span>}
      </div>

      {running && (
        <div className="h-2 w-full rounded-full bg-surface-hover overflow-hidden">
          <div className="h-full bg-accent transition-all duration-200" style={{ width: `${progress}%` }} />
        </div>
      )}

      {/* Results */}
      {results.length > 0 && (
        <div className="rounded-[18px] border border-border-soft bg-surface divide-y divide-border-soft overflow-hidden">
          {results.map((r, i) => {
            const pct = r.originalSize > 0 ? ((1 - r.outputSize / r.originalSize) * 100).toFixed(1) : "0";
            return (
              <div key={i} className="px-4 py-3 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <p className="font-semibold text-text-primary truncate">{r.filename}</p>
                  <p className="text-[11px] text-text-secondary">
                    {fmtSize(r.originalSize)} → {fmtSize(r.outputSize)}{" "}
                    <span className={Number(pct) >= 0 ? "text-success font-semibold" : "text-warning-text font-semibold"}>
                      ({Number(pct) >= 0 ? `-${pct}%` : `+${Math.abs(Number(pct))}%`})
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => downloadOne(r)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-border-soft hover:border-accent/40 hover:text-accent cursor-pointer shrink-0"
                >
                  <Download className="w-3.5 h-3.5" /> Download
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
