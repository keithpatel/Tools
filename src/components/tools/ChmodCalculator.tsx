"use client";

import { useState } from "react";
import { ToolLayout } from "@/components/ToolLayout";
import { Copy, Check } from "lucide-react";

const PRESETS = [
  { label: "755 (Executable)", mode: 0o755 },
  { label: "644 (Standard file)", mode: 0o644 },
  { label: "600 (Private key)", mode: 0o600 },
  { label: "777 (All access)", mode: 0o777 },
  { label: "700 (Private dir)", mode: 0o700 },
];

export default function ChmodCalculator() {
  const [mode, setMode] = useState(0o755);
  const [copied, setCopied] = useState(false);

  const toggleBit = (bit: number) => setMode((m) => m ^ bit);
  const has = (bit: number) => (mode & bit) !== 0;

  const octal = mode.toString(8).padStart(3, "0");
  const symPart = (shift: number) =>
    `${has(4 << shift) ? "r" : "-"}${has(2 << shift) ? "w" : "-"}${has(1 << shift) ? "x" : "-"}`;
  const symbolic = `${symPart(6)}${symPart(3)}${symPart(0)}`;
  const cmd = `chmod ${octal} filename`;

  const copyCmd = async () => {
    await navigator.clipboard.writeText(cmd);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <ToolLayout>
      <div className="space-y-5 max-w-2xl">
        <div className="grid grid-cols-3 gap-3">
          {[
            { name: "Owner", shift: 6 },
            { name: "Group", shift: 3 },
            { name: "Others", shift: 0 },
          ].map(({ name, shift }) => (
            <div key={name} className="rounded-[18px] border border-border-soft bg-surface p-4 space-y-2.5">
              <h3 className="text-xs font-heading font-semibold text-text-primary">{name}</h3>
              {[
                { label: "Read (4)", val: 4 << shift },
                { label: "Write (2)", val: 2 << shift },
                { label: "Execute (1)", val: 1 << shift },
              ].map((perm) => (
                <label key={perm.label} className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={has(perm.val)}
                    onChange={() => toggleBit(perm.val)}
                    className="accent-accent w-4 h-4"
                  />
                  <span>{perm.label}</span>
                </label>
              ))}
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => setMode(p.mode)}
              className={`px-3 py-1.5 rounded-full text-xs border cursor-pointer ${
                mode === p.mode ? "bg-accent text-white border-accent" : "border-border-soft bg-surface hover:border-accent/40"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <div className="rounded-[18px] border border-border-soft bg-surface p-4">
            <span className="text-[11px] uppercase tracking-wider text-text-secondary">Octal</span>
            <p className="text-3xl font-mono font-bold text-accent mt-1">{octal}</p>
          </div>
          <div className="rounded-[18px] border border-border-soft bg-surface p-4">
            <span className="text-[11px] uppercase tracking-wider text-text-secondary">Symbolic</span>
            <p className="text-3xl font-mono font-bold mt-1">{symbolic}</p>
          </div>
        </div>

        <div className="rounded-xl border border-border-soft bg-surface-hover/50 p-3 flex items-center justify-between gap-2">
          <code className="font-mono text-sm">{cmd}</code>
          <button type="button" onClick={copyCmd} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-border-soft bg-surface text-xs cursor-pointer">
            {copied ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      </div>
    </ToolLayout>
  );
}
