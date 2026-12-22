"use client";

import { useState, useEffect } from "react";
import { ToolLayout } from "@/components/ToolLayout";
import { Copy, Check, RefreshCw, KeyRound } from "lucide-react";

function bufToPem(buf: ArrayBuffer, label: string): string {
  const bytes = new Uint8Array(buf);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  const b64 = btoa(bin).match(/.{1,64}/g)?.join("\n") || "";
  return `-----BEGIN ${label}-----\n${b64}\n-----END ${label}-----`;
}

function bufToHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function base32ToBytes(b32: string): Uint8Array {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const clean = b32.toUpperCase().replace(/[^A-Z2-7]/g, "");
  let bits = "";
  for (const ch of clean) {
    const val = alphabet.indexOf(ch);
    if (val >= 0) bits += val.toString(2).padStart(5, "0");
  }
  const bytes = new Uint8Array(Math.floor(bits.length / 8));
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(bits.slice(i * 8, i * 8 + 8), 2);
  }
  return bytes;
}

async function generateTotp(secretBase32: string): Promise<string> {
  const keyBytes = base32ToBytes(secretBase32);
  const counter = Math.floor(Date.now() / 1000 / 30);
  const counterBuf = new ArrayBuffer(8);
  new DataView(counterBuf).setUint32(4, counter, false);
  const key = await crypto.subtle.importKey(
    "raw",
    keyBytes.buffer as ArrayBuffer,
    { name: "HMAC", hash: "SHA-1" },
    false,
    ["sign"]
  );
  const hmac = new Uint8Array(await crypto.subtle.sign("HMAC", key, counterBuf));
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code =
    (((hmac[offset] & 0x7f) << 24) |
      ((hmac[offset + 1] & 0xff) << 16) |
      ((hmac[offset + 2] & 0xff) << 8) |
      (hmac[offset + 3] & 0xff)) %
    1_000_000;
  return String(code).padStart(6, "0");
}

