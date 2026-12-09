import { loadPdfLib } from "@/lib/pdf";

export function supportsSampleFile(accept?: string): boolean {
  if (!accept) return false;
  const a = accept.toLowerCase();
  return (
    a.includes("pdf") ||
    a.includes("image") ||
    a.includes("png") ||
    a.includes("jpg") ||
    a.includes("jpeg") ||
    a.includes("webp") ||
    a.includes("svg") ||
    a.includes("json") ||
    a.includes("csv") ||
    a.includes("audio") ||
    a.includes("wav")
  );
}

async function createSamplePdf(): Promise<File> {
  const { PDFDocument, StandardFonts, rgb } = await loadPdfLib();
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const bodyFont = await doc.embedFont(StandardFonts.Helvetica);

  for (let i = 1; i <= 2; i++) {
    const page = doc.addPage([595, 842]);
    page.drawRectangle({ x: 40, y: 740, width: 515, height: 60, color: rgb(0.33, 0.33, 0.9) });
    page.drawText(`MultiTool Sample PDF — Page ${i}`, {
      x: 56,
      y: 763,
      size: 20,
      font,
      color: rgb(1, 1, 1),
    });
    page.drawText(
      "This sample PDF was generated locally in your browser to test PDF tools safely.",
      { x: 56, y: 690, size: 12, font: bodyFont, color: rgb(0.2, 0.2, 0.25) }
    );
  }

  const bytes = await doc.save();
  return new File([bytes as BlobPart], "sample-document.pdf", { type: "application/pdf" });
}

async function createSampleImage(): Promise<File> {
  const canvas = document.createElement("canvas");
  canvas.width = 800;
  canvas.height = 520;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");

  const grad = ctx.createLinearGradient(0, 0, 800, 520);
  grad.addColorStop(0, "#5555e6");
  grad.addColorStop(1, "#0d9488");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 800, 520);

  ctx.fillStyle = "rgba(255,255,255,0.16)";
  ctx.beginPath();
  ctx.arc(640, 140, 110, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 42px sans-serif";
  ctx.fillText("MultiTool Sample", 60, 240);
  ctx.font = "22px sans-serif";
  ctx.fillStyle = "rgba(255,255,255,0.88)";
  ctx.fillText("800 × 520 PNG · Generated locally", 60, 285);

  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/png"));
  if (!blob) throw new Error("Image encode failed");
  return new File([blob], "sample-image.png", { type: "image/png" });
}

function createSampleWav(): File {
  const sampleRate = 22050;
  const durationSec = 1;
  const numSamples = sampleRate * durationSec;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeStr(0, "RIFF");
  view.setUint32(4, 36 + numSamples * 2, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, numSamples * 2, true);

  for (let i = 0; i < numSamples; i++) {
    const sample = Math.sin((2 * Math.PI * 440 * i) / sampleRate) * 0.3;
    view.setInt16(44 + i * 2, Math.round(sample * 32767), true);
  }

  return new File([buffer], "sample-tone.wav", { type: "audio/wav" });
}

export async function generateSampleFile(accept?: string): Promise<File | null> {
  if (!accept) return null;
  const a = accept.toLowerCase();

  if (a.includes("pdf")) return createSamplePdf();
  if (a.includes("svg") && !a.includes("png") && !a.includes("jpg")) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" rx="28" fill="#5555e6"/><circle cx="100" cy="100" r="52" fill="#ffffff" opacity="0.9"/></svg>`;
    return new File([svg], "sample-graphic.svg", { type: "image/svg+xml" });
  }
  if (a.includes("image") || a.includes("png") || a.includes("jpg") || a.includes("jpeg") || a.includes("webp")) {
    return createSampleImage();
  }
  if (a.includes("json")) {
    return new File([JSON.stringify({ app: "MultiTool", local: true, tools: 100 }, null, 2)], "sample.json", {
      type: "application/json",
    });
  }
  if (a.includes("csv")) {
    return new File(["name,role,status\nAlice,Engineer,Active\nBob,Designer,Active\n"], "sample.csv", {
      type: "text/csv",
    });
  }
  if (a.includes("audio") || a.includes("wav")) {
    return createSampleWav();
  }
  return null;
}
