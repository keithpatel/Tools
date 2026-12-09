"use client";

import { useState, useEffect, useMemo } from "react";
import { marked } from "marked";
import TurndownService from "turndown";
import { loadPdfLib } from "@/lib/pdf";
import { useChainInput } from "@/components/ToolPageLayout";
import { Copy, Check, Download, FileText, Sparkles } from "lucide-react";

const SAMPLE_MD = `# Project Release Notes

Welcome to the **Markdown Live Editor**. Edit on the left and see formatted HTML on the right in real time.

## Key Highlights
- 100% client-side rendering with \`marked\`
- Instant HTML import via \`turndown\`
- One-click **PDF**, **HTML**, and **Markdown** export

> Tip: Paste HTML directly to convert it to clean Markdown, or export your document straight to PDF.

\`\`\`ts
export function greet(name: string) {
  return \`Hello, \${name}!\`;
}
\`\`\`
`;

export default function MarkdownEditor() {
  const [markdown, setMarkdown] = useState(SAMPLE_MD);
  const [copiedHtml, setCopiedHtml] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const chainInput = useChainInput();

  useEffect(() => {
    if (chainInput && "data" in chainInput && typeof chainInput.data === "string") {
      setMarkdown(chainInput.data);
    }
  }, [chainInput]);

  useEffect(() => {
    const onPasteText = (e: Event) => {
      const text = (e as CustomEvent<{ text: string }>).detail?.text;
      if (!text) return;
      if (/<(html|body|div|p|h1|h2|ul|li)\b/i.test(text)) {
        const td = new TurndownService({ headingStyle: "atx" });
        setMarkdown(td.turndown(text));
      } else {
        setMarkdown(text);
      }
    };
    window.addEventListener("tool-paste-text", onPasteText);
    return () => window.removeEventListener("tool-paste-text", onPasteText);
  }, []);

  const html = useMemo(() => {
    try {
      return marked.parse(markdown, { async: false }) as string;
    } catch {
      return "";
    }
  }, [markdown]);

  const wordCount = useMemo(() => {
    const t = markdown.trim();
    return t ? t.split(/\s+/).length : 0;
  }, [markdown]);

  const downloadBlob = (content: BlobPart, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const exportPdf = async () => {
    setExportingPdf(true);
    try {
      const { PDFDocument, StandardFonts, rgb } = await loadPdfLib();
      const doc = await PDFDocument.create();
      const regular = await doc.embedFont(StandardFonts.Helvetica);
      const bold = await doc.embedFont(StandardFonts.HelveticaBold);

      const pageW = 595.28;
      const pageH = 841.89;
      const margin = 50;
      const maxWidth = pageW - margin * 2;

      let page = doc.addPage([pageW, pageH]);
      let y = pageH - margin;

      const lines = markdown.split(/\r?\n/);
      for (const rawLine of lines) {
        const isH1 = rawLine.startsWith("# ");
        const isH2 = rawLine.startsWith("## ");
        const isH3 = rawLine.startsWith("### ");
        const fontSize = isH1 ? 18 : isH2 ? 14 : isH3 ? 12 : 10.5;
        const lineHeight = fontSize * 1.45;
        const font = isH1 || isH2 || isH3 ? bold : regular;
        const clean = rawLine.replace(/^#{1,3}\s+/, "").replace(/[`*_]/g, "");

        if (!clean.trim()) {
          y -= lineHeight * 0.6;
          continue;
        }

        // Word-wrap line
        const words = clean.split(" ");
        let current = "";
        const wrapped: string[] = [];
        for (const w of words) {
          const test = current ? `${current} ${w}` : w;
          if (font.widthOfTextAtSize(test, fontSize) > maxWidth && current) {
            wrapped.push(current);
            current = w;
          } else {
            current = test;
          }
        }
        if (current) wrapped.push(current);

        for (const seg of wrapped) {
          if (y < margin + lineHeight) {
            page = doc.addPage([pageW, pageH]);
            y = pageH - margin;
          }
          page.drawText(seg, {
            x: margin,
            y,
            size: fontSize,
            font,
            color: rgb(0.1, 0.1, 0.14),
          });
          y -= lineHeight;
        }
      }

      const bytes = await doc.save();
      downloadBlob(bytes as BlobPart, "document.pdf", "application/pdf");
    } finally {
      setExportingPdf(false);
    }
  };

  const copyHtml = async () => {
    await navigator.clipboard.writeText(html);
    setCopiedHtml(true);
    window.setTimeout(() => setCopiedHtml(false), 2000);
  };

  const convertHtmlPrompt = () => {
    const sampleHtml = "<h2>Converted from HTML</h2><p>Paste any <strong>HTML</strong> snippet to turn it into Markdown.</p>";
    const td = new TurndownService({ headingStyle: "atx" });
    setMarkdown((prev) => `${prev}\n\n${td.turndown(sampleHtml)}`);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border-soft">
        <div className="flex items-center gap-2 text-xs text-text-secondary">
          <span className="font-semibold text-text-primary">{wordCount} words</span>
          <span>·</span>
          <span>{markdown.length} chars</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setMarkdown(SAMPLE_MD)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border-soft bg-surface hover:bg-surface-hover text-xs font-medium cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-accent" />
            Sample
          </button>
          <button
            type="button"
            onClick={convertHtmlPrompt}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border-soft bg-surface hover:bg-surface-hover text-xs font-medium cursor-pointer"
          >
            + HTML Snippet
          </button>
          <button
            type="button"
            onClick={copyHtml}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border-soft bg-surface hover:bg-surface-hover text-xs font-medium cursor-pointer"
          >
            {copiedHtml ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedHtml ? "Copied HTML" : "Copy HTML"}
          </button>
          <button
            type="button"
            onClick={() => downloadBlob(markdown, "document.md", "text/markdown")}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border-soft bg-surface hover:bg-surface-hover text-xs font-medium cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            .MD
          </button>
          <button
            type="button"
            onClick={() =>
              downloadBlob(
                `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Document</title></head><body>${html}</body></html>`,
                "document.html",
                "text/html"
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border-soft bg-surface hover:bg-surface-hover text-xs font-medium cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            .HTML
          </button>
          <button
            type="button"
            onClick={exportPdf}
            disabled={exportingPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-accent text-white hover:bg-accent-dark text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            <FileText className="w-3.5 h-3.5" />
            {exportingPdf ? "Exporting..." : "Export PDF"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="flex flex-col">
          <label className="text-xs font-semibold uppercase tracking-wider text-text-secondary mb-1.5">
            Markdown Input
          </label>
          <textarea
            value={markdown}
            onChange={(e) => setMarkdown(e.target.value)}
            placeholder="Write or paste Markdown here..."
            className="w-full h-[460px] p-4 rounded-2xl border border-border-soft bg-surface font-mono text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-accent/30 resize-y"
          />
        </div>

        <div className="flex flex-col">
          <span className="text-xs font-semibold uppercase tracking-wider text-text-secondary mb-1.5">
            Live Preview
          </span>
          <div
            className="h-[460px] overflow-y-auto p-5 rounded-2xl border border-border-soft bg-surface prose prose-sm dark:prose-invert max-w-none [&_h1]:text-xl [&_h1]:font-bold [&_h1]:mb-3 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:mt-4 [&_h2]:mb-2 [&_p]:mb-2.5 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:mb-3 [&_blockquote]:border-l-4 [&_blockquote]:border-accent/40 [&_blockquote]:pl-3 [&_blockquote]:italic [&_pre]:bg-surface-hover [&_pre]:p-3 [&_pre]:rounded-xl [&_pre]:overflow-x-auto [&_code]:font-mono [&_code]:text-xs"
            dangerouslySetInnerHTML={{ __html: html }}
          />
        </div>
      </div>
    </div>
  );
}
