"use client";

import { useState, useMemo } from "react";
import { ToolLayout } from "@/components/ToolLayout";
import { Search, Copy, Check } from "lucide-react";

const STATUS_CODES = [
  { code: 100, text: "Continue", group: "1xx", desc: "Initial part of the request received; client should continue." },
  { code: 101, text: "Switching Protocols", group: "1xx", desc: "Server is switching protocols (e.g., upgrading to WebSocket)." },
  { code: 200, text: "OK", group: "2xx", desc: "Request succeeded." },
  { code: 201, text: "Created", group: "2xx", desc: "Request succeeded and a new resource was created." },
  { code: 202, text: "Accepted", group: "2xx", desc: "Request accepted for asynchronous processing." },
  { code: 204, text: "No Content", group: "2xx", desc: "Request succeeded with no response body." },
  { code: 206, text: "Partial Content", group: "2xx", desc: "Serving partial range of a resource (e.g., video streaming)." },
  { code: 301, text: "Moved Permanently", group: "3xx", desc: "Resource permanently moved to a new URL." },
  { code: 302, text: "Found", group: "3xx", desc: "Temporary redirect to another URL." },
  { code: 304, text: "Not Modified", group: "3xx", desc: "Cached version is still valid; no body returned." },
  { code: 307, text: "Temporary Redirect", group: "3xx", desc: "Temporary redirect preserving the HTTP method." },
  { code: 308, text: "Permanent Redirect", group: "3xx", desc: "Permanent redirect preserving the HTTP method." },
  { code: 400, text: "Bad Request", group: "4xx", desc: "Malformed syntax or invalid request payload." },
  { code: 401, text: "Unauthorized", group: "4xx", desc: "Authentication required or credentials invalid." },
  { code: 403, text: "Forbidden", group: "4xx", desc: "Authenticated but not allowed to access this resource." },
  { code: 404, text: "Not Found", group: "4xx", desc: "The requested resource does not exist." },
  { code: 405, text: "Method Not Allowed", group: "4xx", desc: "HTTP verb is not supported for this endpoint." },
  { code: 409, text: "Conflict", group: "4xx", desc: "Request conflicts with current resource state." },
  { code: 413, text: "Payload Too Large", group: "4xx", desc: "Request body exceeds server limit." },
  { code: 415, text: "Unsupported Media Type", group: "4xx", desc: "Content-Type is not supported by the server." },
  { code: 422, text: "Unprocessable Entity", group: "4xx", desc: "Valid syntax but semantic validation failed." },
  { code: 429, text: "Too Many Requests", group: "4xx", desc: "Rate limit exceeded; check Retry-After header." },
  { code: 500, text: "Internal Server Error", group: "5xx", desc: "Unexpected server-side failure." },
  { code: 502, text: "Bad Gateway", group: "5xx", desc: "Upstream server returned an invalid response." },
  { code: 503, text: "Service Unavailable", group: "5xx", desc: "Server temporarily overloaded or in maintenance." },
  { code: 504, text: "Gateway Timeout", group: "5xx", desc: "Upstream server did not respond in time." },
];

const HEADERS = [
  { name: "Authorization", kind: "Request", example: "Authorization: Bearer <token>", desc: "Carries auth credentials (Bearer JWT, Basic, API key)." },
  { name: "Content-Type", kind: "Both", example: "Content-Type: application/json", desc: "MIME type of the request or response body." },
  { name: "Cache-Control", kind: "Both", example: "Cache-Control: public, max-age=3600", desc: "Controls browser and CDN caching behavior." },
  { name: "ETag", kind: "Response", example: 'ETag: "abc123"', desc: "Validator token for conditional requests (If-None-Match)." },
  { name: "Access-Control-Allow-Origin", kind: "CORS", example: "Access-Control-Allow-Origin: *", desc: "Specifies allowed origins for cross-origin requests." },
  { name: "Strict-Transport-Security", kind: "Security", example: "Strict-Transport-Security: max-age=31536000; includeSubDomains", desc: "Enforces HTTPS connections (HSTS)." },
  { name: "Content-Security-Policy", kind: "Security", example: "Content-Security-Policy: default-src 'self'", desc: "Mitigates XSS by restricting loaded resource origins." },
  { name: "X-Content-Type-Options", kind: "Security", example: "X-Content-Type-Options: nosniff", desc: "Prevents MIME-type sniffing by browsers." },
  { name: "X-Frame-Options", kind: "Security", example: "X-Frame-Options: DENY", desc: "Prevents clickjacking via iframe embedding." },
  { name: "Retry-After", kind: "Response", example: "Retry-After: 60", desc: "Seconds or HTTP-date to wait before retrying after 429/503." },
];

