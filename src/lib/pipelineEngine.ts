import imageCompression from "browser-image-compression";
import { PDFDocument, rgb, StandardFonts, degrees } from "pdf-lib";

export type PipelineDomain = "image" | "pdf" | "text";

export type PipelineStepType =
  // Image steps
  | "img-heic-convert"
  | "img-resize"
  | "img-compress"
  | "img-convert"
  | "img-grayscale"
  | "img-rotate"
  | "img-watermark"
  | "img-to-pdf"
  // PDF steps
  | "pdf-merge"
  | "pdf-rotate"
  | "pdf-watermark"
  | "pdf-page-numbers"
  | "pdf-rewrite"
  // Text steps
  | "txt-trim"
  | "txt-case"
  | "txt-sort"
  | "txt-dedupe"
  | "txt-replace"
  | "txt-slugify";

export interface PipelineStep {
  id: string;
  type: PipelineStepType;
  params: Record<string, string | number | boolean>;
}

export interface PipelinePreset {
  id: string;
  name: string;
  description: string;
  domain: PipelineDomain;
  steps: PipelineStep[];
  builtIn?: boolean;
}

export interface PipelineResultItem {
  filename: string;
  blob: Blob;
  originalSize: number;
  outputSize: number;
}

export const STEP_CATALOG: Record<
  PipelineStepType,
  {
    domain: PipelineDomain;
    label: string;
    description: string;
    defaultParams: Record<string, string | number | boolean>;
  }
> = {
  "img-heic-convert": {
    domain: "image",
    label: "HEIC → JPG",
    description: "Converts iPhone HEIC/HEIF photos to JPEG (skips non-HEIC files).",
    defaultParams: { quality: 0.9 },
  },
  "img-resize": {
    domain: "image",
    label: "Resize Image",
    description: "Scale image down to fit within max width/height while keeping aspect ratio.",
    defaultParams: { maxWidth: 1600 },
  },
  "img-compress": {
    domain: "image",
    label: "Compress Image",
    description: "Reduce image file size with browser-side compression.",
    defaultParams: { quality: 75 },
  },
  "img-convert": {
    domain: "image",
    label: "Convert Format",
    description: "Export image as WebP, JPEG, or PNG.",
    defaultParams: { format: "image/webp" },
  },
  "img-grayscale": {
    domain: "image",
    label: "Grayscale Filter",
    description: "Convert image to black & white.",
    defaultParams: {},
  },
  "img-rotate": {
    domain: "image",
    label: "Rotate Image",
    description: "Rotate image clockwise by 90°, 180°, or 270°.",
    defaultParams: { degrees: 90 },
  },
  "img-watermark": {
    domain: "image",
    label: "Text Watermark",
    description: "Stamp a translucent text watermark in the bottom-right corner.",
    defaultParams: { text: "© MultiTool", opacity: 0.5 },
  },
  "img-to-pdf": {
    domain: "image",
    label: "Pack into PDF",
    description: "Combine all processed images into a single PDF document.",
    defaultParams: {},
  },
  "pdf-merge": {
    domain: "pdf",
    label: "Merge PDFs",
    description: "Combine multiple PDFs into a single document.",
    defaultParams: {},
  },
  "pdf-rotate": {
    domain: "pdf",
    label: "Rotate Pages",
    description: "Rotate all pages clockwise by 90°, 180°, or 270°.",
    defaultParams: { degrees: 90 },
  },
  "pdf-watermark": {
    domain: "pdf",
    label: "Add Watermark",
    description: "Add a diagonal translucent watermark to every page.",
    defaultParams: { text: "CONFIDENTIAL", opacity: 0.25 },
  },
  "pdf-page-numbers": {
    domain: "pdf",
    label: "Add Page Numbers",
    description: "Stamp centered page numbers at the bottom of each page.",
    defaultParams: { fontSize: 10 },
  },
  "pdf-rewrite": {
    domain: "pdf",
    label: "Optimize / Strip Metadata",
    description: "Rewrite PDF structure and strip author/title metadata.",
    defaultParams: {},
  },
  "txt-trim": {
    domain: "text",
    label: "Trim Whitespace",
    description: "Trim leading/trailing spaces on every line and drop blank lines.",
    defaultParams: { dropEmpty: true },
  },
  "txt-case": {
    domain: "text",
    label: "Change Case",
    description: "Convert text to lower, upper, or Title Case.",
    defaultParams: { mode: "lower" },
  },
  "txt-sort": {
    domain: "text",
    label: "Sort Lines",
    description: "Sort lines alphabetically (A–Z or Z–A).",
    defaultParams: { direction: "asc" },
  },
  "txt-dedupe": {
    domain: "text",
    label: "Remove Duplicates",
    description: "Remove duplicate lines while keeping order.",
    defaultParams: {},
  },
  "txt-replace": {
    domain: "text",
    label: "Find & Replace",
    description: "Replace matching text across the input.",
    defaultParams: { find: "", replace: "" },
  },
  "txt-slugify": {
    domain: "text",
    label: "Slugify",
    description: "Turn text into a clean URL-friendly slug.",
    defaultParams: {},
  },
};

