"use client";

import { useState, useMemo } from "react";
import { ToolLayout } from "@/components/ToolLayout";
import { SharePresetButton } from "@/components/SharePresetButton";
import { useShareablePreset } from "@/lib/useShareablePreset";
import { Copy, Check } from "lucide-react";

const SAMPLE_JSON = `{
  "store": {
    "book": [
      { "category": "reference", "author": "Nigel Rees", "title": "Sayings of the Century", "price": 8.95 },
      { "category": "fiction", "author": "Evelyn Waugh", "title": "Sword of Honour", "price": 12.99 },
      { "category": "fiction", "author": "J. R. R. Tolkien", "title": "The Lord of the Rings", "price": 22.99 }
    ],
    "bicycle": { "color": "red", "price": 19.95 }
  }
}`;

const QUICK_PATHS = [
  "$.store.book[*].title",
  "$.store.book[0]",
  "$.store.book[?(@.price < 15)].title",
  "$..price",
  "$.store.bicycle.color",
];

function evalJsonPath(data: unknown, rawPath: string): unknown[] {
  const path = rawPath.trim();
  if (!path || path === "$") return [data];
  if (!path.startsWith("$")) throw new Error("Expression must start with $");

  // Tokenize path segments
  const tokens: string[] = [];
  let i = 1;
  while (i < path.length) {
    if (path[i] === "." && path[i + 1] === ".") {
      tokens.push("..");
      i += 2;
      continue;
    }
    if (path[i] === ".") {
      i++;
      const start = i;
      while (i < path.length && !".[" .includes(path[i])) i++;
      if (i > start) tokens.push(path.slice(start, i));
      continue;
    }
    if (path[i] === "[") {
      const end = path.indexOf("]", i);
      if (end === -1) throw new Error("Unclosed bracket '['");
      tokens.push("[" + path.slice(i + 1, end).trim() + "]");
      i = end + 1;
      continue;
    }
    throw new Error(`Unexpected character '${path[i]}' at position ${i}`);
  }

  let current: unknown[] = [data];
  let recursive = false;

  const collectDescendants = (node: unknown, out: unknown[]) => {
    out.push(node);
    if (Array.isArray(node)) node.forEach((item) => collectDescendants(item, out));
    else if (node && typeof node === "object") Object.values(node).forEach((v) => collectDescendants(v, out));
  };

  for (const tok of tokens) {
    if (tok === "..") {
      recursive = true;
      continue;
    }

    const candidates: unknown[] = [];
    if (recursive) {
      current.forEach((node) => collectDescendants(node, candidates));
      recursive = false;
    } else {
      candidates.push(...current);
    }

    const next: unknown[] = [];
    if (tok.startsWith("[") && tok.endsWith("]")) {
      const inner = tok.slice(1, -1).trim();
      if (inner === "*") {
        for (const c of candidates) {
          if (Array.isArray(c)) next.push(...c);
          else if (c && typeof c === "object") next.push(...Object.values(c));
        }
      } else if (inner.startsWith("?(") && inner.endsWith(")")) {
        const expr = inner.slice(2, -1).trim();
        const m = expr.match(/^@\.([a-zA-Z0-9_]+)\s*(==|!=|<|<=|>|>=)\s*(.+)$/);
        if (!m) throw new Error("Supported filter syntax: ?(@.key <op> value)");
        const [, key, op, rawVal] = m;
        const valStr = rawVal.trim().replace(/^['"]|['"]$/g, "");
        const numVal = Number(valStr);
        const isNum = valStr !== "" && !isNaN(numVal);

        for (const c of candidates) {
          const list = Array.isArray(c) ? c : [c];
          for (const item of list) {
            if (!item || typeof item !== "object") continue;
            const actual = (item as Record<string, unknown>)[key];
            if (actual === undefined) continue;
            const cmp = isNum && typeof actual === "number" ? actual : String(actual);
            const rhs = isNum && typeof actual === "number" ? numVal : valStr;
            const pass =
              op === "==" ? cmp === rhs :
              op === "!=" ? cmp !== rhs :
              op === "<" ? (cmp as number) < (rhs as number) :
              op === "<=" ? (cmp as number) <= (rhs as number) :
              op === ">" ? (cmp as number) > (rhs as number) :
              (cmp as number) >= (rhs as number);
            if (pass) next.push(item);
          }
        }
      } else if (/^['"].*['"]$/.test(inner)) {
        const key = inner.slice(1, -1);
        for (const c of candidates) {
          if (c && typeof c === "object" && key in (c as Record<string, unknown>)) {
            next.push((c as Record<string, unknown>)[key]);
          }
        }
      } else if (/^-?\d+$/.test(inner)) {
        const idx = Number(inner);
        for (const c of candidates) {
          if (Array.isArray(c)) {
            const real = idx < 0 ? c.length + idx : idx;
            if (real >= 0 && real < c.length) next.push(c[real]);
          }
        }
      } else {
        throw new Error(`Unsupported bracket token: ${tok}`);
      }
    } else if (tok === "*") {
      for (const c of candidates) {
        if (Array.isArray(c)) next.push(...c);
        else if (c && typeof c === "object") next.push(...Object.values(c));
      }
    } else {
      for (const c of candidates) {
        if (c && typeof c === "object" && !Array.isArray(c) && tok in (c as Record<string, unknown>)) {
          next.push((c as Record<string, unknown>)[tok]);
        }
      }
    }
    current = next;
  }

  return current;
}

export default function JsonPathExplorer() {
  const [jsonText, setJsonText] = useState(SAMPLE_JSON);
  const [expr, setExpr] = useState("$.store.book[*].title");
  const [copied, setCopied] = useState(false);

  useShareablePreset<{ expr: string }>((p) => {
    if (typeof p.expr === "string") setExpr(p.expr);
  });

  const result = useMemo(() => {
    try {
      const parsed = JSON.parse(jsonText);
      const matches = evalJsonPath(parsed, expr);
      return { ok: true as const, matches, output: JSON.stringify(matches, null, 2) };
    } catch (e) {
      return { ok: false as const, error: e instanceof Error ? e.message : "Invalid JSON or query" };
    }
  }, [jsonText, expr]);

  const copyOutput = async () => {
    if (!result.ok) return;
    await navigator.clipboard.writeText(result.output);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <ToolLayout>
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <input
            value={expr}
            onChange={(e) => setExpr(e.target.value)}
            placeholder="$.store.book[*].title"
            spellCheck={false}
            className="flex-1 min-w-[220px] px-3 py-2 rounded-xl border border-border bg-surface text-sm font-mono focus:outline-none focus:ring-2 focus:ring-accent"
          />
          <SharePresetButton getPreset={() => ({ expr })} />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {QUICK_PATHS.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => setExpr(q)}
              className="px-2.5 py-1 rounded-full border border-border-soft bg-surface hover:border-accent/40 text-[11px] font-mono cursor-pointer"
            >
              {q}
            </button>
          ))}
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-semibold text-text-secondary block mb-1.5">JSON Input</label>
            <textarea
              value={jsonText}
              onChange={(e) => setJsonText(e.target.value)}
              spellCheck={false}
              className="w-full h-80 p-3 rounded-xl border border-border bg-surface text-xs font-mono"
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-text-secondary">
                Result {result.ok ? `(${result.matches.length} match${result.matches.length === 1 ? "" : "es"})` : ""}
              </label>
              {result.ok && (
                <button type="button" onClick={copyOutput} className="inline-flex items-center gap-1 text-xs text-accent cursor-pointer">
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? "Copied" : "Copy"}
                </button>
              )}
            </div>
            {result.ok ? (
              <textarea
                readOnly
                value={result.output}
                className="w-full h-80 p-3 rounded-xl border border-border bg-surface-hover/40 text-xs font-mono"
              />
            ) : (
              <div className="h-80 p-4 rounded-xl border border-error-border bg-error-soft text-xs text-error-text">
                {result.error}
              </div>
            )}
          </div>
        </div>
      </div>
    </ToolLayout>
  );
}
