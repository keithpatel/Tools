import type { WorkflowOutputType } from "@/data/workflow";
import { getCompatibleTargets } from "@/data/workflow";

export interface ToolSuggestion {
  slug: string;
  reason?: string;
}

export interface DetectedFileInfo {
  file: File;
  category: WorkflowOutputType | "archive";
  formatLabel: string;
  subFormat: string;
  reason: string;
  isEncryptedPdf?: boolean;
}

export interface FileDetectionResult {
  kind: "files";
  files: DetectedFileInfo[];
  primaryLabel: string;
  subtitle: string;
  detectionBadge: string;
  suggestions: ToolSuggestion[];
}

export interface TextDetectionResult {
  kind: "text";
  text: string;
  formatLabel: string;
  subtitle: string;
  detectionBadge: string;
  suggestions: ToolSuggestion[];
}

export type SmartDetectionResult = FileDetectionResult | TextDetectionResult;

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function bytesToAscii(bytes: Uint8Array, start: number, len: number): string {
  let out = "";
  const end = Math.min(bytes.length, start + len);
  for (let i = start; i < end; i++) {
    out += String.fromCharCode(bytes[i]);
  }
  return out;
}

function startsWithBytes(bytes: Uint8Array, sig: number[]): boolean {
  if (bytes.length < sig.length) return false;
  for (let i = 0; i < sig.length; i++) {
    if (bytes[i] !== sig[i]) return false;
  }
  return true;
}

