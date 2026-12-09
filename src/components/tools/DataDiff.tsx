"use client";

import { useState, useMemo } from "react";
import { diffLines } from "diff";
import { load as loadYaml } from "js-yaml";
import { XMLParser } from "fast-xml-parser";
import { ArrowLeftRight, Sparkles } from "lucide-react";

type DataFormat = "auto" | "json" | "yaml" | "xml";

function sortKeysDeep(val: unknown): unknown {
  if (Array.isArray(val)) return val.map(sortKeysDeep);
  if (val && typeof val === "object") {
    const sorted: Record<string, unknown> = {};
    for (const k of Object.keys(val as Record<string, unknown>).sort()) {
      sorted[k] = sortKeysDeep((val as Record<string, unknown>)[k]);
    }
    return sorted;
  }
  return val;
}

function normalizeStructured(raw: string, format: DataFormat): { text: string; detected: string; error?: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { text: "", detected: "empty" };

  const tryJson = () => {
    const parsed = JSON.parse(trimmed);
    return { text: JSON.stringify(sortKeysDeep(parsed), null, 2), detected: "JSON" };
  };

  const tryXml = () => {
    const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@_" });
    const parsed = parser.parse(trimmed);
    return { text: JSON.stringify(sortKeysDeep(parsed), null, 2), detected: "XML" };
  };

  const tryYaml = () => {
    const parsed = loadYaml(trimmed);
    return { text: JSON.stringify(sortKeysDeep(parsed), null, 2), detected: "YAML" };
  };

  try {
    if (format === "json") return tryJson();
    if (format === "xml") return tryXml();
    if (format === "yaml") return tryYaml();

    // Auto-detect
    if (trimmed.startsWith("{") || trimmed.startsWith("[")) return tryJson();
    if (trimmed.startsWith("<")) return tryXml();
    return tryYaml();
  } catch (err) {
    return {
      text: raw,
      detected: "raw",
      error: err instanceof Error ? err.message : "Parse error",
    };
  }
}

const SAMPLE_LEFT = `{
  "service": "billing-api",
  "version": "1.4.0",
  "features": {
    "retries": 3,
    "timeoutMs": 5000
  }
}`;

const SAMPLE_RIGHT = `{
  "features": {
    "timeoutMs": 8000,
    "retries": 3,
    "circuitBreaker": true
  },
  "version": "1.5.0",
  "service": "billing-api"
}`;

export default function DataDiff() {
  const [format, setFormat] = useState<DataFormat>("auto");
  const [left, setLeft] = useState(SAMPLE_LEFT);
  const [right, setRight] = useState(SAMPLE_RIGHT);

  const comparison = useMemo(() => {
    const normA = normalizeStructured(left, format);
    const normB = normalizeStructured(right, format);
    const parts = diffLines(normA.text, normB.text);
    let added = 0;
    let removed = 0;
    for (const p of parts) {
      const count = p.value.split("\n").filter(Boolean).length;
      if (p.added) added += count;
      if (p.removed) removed += count;
    }
    return { normA, normB, parts, added, removed };
  }, [left, right, format]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border-soft">
        <div className="flex items-center gap-1.5">
          {(["auto", "json", "yaml", "xml"] as DataFormat[]).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFormat(f)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold uppercase tracking-wider border transition-colors cursor-pointer ${
                format === f
                  ? "bg-accent text-white border-accent"
                  : "bg-surface border-border-soft text-text-secondary hover:text-text-primary"
              }`}
            >
              {f}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setLeft(right);
              setRight(left);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border-soft bg-surface hover:bg-surface-hover text-xs font-medium cursor-pointer"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            Swap
          </button>
          <button
            type="button"
            onClick={() => {
              setLeft(SAMPLE_LEFT);
              setRight(SAMPLE_RIGHT);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border-soft bg-surface hover:bg-surface-hover text-xs font-medium cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-accent" />
            Sample
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
              Original ({comparison.normA.detected})
            </label>
            {comparison.normA.error && (
              <span className="text-[11px] text-error-text truncate max-w-[200px]">{comparison.normA.error}</span>
            )}
          </div>
          <textarea
            value={left}
            onChange={(e) => setLeft(e.target.value)}
            placeholder="Paste JSON, YAML, or XML..."
            className="w-full h-56 p-3.5 rounded-2xl border border-border-soft bg-surface font-mono text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-accent/30 resize-y"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
              Modified ({comparison.normB.detected})
            </label>
            {comparison.normB.error && (
              <span className="text-[11px] text-error-text truncate max-w-[200px]">{comparison.normB.error}</span>
            )}
          </div>
          <textarea
            value={right}
            onChange={(e) => setRight(e.target.value)}
            placeholder="Paste JSON, YAML, or XML..."
            className="w-full h-56 p-3.5 rounded-2xl border border-border-soft bg-surface font-mono text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-accent/30 resize-y"
          />
        </div>
      </div>

      <div className="rounded-2xl border border-border-soft bg-surface overflow-hidden">
        <div className="px-4 py-2.5 border-b border-border-soft bg-surface-hover/50 flex items-center justify-between text-xs">
          <span className="font-semibold text-text-primary">Semantic Diff (Keys Normalized)</span>
          <div className="flex items-center gap-3 font-mono">
            <span className="text-success-text">+{comparison.added} added</span>
            <span className="text-error-text">-{comparison.removed} removed</span>
          </div>
        </div>
        <pre className="p-4 text-xs font-mono overflow-x-auto max-h-96 leading-relaxed">
          {comparison.parts.map((part, idx) => (
            <span
              key={idx}
              className={
                part.added
                  ? "block bg-success-soft text-success-text px-2 rounded"
                  : part.removed
                    ? "block bg-error-soft text-error-text px-2 rounded"
                    : "block text-text-secondary px-2"
              }
            >
              {part.value
                .split("\n")
                .filter((line, i, arr) => !(i === arr.length - 1 && line === ""))
                .map((line) => `${part.added ? "+ " : part.removed ? "- " : "  "}${line}`)
                .join("\n")}
            </span>
          ))}
        </pre>
      </div>
    </div>
  );
}
