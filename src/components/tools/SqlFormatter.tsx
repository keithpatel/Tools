"use client";

import { useState } from "react";
import { ToolLayout } from "@/components/ToolLayout";
import { Copy, Check, Download } from "lucide-react";

const KEYWORDS = [
  "SELECT", "FROM", "WHERE", "AND", "OR", "NOT", "IN", "IS", "NULL", "AS",
  "INNER JOIN", "LEFT JOIN", "RIGHT JOIN", "FULL OUTER JOIN", "CROSS JOIN", "JOIN", "ON",
  "GROUP BY", "ORDER BY", "HAVING", "LIMIT", "OFFSET", "UNION ALL", "UNION",
  "INSERT INTO", "VALUES", "UPDATE", "SET", "DELETE FROM",
  "CREATE TABLE", "ALTER TABLE", "DROP TABLE", "PRIMARY KEY", "FOREIGN KEY",
  "DISTINCT", "CASE", "WHEN", "THEN", "ELSE", "END", "ASC", "DESC", "WITH",
];

function formatSql(input: string, indentSize: number, upper: boolean): string {
  const indent = " ".repeat(indentSize);
  let sql = input.replace(/\s+/g, " ").trim();

  // Normalize keyword casing safely (skip single-quoted strings)
  const parts = sql.split(/('(?:''|[^'])*')/g);
  sql = parts
    .map((part, idx) => {
      if (idx % 2 === 1) return part; // inside string literal
      let out = part;
      for (const kw of KEYWORDS) {
        const re = new RegExp(`\\b${kw.replace(/ /g, "\\s+")}\\b`, "gi");
        out = out.replace(re, upper ? kw.toUpperCase() : kw.toLowerCase());
      }
      return out;
    })
    .join("");

  const newlineBefore = [
    "SELECT", "FROM", "WHERE", "INNER JOIN", "LEFT JOIN", "RIGHT JOIN",
    "FULL OUTER JOIN", "CROSS JOIN", "JOIN", "GROUP BY", "ORDER BY",
    "HAVING", "LIMIT", "OFFSET", "UNION ALL", "UNION", "VALUES", "SET",
  ];
  for (const kw of newlineBefore) {
    const re = new RegExp(`\\s+\\b(${kw})\\b`, "gi");
    sql = sql.replace(re, "\n$1");
  }

  sql = sql.replace(/\b(AND|OR)\b/gi, `\n${indent}$1`);
  sql = sql.replace(/,\s*/g, `,\n${indent}`);
  return sql.replace(/\n{2,}/g, "\n").trim();
}

function minifySql(input: string): string {
  const parts = input.split(/('(?:''|[^'])*')/g);
  return parts
    .map((p, i) => (i % 2 === 1 ? p : p.replace(/--.*$/gm, "").replace(/\s+/g, " ")))
    .join("")
    .trim();
}

const SAMPLE =
  "select u.id, u.name, count(o.id) as orders_count from users u left join orders o on u.id = o.user_id where u.active = true and o.total >= 50 group by u.id, u.name order by orders_count desc limit 20;";

export default function SqlFormatter() {
  const [input, setInput] = useState(SAMPLE);
  const [output, setOutput] = useState(() => formatSql(SAMPLE, 2, true));
  const [indentSize, setIndentSize] = useState(2);
  const [upper, setUpper] = useState(true);
  const [copied, setCopied] = useState(false);

  const runFormat = () => setOutput(formatSql(input, indentSize, upper));
  const runMinify = () => setOutput(minifySql(input));

  const copyOut = async () => {
    await navigator.clipboard.writeText(output);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const downloadSql = () => {
    const blob = new Blob([output], { type: "text/sql" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "formatted.sql";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <ToolLayout>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button type="button" onClick={runFormat} className="px-4 py-2 rounded-xl bg-accent text-white font-semibold hover:bg-brand-700 cursor-pointer">
            Format SQL
          </button>
          <button type="button" onClick={runMinify} className="px-4 py-2 rounded-xl border border-border-soft bg-surface hover:bg-surface-hover font-medium cursor-pointer">
            Minify
          </button>
          <select value={indentSize} onChange={(e) => setIndentSize(Number(e.target.value))} className="px-2.5 py-2 rounded-xl border border-border bg-surface">
            <option value={2}>2 spaces</option>
            <option value={4}>4 spaces</option>
          </select>
          <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-border-soft bg-surface cursor-pointer">
            <input type="checkbox" checked={upper} onChange={(e) => setUpper(e.target.checked)} className="accent-accent" />
            UPPERCASE keywords
          </label>
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-semibold text-text-secondary block mb-1.5">Input SQL</label>
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              spellCheck={false}
              className="w-full h-72 p-3 rounded-xl border border-border bg-surface text-xs font-mono"
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-text-secondary">Output SQL</label>
              <div className="flex items-center gap-2">
                <button type="button" onClick={copyOut} className="inline-flex items-center gap-1 text-xs text-accent cursor-pointer">
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? "Copied" : "Copy"}
                </button>
                <button type="button" onClick={downloadSql} className="inline-flex items-center gap-1 text-xs text-text-secondary hover:text-accent cursor-pointer">
                  <Download className="w-3.5 h-3.5" /> .sql
                </button>
              </div>
            </div>
            <textarea
              readOnly
              value={output}
              className="w-full h-72 p-3 rounded-xl border border-border bg-surface-hover/40 text-xs font-mono"
            />
          </div>
        </div>
      </div>
    </ToolLayout>
  );
}
