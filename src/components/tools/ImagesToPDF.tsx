"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import { ToolLayout } from "@/components/ToolLayout";
import { DropZone } from "@/components/DropZone";
import { FilePreview } from "@/components/FilePreview";
import { ResultPanel } from "@/components/ResultPanel";
import { PDFDocument } from "pdf-lib";
import { useWorkflowStore } from "@/lib/useWorkflowStore";
import { useChainInput } from "@/components/ToolPageLayout";

export default function ImagesToPDF() {
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const [resultBlob, setResultBlob] = useState<Blob | null>(null);
  const [resultUrl, setResultUrl] = useState("");
  const dropzoneRef = useRef<HTMLDivElement>(null);
  const { sendOutput } = useWorkflowStore();
  const chainInput = useChainInput();

  const onFiles = useCallback((incoming: File[]) => {
    const images = incoming.filter(
      (f) =>
        f.type.startsWith("image/") ||
        /\.(png|jpe?g|webp|avif|gif|bmp|svg)$/i.test(f.name)
    );
    if (!images.length) return;
    const urls = images.map((f) => URL.createObjectURL(f));
    setFiles((prev) => [...prev, ...images]);
    setPreviews((prev) => [...prev, ...urls]);
  }, []);

  // Cleanup object URLs on unmount
  useEffect(() => {
    return () => {
      previews.forEach((u) => {
        if (u.startsWith("blob:")) URL.revokeObjectURL(u);
      });
      if (resultUrl.startsWith("blob:")) URL.revokeObjectURL(resultUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-load files from workflow chain input on mount
  useEffect(() => {
    if (!chainInput) return;
    if ("items" in chainInput) {
      const fileList = chainInput.items.map((item) =>
        item.data instanceof File ? item.data : new File([item.data], item.filename)
      );
      if (fileList.length > 0) onFiles(fileList);
    } else if (chainInput.type === "image" && chainInput.data) {
      const file = chainInput.data instanceof File ? chainInput.data : new File([chainInput.data], chainInput.filename);
      onFiles([file]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleReorder = useCallback((newFiles: File[], newPreviews: string[]) => {
    setFiles(newFiles);
    setPreviews(newPreviews);
  }, []);

  const remove = useCallback((i: number) => {
    setFiles((prev) => prev.filter((_, idx) => idx !== i));
    setPreviews((prev) => {
      const target = prev[i];
      if (target?.startsWith("blob:")) URL.revokeObjectURL(target);
      return prev.filter((_, idx) => idx !== i);
    });
  }, []);

  const toPngBytesViaCanvas = async (file: File): Promise<Uint8Array> => {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("Image decode failed"));
        img.src = url;
      });
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth || img.width;
      canvas.height = img.naturalHeight || img.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas context unavailable");
      ctx.drawImage(img, 0, 0);
      const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/png"));
      if (!blob) throw new Error("PNG encode failed");
      return new Uint8Array(await blob.arrayBuffer());
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  const createPdf = async () => {
    if (files.length === 0) return;
    setCreating(true);
    setError("");
    try {
      const pdfDoc = await PDFDocument.create();
      for (const file of files) {
        const mime = file.type.toLowerCase();
        const name = file.name.toLowerCase();
        const isPng = mime === "image/png" || name.endsWith(".png");
        const isJpg = mime === "image/jpeg" || mime === "image/jpg" || name.endsWith(".jpg") || name.endsWith(".jpeg");
        let img;
        if (isPng) {
          img = await pdfDoc.embedPng(new Uint8Array(await file.arrayBuffer()));
        } else if (isJpg) {
          img = await pdfDoc.embedJpg(new Uint8Array(await file.arrayBuffer()));
        } else {
          const pngBytes = await toPngBytesViaCanvas(file);
          img = await pdfDoc.embedPng(pngBytes);
        }
        const { width, height } = img.scale(1);
        const page = pdfDoc.addPage([width, height]);
        page.drawImage(img, { x: 0, y: 0, width, height });
      }
      const out = await pdfDoc.save();
      const blob = new Blob([out as BlobPart], { type: "application/pdf" });
      setResultBlob(blob);
      setResultUrl((prev) => {
        if (prev.startsWith("blob:")) URL.revokeObjectURL(prev);
        return URL.createObjectURL(blob);
      });
      sendOutput({ type: "pdf", data: blob, filename: "images.pdf", sourceToolSlug: "images-to-pdf", createdAt: Date.now() });
    } catch {
      setError("Failed to create PDF. Please check your images and try again.");
    } finally {
      setCreating(false);
    }
  };

  const download = () => {
    if (!resultUrl) return;
    const a = document.createElement("a");
    a.href = resultUrl;
    a.download = "images.pdf";
    a.click();
  };

  const reset = () => {
    previews.forEach((u) => {
      if (u.startsWith("blob:")) URL.revokeObjectURL(u);
    });
    if (resultUrl.startsWith("blob:")) URL.revokeObjectURL(resultUrl);
    setFiles([]);
    setPreviews([]);
    setResultBlob(null);
    setResultUrl("");
    setError("");
  };

  return (
    <ToolLayout title="" description="">
      <div ref={dropzoneRef}>
        <DropZone onFiles={onFiles} accept="image/*" multiple label="Drop images here or click to browse" enableCamera cameraLabel="Take a photo instead" />
      </div>

      {files.length > 0 && (
        <div className="mt-4">
          <FilePreview
            files={files}
            previews={previews}
            onReorder={handleReorder}
            onRemove={remove}
            maxFiles={20}
            maxSizeMB={10}
            acceptLabel="Supports PNG, JPG, WebP"
          />
        </div>
      )}

      <ResultPanel
        loading={creating}
        loadingLabel="Creating your PDF..."
        error={error}
        onAction={files.length > 0 && !resultBlob ? createPdf : undefined}
        actionLabel="Create PDF"
        onDownload={resultBlob ? download : undefined}
        downloadLabel="Download PDF"
        onReset={resultBlob ? reset : undefined}
        resetLabel="Start Over"
        sourceToolSlug="images-to-pdf"
        outputType="pdf"
      >
        {resultBlob && (
          <div className="text-sm text-text-secondary dark:text-text-secondary/70 space-y-1">
            <p className="font-medium text-text-primary">PDF created successfully</p>
            <p>{files.length} page{files.length !== 1 ? "s" : ""} &middot; {(resultBlob.size / 1024).toFixed(1)} KB</p>
          </div>
        )}
      </ResultPanel>
    </ToolLayout>
  );
}
