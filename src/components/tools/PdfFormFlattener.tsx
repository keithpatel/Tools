"use client";

import { useState, useCallback } from "react";
import { ToolLayout } from "@/components/ToolLayout";
import { DropZone } from "@/components/DropZone";
import { PDFDocument } from "pdf-lib";
import { Download, Plus, Trash2, Lock } from "lucide-react";

interface FieldSpec {
  id: string;
  type: "text" | "checkbox";
  name: string;
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export default function PdfFormFlattener() {
  const [mode, setMode] = useState<"flatten" | "create">("flatten");
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [fieldNames, setFieldNames] = useState<string[]>([]);
  const [fields, setFields] = useState<FieldSpec[]>([
    { id: "f1", type: "text", name: "FullName", page: 1, x: 50, y: 700, width: 220, height: 24 },
  ]);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const onFiles = useCallback(async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    setMessage(null);
    setError(null);
    try {
      const pdf = await PDFDocument.load(await f.arrayBuffer());
      setPageCount(pdf.getPageCount());
      const form = pdf.getForm();
      setFieldNames(form.getFields().map((fd) => fd.getName()));
    } catch {
      setError("Could not read PDF. Ensure it is not password-protected.");
    }
  }, []);

  const flattenPdf = async () => {
    if (!file) return;
    setError(null);
    setMessage(null);
    try {
      const pdf = await PDFDocument.load(await file.arrayBuffer());
      const form = pdf.getForm();
      const count = form.getFields().length;
      form.flatten();
      const bytes = await pdf.save();
      const blob = new Blob([bytes as BlobPart], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `flattened-${file.name}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage(`Flattened ${count} form field${count === 1 ? "" : "s"} and downloaded PDF.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to flatten PDF.");
    }
  };

  const buildFormPdf = async () => {
    setError(null);
    setMessage(null);
    try {
      const pdf = file ? await PDFDocument.load(await file.arrayBuffer()) : await PDFDocument.create();
      if (pdf.getPageCount() === 0) pdf.addPage([612, 792]);
      const form = pdf.getForm();
      const pages = pdf.getPages();

      for (const spec of fields) {
        const page = pages[Math.min(pages.length - 1, Math.max(0, spec.page - 1))];
        const safeName = spec.name.trim() || `field_${spec.id}`;
        if (spec.type === "text") {
          const tf = form.createTextField(safeName);
          tf.addToPage(page, { x: spec.x, y: spec.y, width: spec.width, height: spec.height });
        } else {
          const cb = form.createCheckBox(safeName);
          cb.addToPage(page, { x: spec.x, y: spec.y, width: 18, height: 18 });
        }
      }

      const bytes = await pdf.save();
      const blob = new Blob([bytes as BlobPart], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = file ? `fillable-${file.name}` : "fillable-form.pdf";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage(`Created PDF with ${fields.length} interactive form field${fields.length === 1 ? "" : "s"}.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to create fillable PDF.");
    }
  };

  return (
    <ToolLayout>
      <div className="space-y-4">
        <div className="inline-flex p-1 rounded-xl border border-border-soft bg-surface gap-1">
          <button
            type="button"
            onClick={() => setMode("flatten")}
            className={`px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${mode === "flatten" ? "bg-accent text-white" : "text-text-secondary"}`}
          >
            Flatten Existing Form
          </button>
          <button
            type="button"
            onClick={() => setMode("create")}
            className={`px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${mode === "create" ? "bg-accent text-white" : "text-text-secondary"}`}
          >
            Add Fillable Fields
          </button>
        </div>

        <DropZone
          onFiles={onFiles}
          accept=".pdf"
          label={
            mode === "flatten"
              ? "Drop a fillable PDF to lock & flatten all form fields"
              : "Optional: drop a PDF to add fields (or leave empty for a blank Letter PDF)"
          }
        />

        {file && (
          <p className="text-xs text-text-secondary">
            <span className="font-semibold text-text-primary">{file.name}</span> · {pageCount} page{pageCount === 1 ? "" : "s"} ·{" "}
            {fieldNames.length} existing form field{fieldNames.length === 1 ? "" : "s"}
          </p>
        )}

        {mode === "flatten" && file && (
          <button
            type="button"
            onClick={flattenPdf}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-accent text-white text-xs font-semibold hover:bg-brand-700 cursor-pointer"
          >
            <Lock className="w-4 h-4" /> Flatten &amp; Download PDF
          </button>
        )}

        {mode === "create" && (
          <div className="space-y-3">
            {fields.map((f) => (
              <div key={f.id} className="grid grid-cols-2 sm:grid-cols-6 gap-2 p-3 rounded-xl border border-border-soft bg-surface text-xs items-center">
                <select
                  value={f.type}
                  onChange={(e) => setFields(fields.map((x) => (x.id === f.id ? { ...x, type: e.target.value as "text" | "checkbox" } : x)))}
                  className="px-2 py-1.5 rounded border border-border bg-surface"
                >
                  <option value="text">Text Field</option>
                  <option value="checkbox">Checkbox</option>
                </select>
                <input
                  value={f.name}
                  onChange={(e) => setFields(fields.map((x) => (x.id === f.id ? { ...x, name: e.target.value } : x)))}
                  placeholder="Field name"
                  className="px-2 py-1.5 rounded border border-border bg-surface"
                />
                <input
                  type="number"
                  min={1}
                  value={f.page}
                  onChange={(e) => setFields(fields.map((x) => (x.id === f.id ? { ...x, page: Math.max(1, Number(e.target.value) || 1) } : x)))}
                  placeholder="Page"
                  title="Page number"
                  className="px-2 py-1.5 rounded border border-border bg-surface"
                />
                <input
                  type="number"
                  value={f.x}
                  onChange={(e) => setFields(fields.map((x) => (x.id === f.id ? { ...x, x: Number(e.target.value) || 0 } : x)))}
                  placeholder="X"
                  title="X coordinate (pts)"
                  className="px-2 py-1.5 rounded border border-border bg-surface"
                />
                <input
                  type="number"
                  value={f.y}
                  onChange={(e) => setFields(fields.map((x) => (x.id === f.id ? { ...x, y: Number(e.target.value) || 0 } : x)))}
                  placeholder="Y"
                  title="Y coordinate from bottom (pts)"
                  className="px-2 py-1.5 rounded border border-border bg-surface"
                />
                <button
                  type="button"
                  onClick={() => setFields(fields.filter((x) => x.id !== f.id))}
                  className="p-1.5 rounded hover:bg-error-soft text-error-text justify-self-end cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  setFields([
                    ...fields,
                    { id: `f-${Date.now()}`, type: "text", name: `Field_${fields.length + 1}`, page: 1, x: 50, y: Math.max(60, 700 - fields.length * 40), width: 220, height: 24 },
                  ])
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-border-soft bg-surface hover:bg-surface-hover text-xs font-medium cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Field
              </button>
              <button
                type="button"
                onClick={buildFormPdf}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-accent text-white text-xs font-semibold hover:bg-brand-700 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Generate Fillable PDF
              </button>
            </div>
          </div>
        )}

        {message && <p className="text-xs text-success font-medium">{message}</p>}
        {error && <p className="text-xs text-error-text">{error}</p>}
      </div>
    </ToolLayout>
  );
}
