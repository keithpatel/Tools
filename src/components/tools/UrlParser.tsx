"use client";

import { useState, useMemo } from "react";
import { ToolLayout } from "@/components/ToolLayout";
import { SharePresetButton } from "@/components/SharePresetButton";
import { useShareablePreset } from "@/lib/useShareablePreset";
import { Plus, Trash2, Copy, Check } from "lucide-react";

interface ParamRow {
  key: string;
  value: string;
}

export default function UrlParser() {
  const [rawUrl, setRawUrl] = useState("https://example.com:8080/search?q=privacy+tools&page=2&sort=popular#results");
  const [copied, setCopied] = useState(false);

  useShareablePreset<{ rawUrl: string }>((p) => {
    if (typeof p.rawUrl === "string") setRawUrl(p.rawUrl);
  });

  const parsed = useMemo(() => {
    try {
      const u = new URL(rawUrl.trim());
      const params: ParamRow[] = [];
      u.searchParams.forEach((value, key) => params.push({ key, value }));
      return { ok: true as const, url: u, params };
    } catch {
      return { ok: false as const };
    }
  }, [rawUrl]);

  const updateParams = (next: ParamRow[]) => {
    if (!parsed.ok) return;
    const u = new URL(parsed.url.toString());
    u.search = "";
    next.forEach((p) => {
      if (p.key) u.searchParams.append(p.key, p.value);
    });
    setRawUrl(u.toString());
  };

  const copyUrl = async () => {
    await navigator.clipboard.writeText(rawUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <ToolLayout>
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <input
            value={rawUrl}
            onChange={(e) => setRawUrl(e.target.value)}
            placeholder="https://example.com/path?foo=bar"
            spellCheck={false}
            className="flex-1 min-w-[240px] px-3 py-2.5 rounded-xl border border-border bg-surface text-xs font-mono"
          />
          <button type="button" onClick={copyUrl} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border-soft bg-surface hover:bg-surface-hover text-xs cursor-pointer">
            {copied ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? "Copied" : "Copy"}
          </button>
          <SharePresetButton getPreset={() => ({ rawUrl })} />
        </div>

        {!parsed.ok ? (
          <p className="text-xs text-error-text">Enter a valid absolute URL including protocol (e.g., https://...).</p>
        ) : (
          <>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
              {[
                { label: "Protocol", val: parsed.url.protocol },
                { label: "Hostname", val: parsed.url.hostname },
                { label: "Port", val: parsed.url.port || "(default)" },
                { label: "Pathname", val: parsed.url.pathname },
                { label: "Origin", val: parsed.url.origin },
                { label: "Hash", val: parsed.url.hash || "(none)" },
              ].map((row) => (
                <div key={row.label} className="rounded-xl border border-border-soft bg-surface p-3">
                  <span className="text-[10px] uppercase tracking-wider text-text-secondary block">{row.label}</span>
                  <span className="font-mono font-medium text-text-primary break-all">{row.val}</span>
                </div>
              ))}
            </div>

            <div className="rounded-[18px] border border-border-soft bg-surface p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-heading font-semibold">Query Parameters ({parsed.params.length})</h3>
                <button
                  type="button"
                  onClick={() => updateParams([...parsed.params, { key: "new_param", value: "" }])}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-border-soft hover:bg-surface-hover text-xs cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add
                </button>
              </div>
              {parsed.params.map((p, idx) => (
                <div key={idx} className="grid grid-cols-[1fr_1fr_34px] gap-2">
                  <input
                    value={p.key}
                    onChange={(e) => {
                      const next = [...parsed.params];
                      next[idx] = { ...p, key: e.target.value };
                      updateParams(next);
                    }}
                    placeholder="Key"
                    className="px-2.5 py-1.5 rounded-lg border border-border bg-surface text-xs font-mono"
                  />
                  <input
                    value={p.value}
                    onChange={(e) => {
                      const next = [...parsed.params];
                      next[idx] = { ...p, value: e.target.value };
                      updateParams(next);
                    }}
                    placeholder="Value"
                    className="px-2.5 py-1.5 rounded-lg border border-border bg-surface text-xs font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => updateParams(parsed.params.filter((_, j) => j !== idx))}
                    className="p-1.5 rounded-lg hover:bg-error-soft text-error-text flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </ToolLayout>
  );
}