export const BUILTIN_PRESETS: PipelinePreset[] = [
  {
    id: "builtin-web-image",
    name: "Web Image Prep",
    description: "Convert HEIC → Resize 1600px → Compress → WebP",
    domain: "image",
    builtIn: true,
    steps: [
      { id: "s1", type: "img-heic-convert", params: { quality: 0.9 } },
      { id: "s2", type: "img-resize", params: { maxWidth: 1600 } },
      { id: "s3", type: "img-compress", params: { quality: 75 } },
      { id: "s4", type: "img-convert", params: { format: "image/webp" } },
    ],
  },
  {
    id: "builtin-photo-pdf",
    name: "Photos → Watermarked PDF",
    description: "Resize 1400px → Watermark → Pack into PDF",
    domain: "image",
    builtIn: true,
    steps: [
      { id: "s1", type: "img-resize", params: { maxWidth: 1400 } },
      { id: "s2", type: "img-watermark", params: { text: "© MultiTool", opacity: 0.4 } },
      { id: "s3", type: "img-to-pdf", params: {} },
    ],
  },
  {
    id: "builtin-legal-pdf",
    name: "Clean & Number PDF",
    description: "Merge → Watermark → Page Numbers → Strip Metadata",
    domain: "pdf",
    builtIn: true,
    steps: [
      { id: "s1", type: "pdf-merge", params: {} },
      { id: "s2", type: "pdf-watermark", params: { text: "CONFIDENTIAL", opacity: 0.2 } },
      { id: "s3", type: "pdf-page-numbers", params: { fontSize: 10 } },
      { id: "s4", type: "pdf-rewrite", params: {} },
    ],
  },
  {
    id: "builtin-clean-list",
    name: "Clean & Sort Line List",
    description: "Trim → Lowercase → Deduplicate → Sort A–Z",
    domain: "text",
    builtIn: true,
    steps: [
      { id: "s1", type: "txt-trim", params: { dropEmpty: true } },
      { id: "s2", type: "txt-case", params: { mode: "lower" } },
      { id: "s3", type: "txt-dedupe", params: {} },
      { id: "s4", type: "txt-sort", params: { direction: "asc" } },
    ],
  },
];

function extForMime(mime: string): string {
  if (mime === "image/webp") return "webp";
  if (mime === "image/png") return "png";
  return "jpg";
}

function replaceExt(name: string, ext: string): string {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? `${name.slice(0, dot)}.${ext}` : `${name}.${ext}`;
}

async function blobToCanvas(blob: Blob): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(blob);
  const canvas = document.createElement("canvas");
  canvas.width = bmp.width;
  canvas.height = bmp.height;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(bmp, 0, 0);
  if (typeof bmp.close === "function") bmp.close();
  return canvas;
}

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality = 0.92): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Canvas export failed"))),
      mime,
      quality
    );
  });
}

