"use client";

import { createContext, useContext, useState, useCallback, type ReactNode } from "react";

interface DropQueueValue {
  files: File[];
  text: string | null;
  push: (f: File[]) => void;
  pushText: (t: string) => void;
  consume: () => File[];
  consumeText: () => string | null;
  clear: () => void;
}

const Ctx = createContext<DropQueueValue | null>(null);

const lastPushed: File[] = [];
let lastPushedText: string | null = null;

export function DropQueueProvider({ children }: { children: ReactNode }) {
  const [files, setFiles] = useState<File[]>([]);
  const [text, setText] = useState<string | null>(null);

  const push = useCallback((f: File[]) => {
    if (!f.length) return;
    lastPushed.push(...f);
    try {
      const w = window as unknown as { __dropQueue?: File[] };
      w.__dropQueue = [...(w.__dropQueue ?? []), ...f];
    } catch {}
    setFiles((prev) => [...prev, ...f]);
  }, []);

  const pushText = useCallback((t: string) => {
    if (!t) return;
    lastPushedText = t;
    try {
      const w = window as unknown as { __textQueue?: string | null };
      w.__textQueue = t;
    } catch {}
    setText(t);
  }, []);

  const consume = useCallback(() => {
    let out: File[] = [];
    setFiles((prev) => {
      out = prev;
      return [];
    });
    try {
      const w = window as unknown as { __dropQueue?: File[] };
      if (w.__dropQueue?.length && !out.length) {
        out = [...w.__dropQueue];
      }
      w.__dropQueue = [];
    } catch {}
    return out.length ? out : lastPushed.splice(0);
  }, []);

  const consumeText = useCallback(() => {
    const out = lastPushedText;
    lastPushedText = null;
    try {
      const w = window as unknown as { __textQueue?: string | null };
      const fallback = w.__textQueue ?? null;
      w.__textQueue = null;
      setText(null);
      return out ?? fallback;
    } catch {
      setText(null);
      return out;
    }
  }, []);

  const clear = useCallback(() => {
    lastPushed.splice(0);
    lastPushedText = null;
    try {
      const w = window as unknown as { __dropQueue?: File[]; __textQueue?: string | null };
      w.__dropQueue = [];
      w.__textQueue = null;
    } catch {}
    setFiles([]);
    setText(null);
  }, []);

  return (
    <Ctx.Provider value={{ files, text, push, pushText, consume, consumeText, clear }}>
      {children}
    </Ctx.Provider>
  );
}

export function useDropQueue() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useDropQueue must be used within DropQueueProvider");
  return ctx;
}