export default function HttpStatusReference() {
  const [tab, setTab] = useState<"codes" | "headers">("codes");
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState("all");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const filteredCodes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return STATUS_CODES.filter((s) => {
      if (group !== "all" && s.group !== group) return false;
      if (!q) return true;
      return String(s.code).includes(q) || s.text.toLowerCase().includes(q) || s.desc.toLowerCase().includes(q);
    });
  }, [query, group]);

  const filteredHeaders = useMemo(() => {
    const q = query.trim().toLowerCase();
    return HEADERS.filter((h) => !q || h.name.toLowerCase().includes(q) || h.desc.toLowerCase().includes(q) || h.kind.toLowerCase().includes(q));
  }, [query]);

  const copy = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  return (
    <ToolLayout>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-1 rounded-xl border border-border-soft bg-surface gap-1">
            <button type="button" onClick={() => setTab("codes")} className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${tab === "codes" ? "bg-accent text-white" : "text-text-secondary"}`}>
              Status Codes
            </button>
            <button type="button" onClick={() => setTab("headers")} className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${tab === "headers" ? "bg-accent text-white" : "text-text-secondary"}`}>
              HTTP Headers
            </button>
          </div>

          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-text-secondary absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tab === "codes" ? "Search 404, redirect, rate limit..." : "Search CORS, HSTS, Cache..."}
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-border bg-surface text-xs"
            />
          </div>
        </div>

        {tab === "codes" && (
          <>
            <div className="flex flex-wrap gap-1.5">
              {["all", "1xx", "2xx", "3xx", "4xx", "5xx"].map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGroup(g)}
                  className={`px-3 py-1 rounded-full text-xs border cursor-pointer ${group === g ? "bg-accent text-white border-accent" : "border-border-soft bg-surface"}`}
                >
                  {g === "all" ? "All" : g}
                </button>
              ))}
            </div>
            <div className="rounded-[18px] border border-border-soft bg-surface divide-y divide-border-soft overflow-hidden">
              {filteredCodes.map((s) => (
                <div key={s.code} className="px-4 py-3 flex items-center gap-3 text-xs">
                  <span
                    className={`font-mono font-bold px-2 py-1 rounded-lg shrink-0 ${
                      s.group === "2xx" ? "bg-success-soft text-success-text" :
                      s.group === "3xx" ? "bg-info-soft text-info-text" :
                      s.group === "4xx" ? "bg-warning-soft text-warning-text" :
                      s.group === "5xx" ? "bg-error-soft text-error-text" :
                      "bg-surface-hover text-text-secondary"
                    }`}
                  >
                    {s.code}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-text-primary">{s.text}</p>
                    <p className="text-text-secondary mt-0.5">{s.desc}</p>
                  </div>
                  <button type="button" onClick={() => copy(String(s.code), `${s.code} ${s.text}`)} className="p-1.5 rounded-lg hover:bg-surface-hover cursor-pointer shrink-0">
                    {copiedKey === String(s.code) ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5 text-text-secondary" />}
                  </button>
                </div>
              ))}
            </div>
          </>
        )}

        {tab === "headers" && (
          <div className="rounded-[18px] border border-border-soft bg-surface divide-y divide-border-soft overflow-hidden">
            {filteredHeaders.map((h) => (
              <div key={h.name} className="px-4 py-3 space-y-1 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-text-primary">{h.name}</span>
                    <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-surface-hover text-text-secondary">{h.kind}</span>
                  </div>
                  <button type="button" onClick={() => copy(h.name, h.example)} className="inline-flex items-center gap-1 text-xs text-accent cursor-pointer">
                    {copiedKey === h.name ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedKey === h.name ? "Copied" : "Copy"}
                  </button>
                </div>
                <p className="text-text-secondary">{h.desc}</p>
                <code className="block px-2.5 py-1.5 rounded-lg bg-surface-hover font-mono text-[11px]">{h.example}</code>
              </div>
            ))}
          </div>
        )}
      </div>
    </ToolLayout>
  );
}