async function runImageStep(
  item: { blob: Blob; filename: string },
  step: PipelineStep
): Promise<{ blob: Blob; filename: string }> {
  switch (step.type) {
    case "img-heic-convert": {
      const lower = item.filename.toLowerCase();
      if (!lower.endsWith(".heic") && !lower.endsWith(".heif") && !item.blob.type.includes("heic")) {
        return item;
      }
      const heic2any = (await import("heic2any")).default;
      const converted = await heic2any({
        blob: item.blob,
        toType: "image/jpeg",
        quality: Number(step.params.quality) || 0.9,
      });
      const blob = Array.isArray(converted) ? converted[0] : converted;
      return { blob, filename: replaceExt(item.filename, "jpg") };
    }
    case "img-resize": {
      const maxWidth = Math.max(64, Number(step.params.maxWidth) || 1600);
      const canvas = await blobToCanvas(item.blob);
      if (canvas.width <= maxWidth && canvas.height <= maxWidth) return item;
      const scale = maxWidth / Math.max(canvas.width, canvas.height);
      const out = document.createElement("canvas");
      out.width = Math.round(canvas.width * scale);
      out.height = Math.round(canvas.height * scale);
      out.getContext("2d")!.drawImage(canvas, 0, 0, out.width, out.height);
      const mime = item.blob.type || "image/jpeg";
      return { blob: await canvasToBlob(out, mime, 0.92), filename: item.filename };
    }
    case "img-compress": {
      const q = Math.min(1, Math.max(0.1, (Number(step.params.quality) || 75) / 100));
      const f = new File([item.blob], item.filename, { type: item.blob.type || "image/jpeg" });
      const out = await imageCompression(f, {
        maxSizeMB: 10,
        maxWidthOrHeight: 4096,
        useWebWorker: true,
        initialQuality: q,
      });
      return { blob: out, filename: item.filename };
    }
    case "img-convert": {
      const format = String(step.params.format || "image/webp");
      const canvas = await blobToCanvas(item.blob);
      const out = await canvasToBlob(canvas, format, 0.92);
      return { blob: out, filename: replaceExt(item.filename, extForMime(format)) };
    }
    case "img-grayscale": {
      const canvas = await blobToCanvas(item.blob);
      const ctx = canvas.getContext("2d")!;
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const d = imgData.data;
      for (let i = 0; i < d.length; i += 4) {
        const g = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        d[i] = d[i + 1] = d[i + 2] = g;
      }
      ctx.putImageData(imgData, 0, 0);
      return { blob: await canvasToBlob(canvas, item.blob.type || "image/png", 0.92), filename: item.filename };
    }
    case "img-rotate": {
      const deg = ((Number(step.params.degrees) || 90) % 360 + 360) % 360;
      const canvas = await blobToCanvas(item.blob);
      const out = document.createElement("canvas");
      const swap = deg === 90 || deg === 270;
      out.width = swap ? canvas.height : canvas.width;
      out.height = swap ? canvas.width : canvas.height;
      const ctx = out.getContext("2d")!;
      ctx.translate(out.width / 2, out.height / 2);
      ctx.rotate((deg * Math.PI) / 180);
      ctx.drawImage(canvas, -canvas.width / 2, -canvas.height / 2);
      return { blob: await canvasToBlob(out, item.blob.type || "image/png", 0.92), filename: item.filename };
    }
    case "img-watermark": {
      const text = String(step.params.text || "© MultiTool");
      const opacity = Math.min(1, Math.max(0.05, Number(step.params.opacity) || 0.5));
      const canvas = await blobToCanvas(item.blob);
      const ctx = canvas.getContext("2d")!;
      const fontSize = Math.max(16, Math.round(Math.min(canvas.width, canvas.height) * 0.045));
      ctx.font = `bold ${fontSize}px sans-serif`;
      ctx.textAlign = "right";
      ctx.textBaseline = "bottom";
      ctx.globalAlpha = opacity;
      ctx.fillStyle = "#000000";
      ctx.fillText(text, canvas.width - fontSize * 0.6 + 1, canvas.height - fontSize * 0.5 + 1);
      ctx.fillStyle = "#ffffff";
      ctx.fillText(text, canvas.width - fontSize * 0.6, canvas.height - fontSize * 0.5);
      return { blob: await canvasToBlob(canvas, item.blob.type || "image/jpeg", 0.92), filename: item.filename };
    }
    default:
      return item;
  }
}

