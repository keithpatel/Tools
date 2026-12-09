import { tools, type Tool } from "@/data/tools";

/** Intent & synonym keywords mapped to tool slugs for smarter search. */
const TOOL_ALIASES: Record<string, string[]> = {
  "compress-pdf": ["shrink", "100kb", "200kb", "reduce size", "smaller pdf", "email pdf", "optimize pdf"],
  "merge-pdf": ["combine pdf", "join pdf", "append pdf", "concat pdf"],
  "split-pdf": ["separate pdf", "cut pdf", "divide pdf", "break pdf"],
  "unlock-pdf": ["decrypt pdf", "remove password", "unprotect pdf"],
  "protect-pdf": ["encrypt pdf", "lock pdf", "password pdf"],
  "fill-and-sign-pdf": ["signature", "sign pdf", "esign", "form pdf"],
  "pdf-diff": ["compare pdf", "diff pdf", "pdf changes", "visual diff"],
  "pdf-editor": ["annotate pdf", "draw pdf", "whiteout", "highlight pdf"],
  "background-remover": ["transparent", "remove bg", "cutout", "no background", "ai background"],
  "heic-converter": ["heif", "iphone photo", "apple photo", "heic to jpg"],
  "image-compressor": ["shrink image", "optimize image", "tiny png", "smaller photo"],
  "image-converter": ["png to jpg", "jpg to png", "webp", "avif"],
  "zip-creator": ["unzip", "extract zip", "archive", "compress folder"],
  "markdown-editor": ["md editor", "markdown pdf", "write markdown", "readme"],
  "data-diff": ["json diff", "yaml diff", "xml diff", "compare json", "compare yaml"],
  "json-formatter": ["pretty json", "validate json", "beautify json", "lint json"],
  "jwt-decoder": ["token", "bearer", "oauth", "jwt"],
  "qr-code-generator": ["create qr", "make qr", "wifi qr"],
  "qr-scanner": ["read qr", "decode qr"],
  "exif-viewer": ["strip metadata", "gps photo", "camera info", "remove exif"],
  "redact-pdf": ["blackout", "censor pdf", "hide text"],
};

export function searchTools(query: string, limit = 8): Tool[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const scored: { tool: Tool; score: number }[] = [];

  for (const tool of tools) {
    const name = tool.name.toLowerCase();
    const desc = tool.description.toLowerCase();
    const aliases = TOOL_ALIASES[tool.slug] ?? [];

    let score = 0;
    if (name === q) score = 100;
    else if (name.startsWith(q)) score = 80;
    else if (name.includes(q)) score = 60;
    else if (aliases.some((a) => a.includes(q) || q.includes(a))) score = 50;
    else if (desc.includes(q)) score = 30;
    else if (tool.category.includes(q)) score = 20;

    if (score > 0) {
      scored.push({ tool, score });
    }
  }

  scored.sort((a, b) => b.score - a.score || a.tool.name.localeCompare(b.tool.name));
  return scored.slice(0, limit).map((s) => s.tool);
}
