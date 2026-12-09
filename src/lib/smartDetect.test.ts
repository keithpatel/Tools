import { describe, it, expect } from "vitest";
import { detectTextFormat, inspectFile } from "./smartDetect";

describe("detectTextFormat", () => {
  it("detects valid JSON and suggests json-formatter first", () => {
    const res = detectTextFormat('{"hello": "world"}');
    expect(res.detectionBadge).toBe("JSON");
    expect(res.suggestions[0]?.slug).toBe("json-formatter");
  });

  it("detects JWT tokens and suggests jwt-decoder", () => {
    const res = detectTextFormat("eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0In0.signature");
    expect(res.detectionBadge).toBe("JWT");
    expect(res.suggestions[0]?.slug).toBe("jwt-decoder");
  });

  it("detects cron expressions", () => {
    const res = detectTextFormat("*/5 * * * *");
    expect(res.detectionBadge).toBe("Cron");
    expect(res.suggestions[0]?.slug).toBe("cron-explainer");
  });

  it("detects URLs", () => {
    const res = detectTextFormat("https://example.com/path?a=1");
    expect(res.detectionBadge).toBe("URL");
    expect(res.suggestions[0]?.slug).toBe("qr-code-generator");
  });

  it("detects CSV data", () => {
    const res = detectTextFormat("name,age\nAlice,30\nBob,25");
    expect(res.detectionBadge).toBe("CSV");
    expect(res.suggestions[0]?.slug).toBe("csv-viewer");
  });
});

describe("inspectFile magic bytes", () => {
  it("identifies PDF by %PDF- signature even without .pdf extension", async () => {
    const bytes = new TextEncoder().encode("%PDF-1.7\n1 0 obj\n<<>>\nendobj");
    const file = new File([bytes], "renamed.bin", { type: "application/octet-stream" });
    const info = await inspectFile(file);
    expect(info.category).toBe("pdf");
    expect(info.isEncryptedPdf).toBe(false);
  });

  it("identifies encrypted PDFs", async () => {
    const bytes = new TextEncoder().encode("%PDF-1.7\n1 0 obj\n<< /Encrypt 2 0 R >>\nendobj");
    const file = new File([bytes], "locked.pdf", { type: "application/pdf" });
    const info = await inspectFile(file);
    expect(info.category).toBe("pdf");
    expect(info.isEncryptedPdf).toBe(true);
  });

  it("identifies PNG by magic bytes", async () => {
    const pngSig = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
    const file = new File([pngSig], "image.dat");
    const info = await inspectFile(file);
    expect(info.category).toBe("image");
    expect(info.subFormat).toBe("png");
  });

  it("identifies JPEG by magic bytes", async () => {
    const jpgSig = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
    const file = new File([jpgSig], "photo.bin");
    const info = await inspectFile(file);
    expect(info.category).toBe("image");
    expect(info.subFormat).toBe("jpeg");
  });
});