export async function runImagePipeline(
  files: File[],
  steps: PipelineStep[],
  onProgress: (pct: number, label: string) => void
): Promise<PipelineResultItem[]> {
  const hasPackToPdf = steps.some((s) => s.type === "img-to-pdf");
  const perFileSteps = steps.filter((s) => s.type !== "img-to-pdf");
  const totalOps = files.length * perFileSteps.length + (hasPackToPdf ? 1 : 0);
  let done = 0;

  const working: { blob: Blob; filename: string; originalSize: number }[] = [];
  for (const f of files) {
    let cur = { blob: f as Blob, filename: f.name };
    for (const step of perFileSteps) {
      onProgress(
        Math.round((done / Math.max(1, totalOps)) * 100),
        `${STEP_CATALOG[step.type].label}: ${f.name}`
      );
      cur = await runImageStep(cur, step);
      done++;
    }
    working.push({ ...cur, originalSize: f.size });
  }

  if (hasPackToPdf) {
    onProgress(Math.round((done / Math.max(1, totalOps)) * 100), "Packing images into PDF...");
    const pdfDoc = await PDFDocument.create();
    for (const w of working) {
      const bytes = await w.blob.arrayBuffer();
      let img;
      if (w.blob.type === "image/png" || w.filename.toLowerCase().endsWith(".png")) {
        img = await pdfDoc.embedPng(bytes);
      } else {
        // Ensure JPEG if WebP/other
        let jpegBytes = bytes;
        if (w.blob.type !== "image/jpeg" && !w.filename.toLowerCase().endsWith(".jpg") && !w.filename.toLowerCase().endsWith(".jpeg")) {
          const canvas = await blobToCanvas(w.blob);
          const jpgBlob = await canvasToBlob(canvas, "image/jpeg", 0.92);
          jpegBytes = await jpgBlob.arrayBuffer();
        }
        img = await pdfDoc.embedJpg(jpegBytes);
      }
      const { width, height } = img.scale(1);
      const page = pdfDoc.addPage([width, height]);
      page.drawImage(img, { x: 0, y: 0, width, height });
    }
    const out = await pdfDoc.save();
    onProgress(100, "Done");
    return [
      {
        filename: "pipeline-images.pdf",
        blob: new Blob([out as BlobPart], { type: "application/pdf" }),
        originalSize: files.reduce((s, f) => s + f.size, 0),
        outputSize: out.length,
      },
    ];
  }

  onProgress(100, "Done");
  return working.map((w) => ({
    filename: w.filename,
    blob: w.blob,
    originalSize: w.originalSize,
    outputSize: w.blob.size,
  }));
}