export function detectTextFormat(raw: string): TextDetectionResult {
  const trimmed = raw.trim();
  const charCount = raw.length;
  const lineCount = raw.split(/\r?\n/).length;
  const subtitle = `${charCount.toLocaleString()} chars · ${lineCount} line${lineCount === 1 ? "" : "s"}`;

  // Data URI image
  if (/^data:image\/[a-zA-Z+.-]+;base64,/i.test(trimmed)) {
    return {
      kind: "text",
      text: raw,
      formatLabel: "Base64 Image Data URI",
      subtitle,
      detectionBadge: "Data URI",
      suggestions: [
        { slug: "base64-to-image", reason: "Convert back to image" },
        { slug: "image-to-base64", reason: "Inspect or re-encode" },
        { slug: "url-encoder", reason: "Encode for URLs" },
      ],
    };
  }

  // JWT
  if (/^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*$/.test(trimmed)) {
    return {
      kind: "text",
      text: raw,
      formatLabel: "JSON Web Token (JWT)",
      subtitle,
      detectionBadge: "JWT",
      suggestions: [
        { slug: "jwt-decoder", reason: "Inspect header & payload" },
        { slug: "base64-encoder", reason: "Decode segments" },
        { slug: "json-formatter", reason: "Format decoded claims" },
      ],
    };
  }

  // Color literal
  if (/^(#[0-9a-fA-F]{3,8}|rgba?\([^)]+\)|hsla?\([^)]+\))$/.test(trimmed)) {
    return {
      kind: "text",
      text: raw,
      formatLabel: "Color Code",
      subtitle,
      detectionBadge: "Color",
      suggestions: [
        { slug: "color-converter", reason: "Convert HEX / RGB / HSL" },
        { slug: "css-gradient-generator", reason: "Build a gradient" },
      ],
    };
  }

  // Cron expression (5 or 6 fields)
  if (/^([*\d/,-]+\s+){4}[*\d/,-]+(\s+[*\d/,-]+)?$/.test(trimmed) && trimmed.length <= 60) {
    return {
      kind: "text",
      text: raw,
      formatLabel: "Cron Expression",
      subtitle,
      detectionBadge: "Cron",
      suggestions: [
        { slug: "cron-explainer", reason: "Explain schedule & next runs" },
        { slug: "regex-tester", reason: "Test pattern" },
      ],
    };
  }

  // iCalendar (.ics)
  if (/^BEGIN:VCALENDAR/i.test(trimmed) || (/BEGIN:VEVENT/i.test(trimmed) && /END:VEVENT/i.test(trimmed))) {
    const events = (trimmed.match(/BEGIN:VEVENT/gi) || []).length;
    return {
      kind: "text",
      text: raw,
      formatLabel: `iCalendar Schedule (${events} event${events === 1 ? "" : "s"})`,
      subtitle,
      detectionBadge: "ICS",
      suggestions: [
        { slug: "date-calculator", reason: "Inspect event dates & durations" },
        { slug: "timestamp-converter", reason: "Convert timestamps" },
        { slug: "find-replace", reason: "Edit calendar fields" },
        { slug: "word-counter", reason: "Inspect text details" },
      ],
    };
  }

  // WebVTT / SRT Subtitles
  if (
    /^WEBVTT(\s|$)/i.test(trimmed) ||
    /^\d+\s*\r?\n\d{2}:\d{2}:\d{2}[,.]\d{3}\s*-->\s*\d{2}:\d{2}:\d{2}[,.]\d{3}/m.test(trimmed)
  ) {
    const isVtt = /^WEBVTT(\s|$)/i.test(trimmed);
    return {
      kind: "text",
      text: raw,
      formatLabel: isVtt ? "WebVTT Subtitles" : "SRT Subtitles",
      subtitle,
      detectionBadge: isVtt ? "VTT" : "SRT",
      suggestions: [
        { slug: "subtitle-editor", reason: `Edit, shift & convert ${isVtt ? "VTT" : "SRT"}` },
        { slug: "find-replace", reason: "Find & replace captions" },
        { slug: "word-counter", reason: "Count spoken words" },
        { slug: "text-to-speech", reason: "Listen aloud" },
      ],
    };
  }

  // SQL query / DDL
  if (
    /^(SELECT\s+[\s\S]+\s+FROM|INSERT\s+INTO|UPDATE\s+\S+\s+SET|DELETE\s+FROM|CREATE\s+(TABLE|INDEX|VIEW|DATABASE)|ALTER\s+TABLE|DROP\s+(TABLE|INDEX|VIEW)|WITH\s+\w+\s+AS\s*\()/i.test(
      trimmed
    )
  ) {
    return {
      kind: "text",
      text: raw,
      formatLabel: "SQL Query / Script",
      subtitle,
      detectionBadge: "SQL",
      suggestions: [
        { slug: "sql-formatter", reason: "Format, indent or minify SQL" },
        { slug: "text-diff-checker", reason: "Compare two SQL queries" },
        { slug: "find-replace", reason: "Rename tables or columns" },
      ],
    };
  }

  // .env / Key-Value Config
  const rawLines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0 && !l.trim().startsWith("#"));
  if (
    rawLines.length >= 2 &&
    rawLines.every((l) => /^[A-Za-z_][A-Za-z0-9_.-]*\s*=\s*.*$/.test(l.trim()))
  ) {
    return {
      kind: "text",
      text: raw,
      formatLabel: `.env / Key-Value Config (${rawLines.length} entries)`,
      subtitle,
      detectionBadge: "ENV",
      suggestions: [
        { slug: "data-diff", reason: "Compare config values" },
        { slug: "line-sorter", reason: "Sort keys alphabetically" },
        { slug: "remove-duplicates", reason: "Remove duplicate entries" },
        { slug: "find-replace", reason: "Edit values with regex" },
      ],
    };
  }

  // Markdown table
  if (/^\|.+\|\s*\r?\n\|\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|/m.test(trimmed)) {
    return {
      kind: "text",
      text: raw,
      formatLabel: "Markdown Table",
      subtitle,
      detectionBadge: "MD TABLE",
      suggestions: [
        { slug: "markdown-editor", reason: "Live edit & export PDF/HTML" },
        { slug: "markdown-to-html", reason: "Convert table to HTML" },
        { slug: "csv-excel-converter", reason: "Work with tabular data" },
      ],
    };
  }

  // JSON
  if ((trimmed.startsWith("{") || trimmed.startsWith("[")) && trimmed.length >= 2) {
    try {
      JSON.parse(trimmed);
      return {
        kind: "text",
        text: raw,
        formatLabel: "JSON Data",
        subtitle,
        detectionBadge: "JSON",
        suggestions: [
          { slug: "json-formatter", reason: "Format & validate" },
          { slug: "json-path", reason: "Query with JSONPath / JQ" },
          { slug: "data-diff", reason: "Compare JSON semantically" },
          { slug: "json-to-csv", reason: "Convert to CSV table" },
          { slug: "yaml-converter", reason: "Convert to YAML" },
          { slug: "code-minifier", reason: "Minify JSON" },
        ],
      };
    } catch {
      // Malformed JSON still benefits from JSON Formatter
      if (trimmed.includes('":') || trimmed.includes('": ')) {
        return {
          kind: "text",
          text: raw,
          formatLabel: "JSON (Needs Formatting / Fix)",
          subtitle,
          detectionBadge: "JSON",
          suggestions: [
            { slug: "json-formatter", reason: "Validate & find syntax errors" },
            { slug: "text-diff-checker", reason: "Compare changes" },
          ],
        };
      }
    }
  }

  // SVG
  if (/^<svg[\s>]/i.test(trimmed) || (trimmed.startsWith("<?xml") && /<svg[\s>]/i.test(trimmed))) {
    return {
      kind: "text",
      text: raw,
      formatLabel: "SVG Markup",
      subtitle,
      detectionBadge: "SVG",
      suggestions: [
        { slug: "svg-optimizer", reason: "Minify & clean SVG" },
        { slug: "svg-png-converter", reason: "Convert SVG to PNG" },
        { slug: "code-minifier", reason: "Minify markup" },
      ],
    };
  }

  // HTML
  if (/^<!doctype\s+html/i.test(trimmed) || /<(html|body|div|section|article|table|p|h1)\b[^>]*>/i.test(trimmed)) {
    return {
      kind: "text",
      text: raw,
      formatLabel: "HTML Markup",
      subtitle,
      detectionBadge: "HTML",
      suggestions: [
        { slug: "html-to-markdown", reason: "Convert to Markdown" },
        { slug: "code-minifier", reason: "Minify or beautify HTML" },
        { slug: "xml-formatter", reason: "Format markup" },
        { slug: "word-counter", reason: "Count words" },
      ],
    };
  }

  // XML
  if (/^<\?xml\s/i.test(trimmed) || (/^<[a-zA-Z_][\w:-]*(\s|>)/.test(trimmed) && /<\/[a-zA-Z_][\w:-]*>\s*$/.test(trimmed))) {
    return {
      kind: "text",
      text: raw,
      formatLabel: "XML Document",
      subtitle,
      detectionBadge: "XML",
      suggestions: [
        { slug: "xml-formatter", reason: "Format & validate XML" },
        { slug: "code-minifier", reason: "Minify XML" },
      ],
    };
  }

  // URL
  if (/^https?:\/\/\S+$/i.test(trimmed)) {
    return {
      kind: "text",
      text: raw,
      formatLabel: "Web URL",
      subtitle,
      detectionBadge: "URL",
      suggestions: [
        { slug: "url-parser", reason: "Parse & edit query parameters" },
        { slug: "qr-code-generator", reason: "Create QR code for URL" },
        { slug: "url-encoder", reason: "Encode / decode query params" },
        { slug: "slug-generator", reason: "Create URL slug" },
      ],
    };
  }

  // CSV (at least 2 lines, consistent commas)
  const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length >= 2) {
    const commaCounts = lines.slice(0, 5).map((l) => (l.match(/,/g) || []).length);
    if (commaCounts[0] >= 1 && commaCounts.every((c) => c === commaCounts[0])) {
      return {
        kind: "text",
        text: raw,
        formatLabel: "CSV Table Data",
        subtitle,
        detectionBadge: "CSV",
        suggestions: [
          { slug: "csv-viewer", reason: "View, search & sort table" },
          { slug: "csv-excel-converter", reason: "Convert CSV to Excel (.xlsx)" },
          { slug: "json-to-csv", reason: "Convert CSV to JSON" },
          { slug: "remove-duplicates", reason: "Deduplicate rows" },
        ],
      };
    }
  }

  // YAML
  if (lines.length >= 2 && (/^---\s*$/.test(lines[0]) || lines.slice(0, 5).filter((l) => /^[a-zA-Z0-9_-]+:\s+.+$/.test(l)).length >= 2)) {
    return {
      kind: "text",
      text: raw,
      formatLabel: "YAML Config",
      subtitle,
      detectionBadge: "YAML",
      suggestions: [
        { slug: "yaml-converter", reason: "Convert YAML to JSON" },
        { slug: "data-diff", reason: "Compare YAML semantically" },
        { slug: "line-sorter", reason: "Sort lines" },
      ],
    };
  }

  // Markdown
  if (/^(#{1,6}\s|```|\*\s|-\s\[[ x]\])/m.test(trimmed) || /\[[^\]]+\]\([^)]+\)/.test(trimmed)) {
    return {
      kind: "text",
      text: raw,
      formatLabel: "Markdown Text",
      subtitle,
      detectionBadge: "Markdown",
      suggestions: [
        { slug: "markdown-editor", reason: "Edit live & export PDF/HTML" },
        { slug: "markdown-to-html", reason: "Render to HTML" },
        { slug: "word-counter", reason: "Count words & reading time" },
        { slug: "readability-analyzer", reason: "Check reading level" },
      ],
    };
  }

  // Base64 string
  if (trimmed.length >= 16 && /^[A-Za-z0-9+/]+={0,2}$/.test(trimmed) && trimmed.length % 4 === 0) {
    return {
      kind: "text",
      text: raw,
      formatLabel: "Base64 String",
      subtitle,
      detectionBadge: "Base64",
      suggestions: [
        { slug: "base64-encoder", reason: "Decode Base64" },
        { slug: "hash-generator", reason: "Generate checksums" },
      ],
    };
  }

  // Plain text fallback
  return {
    kind: "text",
    text: raw,
    formatLabel: "Text Snippet",
    subtitle,
    detectionBadge: "Text",
    suggestions: [
      { slug: "word-counter", reason: "Words, chars & reading time" },
      { slug: "case-converter", reason: "Change text case" },
      { slug: "find-replace", reason: "Find & replace with regex" },
      { slug: "readability-analyzer", reason: "Analyze readability" },
      { slug: "text-diff-checker", reason: "Compare with another text" },
      { slug: "text-to-speech", reason: "Listen aloud" },
    ],
  };
}

export async function inspectFile(file: File): Promise<DetectedFileInfo> {
  const name = file.name.toLowerCase();
  const mime = (file.type || "").toLowerCase();

  let bytes = new Uint8Array(0);
  try {
    const buf = await file.slice(0, 512).arrayBuffer();
    bytes = new Uint8Array(buf);
  } catch {
    // Fallback to MIME/extension if slice fails
  }

  // 1. PDF (%PDF-)
  if (startsWithBytes(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) {
    let isEncryptedPdf = false;
    try {
      const headBuf = await file.slice(0, 16384).arrayBuffer();
      const headText = new TextDecoder("latin1").decode(headBuf);
      if (headText.includes("/Encrypt")) isEncryptedPdf = true;
      if (!isEncryptedPdf && file.size > 16384) {
        const tailBuf = await file.slice(Math.max(0, file.size - 8192)).arrayBuffer();
        const tailText = new TextDecoder("latin1").decode(tailBuf);
        if (tailText.includes("/Encrypt")) isEncryptedPdf = true;
      }
    } catch {}

    return {
      file,
      category: "pdf",
      formatLabel: isEncryptedPdf ? "Encrypted PDF Document" : "PDF Document",
      subFormat: "pdf",
      reason: isEncryptedPdf
        ? "Detected %PDF- signature with encryption dictionary"
        : "Detected via PDF magic bytes (%PDF-)",
      isEncryptedPdf,
    };
  }

  // 2. PNG
  if (startsWithBytes(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return {
      file,
      category: "image",
      formatLabel: "PNG Image",
      subFormat: "png",
      reason: "Detected via PNG signature",
    };
  }

  // 3. JPEG
  if (startsWithBytes(bytes, [0xff, 0xd8, 0xff])) {
    return {
      file,
      category: "image",
      formatLabel: "JPEG Image",
      subFormat: "jpeg",
      reason: "Detected via JPEG signature",
    };
  }

  // 4. GIF
  if (startsWithBytes(bytes, [0x47, 0x49, 0x46, 0x38])) {
    return {
      file,
      category: "image",
      formatLabel: "GIF Image",
      subFormat: "gif",
      reason: "Detected via GIF87a/GIF89a signature",
    };
  }

  // 5. RIFF containers (WebP, WAV, AVI)
  if (bytes.length >= 12 && bytesToAscii(bytes, 0, 4) === "RIFF") {
    const fourcc = bytesToAscii(bytes, 8, 4);
    if (fourcc === "WEBP") {
      return {
        file,
        category: "image",
        formatLabel: "WebP Image",
        subFormat: "webp",
        reason: "Detected via RIFF/WEBP signature",
      };
    }
    if (fourcc === "WAVE") {
      return {
        file,
        category: "audio",
        formatLabel: "WAV Audio (PCM / RIFF)",
        subFormat: "wav",
        reason: "Detected RIFF/WAVE container — uncompressed PCM audio",
      };
    }
    if (fourcc === "AVI ") {
      return {
        file,
        category: "video",
        formatLabel: "AVI Video (RIFF)",
        subFormat: "avi",
        reason: "Detected RIFF/AVI container",
      };
    }
  }

  // 6. ISO Base Media (HEIC, AVIF, MP4, MOV, M4A)
  if (bytes.length >= 12 && bytesToAscii(bytes, 4, 4) === "ftyp") {
    const brand = bytesToAscii(bytes, 8, 4).toLowerCase();
    if (["heic", "heix", "hevc", "hevx", "mif1", "msf1"].includes(brand)) {
      return {
        file,
        category: "image",
        formatLabel: "HEIC / HEIF Photo",
        subFormat: "heic",
        reason: `Detected Apple HEIF container (${brand})`,
      };
    }
    if (["avif", "avis"].includes(brand)) {
      return {
        file,
        category: "image",
        formatLabel: "AVIF Image",
        subFormat: "avif",
        reason: "Detected AVIF image container",
      };
    }
    if (["m4a ", "m4b ", "m4p ", "f4a "].includes(brand)) {
      return {
        file,
        category: "audio",
        formatLabel: "M4A / AAC Audio",
        subFormat: "m4a",
        reason: `Detected ISO Base Media audio (${brand.trim()} / AAC/ALAC)`,
      };
    }
    if (["mp41", "mp42", "isom", "qt  ", "m4v ", "avc1", "hvc1", "hev1"].includes(brand)) {
      const scan = bytesToAscii(bytes, 0, Math.min(bytes.length, 512));
      const codecHint = scan.includes("avc1")
        ? "H.264/AVC"
        : scan.includes("hvc1") || scan.includes("hev1")
          ? "H.265/HEVC"
          : scan.includes("av01")
            ? "AV1"
            : scan.includes("mp4a")
              ? "AAC"
              : brand.trim().toUpperCase();
      return {
        file,
        category: "video",
        formatLabel: `MP4 / MOV Video (${codecHint})`,
        subFormat: "mp4",
        reason: `Detected ISO video container (${brand.trim()}) · codec hint: ${codecHint}`,
      };
    }
  }

  // 7. WebM / MKV
  if (startsWithBytes(bytes, [0x1a, 0x45, 0xdf, 0xa3])) {
    const scan = bytesToAscii(bytes, 0, Math.min(bytes.length, 512)).toLowerCase();
    const hint = scan.includes("webm") ? "WebM (VP8/VP9/Opus)" : "Matroska / MKV";
    return {
      file,
      category: "video",
      formatLabel: hint,
      subFormat: scan.includes("webm") ? "webm" : "mkv",
      reason: `Detected EBML container — ${hint}`,
    };
  }

  // 8. Audio (MP3, OGG, FLAC)
  if (
    startsWithBytes(bytes, [0x49, 0x44, 0x33]) ||
    (bytes.length >= 2 && bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0)
  ) {
    const hasId3 = startsWithBytes(bytes, [0x49, 0x44, 0x33]);
    return {
      file,
      category: "audio",
      formatLabel: hasId3 ? "MP3 Audio (ID3)" : "MP3 Audio",
      subFormat: "mp3",
      reason: hasId3 ? "Detected MPEG Audio Layer III with ID3 tag" : "Detected MPEG Audio Layer III stream",
    };
  }
  if (startsWithBytes(bytes, [0x4f, 0x67, 0x67, 0x53])) {
    const scan = bytesToAscii(bytes, 0, Math.min(bytes.length, 256)).toLowerCase();
    const codec = scan.includes("opus") ? "Opus" : scan.includes("vorbis") ? "Vorbis" : scan.includes("flac") ? "FLAC" : "Ogg";
    return {
      file,
      category: "audio",
      formatLabel: `OGG Audio (${codec})`,
      subFormat: "ogg",
      reason: `Detected Ogg container · codec: ${codec}`,
    };
  }
  if (startsWithBytes(bytes, [0x66, 0x4c, 0x61, 0x43])) {
    return {
      file,
      category: "audio",
      formatLabel: "FLAC Audio (Lossless)",
      subFormat: "flac",
      reason: "Detected FLAC lossless audio signature",
    };
  }

  // 9. ZIP / Office Open XML (.xlsx)
  if (startsWithBytes(bytes, [0x50, 0x4b, 0x03, 0x04])) {
    if (name.endsWith(".xlsx")) {
      return {
        file,
        category: "csv",
        formatLabel: "Excel Workbook (.xlsx)",
        subFormat: "xlsx",
        reason: "Detected OpenXML spreadsheet archive",
      };
    }
    return {
      file,
      category: "archive",
      formatLabel: "ZIP Archive",
      subFormat: "zip",
      reason: "Detected PKZIP signature",
    };
  }

  // 10. Text / SVG / JSON / CSV / XML / YAML inspection
  const headText = new TextDecoder("utf-8", { fatal: false }).decode(bytes).trimStart();
  if (/^<svg[\s>]/i.test(headText) || (headText.startsWith("<?xml") && /<svg[\s>]/i.test(headText)) || name.endsWith(".svg") || mime === "image/svg+xml") {
    return {
      file,
      category: "image",
      formatLabel: "SVG Vector Graphic",
      subFormat: "svg",
      reason: "Detected SVG XML markup",
    };
  }

  // Fallback to extension / MIME
  if (mime === "application/pdf" || name.endsWith(".pdf")) {
    return { file, category: "pdf", formatLabel: "PDF Document", subFormat: "pdf", reason: "Detected by file type" };
  }
  if (mime.startsWith("image/") || /\.(png|jpe?g|webp|avif|gif|heic|heif|bmp|ico)$/.test(name)) {
    const ext = name.split(".").pop()?.toUpperCase() || "Image";
    return { file, category: "image", formatLabel: `${ext} Image`, subFormat: ext.toLowerCase(), reason: "Detected by image type" };
  }
  if (mime.startsWith("video/") || /\.(mp4|webm|mov|mkv|avi)$/.test(name)) {
    return { file, category: "video", formatLabel: "Video File", subFormat: "video", reason: "Detected by video type" };
  }
  if (mime.startsWith("audio/") || /\.(mp3|wav|ogg|m4a|flac)$/.test(name)) {
    return { file, category: "audio", formatLabel: "Audio File", subFormat: "audio", reason: "Detected by audio type" };
  }
  if (name.endsWith(".json") || mime === "application/json") {
    return { file, category: "json", formatLabel: "JSON File", subFormat: "json", reason: "Detected JSON file" };
  }
  if (name.endsWith(".csv") || mime === "text/csv") {
    return { file, category: "csv", formatLabel: "CSV Spreadsheet", subFormat: "csv", reason: "Detected CSV file" };
  }
  if (name.endsWith(".zip") || mime === "application/zip") {
    return { file, category: "archive", formatLabel: "ZIP Archive", subFormat: "zip", reason: "Detected ZIP file" };
  }

  return {
    file,
    category: "text",
    formatLabel: "Text / Document File",
    subFormat: "text",
    reason: "Detected as text/generic file",
  };
}

function rankSuggestionsForFiles(infos: DetectedFileInfo[]): ToolSuggestion[] {
  if (infos.length === 0) return [];
  const first = infos[0];
  const allPdf = infos.every((i) => i.category === "pdf");
  const allImage = infos.every((i) => i.category === "image");

  // Multi-file batch intelligence
  if (infos.length > 1) {
    if (allPdf) {
      return [
        { slug: "merge-pdf", reason: `Combine ${infos.length} PDFs into one` },
        { slug: "zip-creator", reason: "Bundle into a ZIP archive" },
        { slug: "compress-pdf", reason: "Compress PDF" },
        { slug: "split-pdf", reason: "Split pages" },
        { slug: "pdf-to-images", reason: "Export pages as images" },
        { slug: "batch-renamer", reason: "Rename files in bulk" },
      ];
    }
    if (allImage) {
      return [
        { slug: "images-to-pdf", reason: `Combine ${infos.length} images into PDF` },
        { slug: "collage-maker", reason: "Create a photo collage" },
        { slug: "image-to-gif", reason: "Turn into animated GIF" },
        { slug: "image-compressor", reason: "Compress all images" },
        { slug: "batch-renamer", reason: "Rename files in bulk" },
        { slug: "zip-creator", reason: "Package into ZIP" },
      ];
    }
    return [
      { slug: "zip-creator", reason: `Archive ${infos.length} files into ZIP` },
      { slug: "batch-renamer", reason: "Rename files in bulk" },
    ];
  }

  // Single file smart ranking
  if (first.category === "archive") {
    return [
      { slug: "archive-inspector", reason: "Inspect contents without extracting" },
      { slug: "zip-creator", reason: "Extract or repackage ZIP" },
      { slug: "file-checksum", reason: "Verify SHA-256 / MD5 checksum" },
    ];
  }

  if (first.subFormat === "xlsx") {
    return [
      { slug: "csv-excel-converter", reason: "Convert Excel (.xlsx) to CSV or JSON" },
      { slug: "archive-inspector", reason: "Inspect OpenXML archive" },
      { slug: "file-checksum", reason: "Verify file checksum" },
    ];
  }

  if (first.category === "video") {
    return [
      { slug: "video-to-gif", reason: "Convert clip to animated GIF" },
      { slug: "video-trimmer", reason: "Trim video timestamps" },
      { slug: "extract-audio", reason: "Extract audio to WAV" },
      { slug: "video-to-frames", reason: "Extract image frames" },
      { slug: "file-checksum", reason: "Verify file checksum" },
    ];
  }

  if (first.category === "audio") {
    return [
      { slug: "audio-normalizer", reason: "Normalize loudness / boost volume" },
      { slug: "waveform-generator", reason: "Render PNG/SVG waveform art" },
      { slug: "audio-trimmer", reason: "Trim audio clip" },
      { slug: "audio-converter", reason: "Convert to WAV format" },
      { slug: "file-checksum", reason: "Verify file checksum" },
    ];
  }

  if (first.category === "pdf") {
    if (first.isEncryptedPdf) {
      return [
        { slug: "unlock-pdf", reason: "Remove password / restrictions" },
        { slug: "pdf-metadata", reason: "Inspect PDF info" },
        { slug: "compress-pdf", reason: "Reduce PDF size" },
        { slug: "protect-pdf", reason: "Re-encrypt PDF" },
      ];
    }
    const base: ToolSuggestion[] = [];
    if (first.file.size > 500 * 1024) {
      base.push({ slug: "compress-pdf", reason: `Shrink ${formatBytes(first.file.size)} PDF` });
    }
    base.push(
      { slug: "pdf-editor", reason: "Edit, annotate, draw & sign" },
      { slug: "fill-and-sign-pdf", reason: "Add signature or fill form" },
      { slug: "pdf-to-images", reason: "Convert pages to JPG/PNG" },
      { slug: "split-pdf", reason: "Split or extract pages" },
      { slug: "extract-text", reason: "Extract text content" },
      { slug: "merge-pdf", reason: "Combine with other PDFs" },
      { slug: "protect-pdf", reason: "Add password protection" },
    );
    // Deduplicate
    const seen = new Set<string>();
    return base.filter((s) => (seen.has(s.slug) ? false : (seen.add(s.slug), true))).slice(0, 8);
  }

  if (first.category === "image") {
    if (first.subFormat === "heic") {
      return [
        { slug: "heic-converter", reason: "Convert iPhone HEIC to JPG/PNG" },
        { slug: "image-compressor", reason: "Compress image" },
        { slug: "images-to-pdf", reason: "Turn into PDF" },
      ];
    }
    if (first.subFormat === "gif") {
      return [
        { slug: "gif-splitter", reason: "Extract individual GIF frames" },
        { slug: "image-compressor", reason: "Optimize file size" },
        { slug: "image-converter", reason: "Convert format" },
        { slug: "image-resizer", reason: "Resize dimensions" },
      ];
    }
    if (first.subFormat === "svg") {
      return [
        { slug: "svg-optimizer", reason: "Minify & clean SVG" },
        { slug: "svg-png-converter", reason: "Rasterize SVG to PNG" },
        { slug: "image-to-base64", reason: "Encode as Data URI" },
        { slug: "favicon-generator", reason: "Generate app favicons" },
      ];
    }
    return [
      { slug: "image-compressor", reason: `Compress ${first.formatLabel}` },
      { slug: "background-remover", reason: "Remove background with AI" },
      { slug: "image-converter", reason: "Convert PNG / JPG / WebP / AVIF" },
      { slug: "image-resizer", reason: "Resize to exact dimensions" },
      { slug: "image-cropper", reason: "Crop to aspect ratio" },
      { slug: "images-to-pdf", reason: "Convert to PDF" },
      { slug: "exif-viewer", reason: "View or strip EXIF metadata" },
      { slug: "qr-scanner", reason: "Scan QR code in image" },
    ];
  }

  const targets = getCompatibleTargets(first.category).slice(0, 6);
  return targets.map((slug) => ({ slug }));
}

export async function analyzeDroppedFiles(files: File[]): Promise<FileDetectionResult> {
  const infos = await Promise.all(files.map(inspectFile));
  const suggestions = rankSuggestionsForFiles(infos);

  if (infos.length === 1) {
    const f = infos[0];
    return {
      kind: "files",
      files: infos,
      primaryLabel: f.formatLabel,
      subtitle: `${f.file.name} · ${formatBytes(f.file.size)}`,
      detectionBadge: f.subFormat.toUpperCase(),
      suggestions,
    };
  }

  const totalBytes = infos.reduce((acc, i) => acc + i.file.size, 0);
  const categories = Array.from(new Set(infos.map((i) => i.category)));
  const primaryLabel =
    categories.length === 1
      ? `${infos.length} ${categories[0].toUpperCase()} Files`
      : `${infos.length} Mixed Files`;

  return {
    kind: "files",
    files: infos,
    primaryLabel,
    subtitle: `${infos.map((i) => i.file.name).slice(0, 2).join(", ")}${infos.length > 2 ? ` +${infos.length - 2} more` : ""} · ${formatBytes(totalBytes)}`,
    detectionBadge: `${infos.length} FILES`,
    suggestions,
  };
}
