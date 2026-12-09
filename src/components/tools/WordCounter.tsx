"use client";

import { useState, useEffect } from "react";
import { ToolLayout } from "@/components/ToolLayout";
import { useChainInput } from "@/components/ToolPageLayout";

export default function WordCounter() {
  const [text, setText] = useState("");
  const chainInput = useChainInput();

  useEffect(() => {
    if (chainInput && "data" in chainInput && typeof chainInput.data === "string") {
      setText(chainInput.data);
    }
  }, [chainInput]);

  useEffect(() => {
    const onPasteText = (e: Event) => {
      const incoming = (e as CustomEvent<{ text: string }>).detail?.text;
      if (incoming) setText(incoming);
    };
    window.addEventListener("tool-paste-text", onPasteText);
    return () => window.removeEventListener("tool-paste-text", onPasteText);
  }, []);

  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const charsWithSpaces = text.length;
  const charsWithoutSpaces = text.replace(/\s/g, "").length;
  const sentences = text.trim()
    ? text.split(/[.!?]+/).filter((s) => s.trim().length > 0).length
    : 0;
  const paragraphs = text.trim()
    ? text.split(/\n\s*\n/).filter((p) => p.trim().length > 0).length
    : text.length > 0 ? 1 : 0;

  return (
    <ToolLayout>
      <textarea
        className="w-full h-48 p-4 border border-border rounded-lg bg-surface resize-y focus:outline-none focus:ring-2 focus:ring-accent"
        placeholder="Paste or type your text here..."
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-4">
        <div className="bg-surface-hover checkerboard rounded-lg p-4 text-center">
          <div className="text-2xl font-bold">{words}</div>
          <div className="text-xs text-text-secondary">Words</div>
        </div>
        <div className="bg-surface-hover checkerboard rounded-lg p-4 text-center">
          <div className="text-2xl font-bold">{charsWithSpaces}</div>
          <div className="text-xs text-text-secondary">Chars (with spaces)</div>
        </div>
        <div className="bg-surface-hover checkerboard rounded-lg p-4 text-center">
          <div className="text-2xl font-bold">{charsWithoutSpaces}</div>
          <div className="text-xs text-text-secondary">Chars (no spaces)</div>
        </div>
        <div className="bg-surface-hover checkerboard rounded-lg p-4 text-center">
          <div className="text-2xl font-bold">{sentences}</div>
          <div className="text-xs text-text-secondary">Sentences</div>
        </div>
        <div className="bg-surface-hover checkerboard rounded-lg p-4 text-center col-span-2 sm:col-span-4">
          <div className="text-2xl font-bold">{paragraphs}</div>
          <div className="text-xs text-text-secondary">Paragraphs</div>
        </div>
      </div>
    </ToolLayout>
  );
}