export async function runPdfPipeline(
  files: File[],
  steps: PipelineStep[],
  onProgress: (pct: number, label: string) => void
): Promise<PipelineResultItem[]> {
  const hasMerge = steps.some((s) => s.type === "pdf-merge");
  const rest = steps.filter((s) => s.type !== "pdf-merge");

  let docs: { name: string; bytes: Uint8Array; originalSize: number }[] = [];
  if (hasMerge && files.length > 1) {
    onProgress(10, `Merging ${files.length} PDFs...`);
    const merged = await PDFDocument.create();
    for (const f of files) {
      const src = await PDFDocument.load(await f.arrayBuffer());
      const pages = await merged.copyPages(src, src.getPageIndices());
      pages.forEach((p) => merged.addPage(p));
    }
    docs = [
      {
        name: "merged-pipeline.pdf",
        bytes: await merged.save(),
        originalSize: files.reduce((s, f) => s + f.size, 0),
      },
    ];
  } else {
    for (const f of files) {
      docs.push({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()), originalSize: f.size });
    }
  }

  const totalOps = Math.max(1, docs.length * rest.length);
  let done = 0;

  for (const d of docs) {
    const pdfDoc = await PDFDocument.load(d.bytes);
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);

    for (const step of rest) {
      onProgress(
        Math.round((done / totalOps) * 100),
        `${STEP_CATALOG[step.type].label}: ${d.name}`
      );
      const pages = pdfDoc.getPages();
      if (step.type === "pdf-rotate") {
        const deg = Number(step.params.degrees) || 90;
        pages.forEach((p) => p.setRotation(degrees((p.getRotation().angle + deg) % 360)));
      } else if (step.type === "pdf-watermark") {
        const text = String(step.params.text || "CONFIDENTIAL");
        const opacity = Math.min(1, Math.max(0.05, Number(step.params.opacity) || 0.25));
        pages.forEach((p) => {
          const { width, height } = p.getSize();
          const fontSize = Math.max(24, Math.min(width, height) * 0.08);
          p.drawText(text, {
            x: width * 0.18,
            y: height * 0.4,
            size: fontSize,
            font,
            color: rgb(0.5, 0.5, 0.5),
            opacity,
            rotate: degrees(35),
          });
        });
      } else if (step.type === "pdf-page-numbers") {
        const fontSize = Math.max(7, Number(step.params.fontSize) || 10);
        pages.forEach((p, idx) => {
          const { width } = p.getSize();
          const label = `${idx + 1} / ${pages.length}`;
          const tw = font.widthOfTextAtSize(label, fontSize);
          p.drawText(label, {
            x: (width - tw) / 2,
            y: 18,
            size: fontSize,
            font,
            color: rgb(0.25, 0.25, 0.25),
          });
        });
      } else if (step.type === "pdf-rewrite") {
        pdfDoc.setTitle("");
        pdfDoc.setAuthor("");
        pdfDoc.setSubject("");
        pdfDoc.setKeywords([]);
        pdfDoc.setCreator("");
        pdfDoc.setProducer("");
      }
      done++;
    }
    d.bytes = await pdfDoc.save();
  }

  onProgress(100, "Done");
  return docs.map((d) => ({
    filename: d.name.startsWith("merged-") ? d.name : `pipeline-${d.name}`,
    blob: new Blob([d.bytes as BlobPart], { type: "application/pdf" }),
    originalSize: d.originalSize,
    outputSize: d.bytes.length,
  }));
}

export function runTextPipeline(input: string, steps: PipelineStep[]): string {
  let out = input;
  for (const step of steps) {
    switch (step.type) {
      case "txt-trim": {
        const lines = out.split(/\r?\n/).map((l) => l.trim());
        out = (step.params.dropEmpty !== false ? lines.filter(Boolean) : lines).join("\n");
        break;
      }
      case "txt-case": {
        const mode = String(step.params.mode || "lower");
        if (mode === "upper") out = out.toUpperCase();
        else if (mode === "title") {
          out = out.replace(/\w\S*/g, (w) => w[0].toUpperCase() + w.slice(1).toLowerCase());
        } else out = out.toLowerCase();
        break;
      }
      case "txt-sort": {
        const lines = out.split(/\r?\n/).sort((a, b) => a.localeCompare(b));
        if (step.params.direction === "desc") lines.reverse();
        out = lines.join("\n");
        break;
      }
      case "txt-dedupe": {
        const seen = new Set<string>();
        out = out
          .split(/\r?\n/)
          .filter((l) => (seen.has(l) ? false : (seen.add(l), true)))
          .join("\n");
        break;
      }
      case "txt-replace": {
        const find = String(step.params.find || "");
        const replace = String(step.params.replace || "");
        if (find) out = out.split(find).join(replace);
        break;
      }
      case "txt-slugify": {
        out = out
          .toLowerCase()
          .trim()
          .replace(/[^\w\s-]/g, "")
          .replace(/[\s_-]+/g, "-")
          .replace(/^-+|-+$/g, "");
        break;
      }
    }
  }
  return out;
}