export default function CryptoToolkit() {
  const [tab, setTab] = useState<"keypair" | "hmac" | "totp">("keypair");
  const [alg, setAlg] = useState<"ECDSA" | "RSA">("ECDSA");
  const [pubPem, setPubPem] = useState("");
  const [privPem, setPrivPem] = useState("");
  const [hmacMsg, setHmacMsg] = useState("hello world");
  const [hmacSecret, setHmacSecret] = useState("my-secret-key");
  const [hmacHash, setHmacHash] = useState<"SHA-256" | "SHA-512">("SHA-256");
  const [hmacOut, setHmacOut] = useState("");
  const [totpSecret, setTotpSecret] = useState("JBSWY3DPEHPK3PXP");
  const [totpCode, setTotpCode] = useState("------");
  const [secondsLeft, setSecondsLeft] = useState(30);
  const [copied, setCopied] = useState<string | null>(null);

  const genKeypair = async () => {
    const pair =
      alg === "ECDSA"
        ? await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"])
        : await crypto.subtle.generateKey(
            { name: "RSA-OAEP", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
            true,
            ["encrypt", "decrypt"]
          );
    setPubPem(bufToPem(await crypto.subtle.exportKey("spki", pair.publicKey), "PUBLIC KEY"));
    setPrivPem(bufToPem(await crypto.subtle.exportKey("pkcs8", pair.privateKey), "PRIVATE KEY"));
  };

  const computeHmac = async () => {
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey(
      "raw",
      enc.encode(hmacSecret),
      { name: "HMAC", hash: hmacHash },
      false,
      ["sign"]
    );
    const sig = await crypto.subtle.sign("HMAC", key, enc.encode(hmacMsg));
    setHmacOut(bufToHex(sig));
  };

  useEffect(() => {
    if (tab !== "totp") return;
    let active = true;
    const tick = async () => {
      const left = 30 - (Math.floor(Date.now() / 1000) % 30);
      if (active) setSecondsLeft(left);
      try {
        const code = await generateTotp(totpSecret);
        if (active) setTotpCode(code);
      } catch {
        if (active) setTotpCode("------");
      }
    };
    void tick();
    const id = setInterval(() => void tick(), 1000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, [tab, totpSecret]);

  const copy = async (id: string, val: string) => {
    await navigator.clipboard.writeText(val);
    setCopied(id);
    setTimeout(() => setCopied(null), 1500);
  };

  return (
    <ToolLayout>
      <div className="space-y-4">
        <div className="inline-flex p-1 rounded-xl border border-border-soft bg-surface gap-1">
          {(["keypair", "hmac", "totp"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`px-4 py-2 rounded-lg text-xs font-semibold uppercase cursor-pointer ${tab === t ? "bg-accent text-white" : "text-text-secondary"}`}
            >
              {t === "keypair" ? "Keypair (PEM)" : t === "hmac" ? "HMAC Signer" : "TOTP (2FA)"}
            </button>
          ))}
        </div>

        {tab === "keypair" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select value={alg} onChange={(e) => setAlg(e.target.value as "ECDSA" | "RSA")} className="px-3 py-2 rounded-xl border border-border bg-surface">
                <option value="ECDSA">ECDSA (P-256)</option>
                <option value="RSA">RSA-OAEP (2048-bit)</option>
              </select>
              <button type="button" onClick={genKeypair} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-accent text-white font-semibold hover:bg-brand-700 cursor-pointer">
                <KeyRound className="w-4 h-4" /> Generate Keypair
              </button>
            </div>
            {(pubPem || privPem) && (
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-xs font-semibold text-text-secondary">Public Key</span>
                    <button type="button" onClick={() => copy("pub", pubPem)} className="text-xs text-accent inline-flex items-center gap-1 cursor-pointer">
                      {copied === "pub" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />} Copy
                    </button>
                  </div>
                  <textarea readOnly value={pubPem} className="w-full h-56 p-3 rounded-xl border border-border bg-surface text-[11px] font-mono" />
                </div>
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-xs font-semibold text-text-secondary">Private Key (stays local)</span>
                    <button type="button" onClick={() => copy("priv", privPem)} className="text-xs text-accent inline-flex items-center gap-1 cursor-pointer">
                      {copied === "priv" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />} Copy
                    </button>
                  </div>
                  <textarea readOnly value={privPem} className="w-full h-56 p-3 rounded-xl border border-border bg-surface text-[11px] font-mono" />
                </div>
              </div>
            )}
          </div>
        )}

        {tab === "hmac" && (
          <div className="space-y-3 text-xs">
            <textarea value={hmacMsg} onChange={(e) => setHmacMsg(e.target.value)} placeholder="Message" className="w-full h-24 p-3 rounded-xl border border-border bg-surface font-mono" />
            <div className="flex flex-wrap gap-2">
              <input value={hmacSecret} onChange={(e) => setHmacSecret(e.target.value)} placeholder="Secret key" className="flex-1 min-w-[200px] px-3 py-2 rounded-xl border border-border bg-surface font-mono" />
              <select value={hmacHash} onChange={(e) => setHmacHash(e.target.value as "SHA-256" | "SHA-512")} className="px-3 py-2 rounded-xl border border-border bg-surface">
                <option value="SHA-256">HMAC-SHA256</option>
                <option value="SHA-512">HMAC-SHA512</option>
              </select>
              <button type="button" onClick={computeHmac} className="px-4 py-2 rounded-xl bg-accent text-white font-semibold hover:bg-brand-700 cursor-pointer">
                Sign
              </button>
            </div>
            {hmacOut && (
              <div className="p-3 rounded-xl border border-border-soft bg-surface-hover/50 flex items-center justify-between gap-2">
                <code className="font-mono break-all text-[11px]">{hmacOut}</code>
                <button type="button" onClick={() => copy("hmac", hmacOut)} className="shrink-0 p-1.5 rounded hover:bg-surface cursor-pointer">
                  {copied === "hmac" ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            )}
          </div>
        )}

        {tab === "totp" && (
          <div className="space-y-4 max-w-md">
            <label className="text-xs block">
              <span className="text-text-secondary block mb-1">Base32 Secret</span>
              <input
                value={totpSecret}
                onChange={(e) => setTotpSecret(e.target.value.toUpperCase())}
                className="w-full px-3 py-2 rounded-xl border border-border bg-surface font-mono text-sm"
                placeholder="JBSWY3DPEHPK3PXP"
              />
            </label>
            <div className="rounded-[18px] border border-border-soft bg-surface p-6 text-center space-y-2">
              <p className="text-xs uppercase tracking-wider text-text-secondary">Current 6-Digit Code</p>
              <p className="text-4xl font-mono font-bold tracking-[0.25em] text-accent">
                {totpCode.slice(0, 3)} {totpCode.slice(3)}
              </p>
              <div className="flex items-center justify-center gap-2 text-xs text-text-secondary">
                <RefreshCw className="w-3.5 h-3.5" /> Refreshes in {secondsLeft}s
              </div>
              <button
                type="button"
                onClick={() => copy("totp", totpCode)}
                className="mt-2 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-border-soft hover:bg-surface-hover text-xs cursor-pointer"
              >
                {copied === "totp" ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5" />}
                {copied === "totp" ? "Copied" : "Copy code"}
              </button>
            </div>
          </div>
        )}
      </div>
    </ToolLayout>
  );
}
