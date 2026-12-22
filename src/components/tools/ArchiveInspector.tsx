"use client";

import { useState, useCallback, useMemo } from "react";
import { ToolLayout } from "@/components/ToolLayout";
import { DropZone } from "@/components/DropZone";
import JSZip from "jszip";
import { Download, Search, FileText, Folder, Eye } from "lucide-react";

interface ZipEntry {
  name: string;
  dir: boolean;
  size: number;
  zipObj: JSZip.JSZipObject;
}

function fmtSize(b: number) {
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / (1024 * 1024)).toFixed(2)} MB`;
}

export default function ArchiveInspector() {
  const [entries, setEntries] = useState<ZipEntry[]>([]);
  const [archiveName, setArchiveName] = useState("");
  const [query, setQuery] = useState("");
  const [preview, setPreview] = useState<{ name: string; text: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const onFiles = useCallback(async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setError(null);
    setPreview(null);
    setArchiveName(f.name);
    try {
      const zip = await JSZip.loadAsync(await f.arrayBuffer());
      const list: ZipEntry[] = [];
      zip.forEach((name, obj) => {
        const meta = obj as unknown as { _data?: { uncompressedSize?: number } };
        list.push({
          name,
          dir: obj.dir,
          size: meta._data?.uncompressedSize || 0,
          zipObj: obj,
        });
      });
      setEntries(list);
    } catch {
      setError("Could not read archive. Please drop a valid .zip file.");
    }
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((e) => !q || e.name.toLowerCase().includes(q));
  }, [entries, query]);

  const extractOne = async (entry: ZipEntry) => {
    const blob = await entry.zipObj.async("blob");
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = entry.name.split("/").pop() || "file";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const previewOne = async (entry: ZipEntry) => {
    const text = await entry.zipObj.async("string");
    setPreview({ name: entry.name, text: text.slice(0, 12000) });
  };

  const isTextLike = (name: string) =>
    /\.(txt|md|json|xml|csv|ya?ml|js|ts|tsx|jsx|css|html|svg|sql|env|log|ini|toml)$/i.test(name);

  return (
    <ToolLayout>
      <div className="space-y-4">
        <DropZone onFiles={onFiles} accept=".zip,.jar,.docx,.xlsx,.epub" label="Drop a ZIP archive (or .xlsx/.docx/.epub) to inspect contents without extracting" />

        {error && <p className="text-xs text-error-text">{error}</p>}

        {entries.length > 0 && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-text-secondary">
                <span className="font-semibold text-text-primary">{archiveName}</span> · {entries.length} entries
              </p>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-text-secondary absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Filter files..."
                  className="pl-8 pr-3 py-1.5 rounded-lg border border-border bg-surface text-xs"
                />
              </div>
            </div>

            <div className="rounded-[18px] border border-border-soft bg-surface divide-y divide-border-soft max-h-80 overflow-y-auto">
              {filtered.map((entry) => (
                <div key={entry.name} className="px-4 py-2.5 flex items-center gap-2.5 text-xs hover:bg-surface-hover/50">
                  {entry.dir ? (
                    <Folder className="w-4 h-4 text-accent shrink-0" />
                  ) : (
                    <FileText className="w-4 h-4 text-text-secondary shrink-0" />
                  )}
                  <span className="font-mono truncate flex-1">{entry.name}</span>
                  {!entry.dir && (
                    <>
                      <span className="text-[11px] text-text-secondary shrink-0">{fmtSize(entry.size)}</span>
                      {isTextLike(entry.name) && (
                        <button type="button" onClick={() => previewOne(entry)} className="p-1.5 rounded hover:bg-surface cursor-pointer" title="Preview text">
                          <Eye className="w-3.5 h-3.5 text-accent" />
                        </button>
                      )}
                      <button type="button" onClick={() => extractOne(entry)} className="p-1.5 rounded hover:bg-surface cursor-pointer" title="Download file">
                        <Download className="w-3.5 h-3.5 text-text-secondary hover:text-accent" />
                      </button>
                    </>
                  )}
                </div>
              ))}
            </div>

            {preview && (
              <div className="rounded-[18px] border border-border-soft bg-surface p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-semibold truncate">{preview.name}</span>
                  <button type="button" onClick={() => setPreview(null)} className="text-xs text-text-secondary hover:text-text-primary cursor-pointer">
                    Close
                  </button>
                </div>
                <pre className="p-3 rounded-xl bg-surface-hover/50 text-[11px] font-mono overflow-auto max-h-64 whitespace-pre-wrap">
                  {preview.text}
                </pre>
              </div>
            )}
          </>
        )}
      </div>
    </ToolLayout>
  );
}
