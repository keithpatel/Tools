"use client";

import { useState, useCallback } from "react";
import { ToolLayout } from "@/components/ToolLayout";
import { DropZone } from "@/components/DropZone";
import CryptoJS from "crypto-js";
import { Copy, Check, ShieldCheck, ShieldAlert, Loader2 } from "lucide-react";

interface Hashes {
  md5: string;
  sha1: string;
  sha256: string;
  sha512: string;
}

function bufToHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export default function FileChecksum() {
  const [file, setFile] = useState<File | null>(null);
  const [hashes, setHashes] = useState<Hashes | null>(null);
  const [expected, setExpected] = useState("");
  const [computing, setComputing] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  const onFiles = useCallback(async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    setHashes(null);
    setComputing(true);
    try {
      const buf = await f.arrayBuffer();
      const [sha1Buf, sha256Buf, sha512Buf] = await Promise.all([
        crypto.subtle.digest("SHA-1", buf),
        crypto.subtle.digest("SHA-256", buf),
        crypto.subtle.digest("SHA-512", buf),
      ]);
      const wordArray = CryptoJS.lib.WordArray.create(buf as unknown as number[]);
      const md5 = CryptoJS.MD5(wordArray).toString(CryptoJS.enc.Hex);
      setHashes({
        md5,
        sha1: bufToHex(sha1Buf),
        sha256: bufToHex(sha256Buf),
        sha512: bufToHex(sha512Buf),
      });
    } finally {
      setComputing(false);
    }
  }, []);

  const normExpected = expected.trim().toLowerCase();
  const matchedAlgo =
    hashes && normExpected
      ? (Object.entries(hashes).find(([, v]) => v.toLowerCase() === normExpected)?.[0]?.toUpperCase() ?? null)
      : null;

  const copy = async (k: string, val: string) => {
    await navigator.clipboard.writeText(val);
    setCopied(k);
    setTimeout(() => setCopied(null), 1500);
  };

  return (
    <ToolLayout>
      <div className="space-y-4">
        <DropZone onFiles={onFiles} label="Drop any file to compute SHA-256, SHA-512, SHA-1 & MD5 checksums locally" />

        {file && (
          <p className="text-xs text-text-secondary">
            <span className="font-semibold text-text-primary">{file.name}</span> · {(file.size / 1024).toFixed(1)} KB
          </p>
        )}

        {computing && (
          <div className="flex items-center gap-2 text-xs text-text-secondary">
            <Loader2 className="w-4 h-4 animate-spin text-accent" /> Computing cryptographic checksums...
          </div>
        )}

        {hashes && (
          <>
            <div className="space-y-2">
              <label className="text-xs font-semibold text-text-secondary block">
                Verify Against Expected Hash (optional)
              </label>
              <input
                value={expected}
                onChange={(e) => setExpected(e.target.value)}
                placeholder="Paste expected MD5, SHA-1, SHA-256, or SHA-512 hash..."
                spellCheck={false}
                className="w-full px-3 py-2 rounded-xl border border-border bg-surface text-xs font-mono"
              />
              {normExpected && (
                <div
                  className={`flex items-center gap-2 p-3 rounded-xl text-xs font-semibold border ${
                    matchedAlgo
                      ? "bg-success-soft text-success-text border-success-border"
                      : "bg-error-soft text-error-text border-error-border"
                  }`}
                >
                  {matchedAlgo ? (
                    <>
                      <ShieldCheck className="w-4 h-4 shrink-0" />
                      Match verified! Matches {matchedAlgo} checksum.
                    </>
                  ) : (
                    <>
                      <ShieldAlert className="w-4 h-4 shrink-0" />
                      Mismatch — expected hash does not match any computed checksum.
                    </>
                  )}
                </div>
              )}
            </div>

            <div className="rounded-[18px] border border-border-soft bg-surface divide-y divide-border-soft overflow-hidden">
              {(["sha256", "sha512", "sha1", "md5"] as (keyof Hashes)[]).map((algo) => (
                <div key={algo} className="p-3.5 flex items-start justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-text-secondary">
                      {algo.toUpperCase()}
                    </span>
                    <p className="font-mono text-[11px] break-all mt-0.5 text-text-primary">{hashes[algo]}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => copy(algo, hashes[algo])}
                    className="p-1.5 rounded-lg hover:bg-surface-hover cursor-pointer shrink-0"
                    title="Copy hash"
                  >
                    {copied === algo ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5 text-text-secondary" />}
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
