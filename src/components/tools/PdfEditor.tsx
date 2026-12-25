"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import { DropZone } from "@/components/DropZone";
import { ResultPanel } from "@/components/ResultPanel";
import { Button } from "@/components/ui/Button";
import { useWorkflowStore } from "@/lib/useWorkflowStore";
import { useChainInput } from "@/components/ToolPageLayout";
import { loadPdfLib, loadPdfjs } from "@/lib/pdf";
import { PdfSignatureModal } from "./PdfSignatureModal";
import {
  Type,
  PenTool,
  Highlighter,
  Eraser,
  ImagePlus,
  Trash2,
  ChevronLeft,
  ChevronRight,
  RotateCw,
  FileText,
  MessageSquare,
  Square,
  Circle,
  Minus,
  ArrowUpRight,
  PenLine,
  Move,
  Undo2,
  Redo2,
  ZoomIn,
  ZoomOut,
  Copy,
  Stamp,
  FilePlus2,
  ArrowUp,
  ArrowDown,
  MousePointer,
  Bold,
  Italic,
  Save,
  Download,
} from "lucide-react";

type Tool =
  | "select"
  | "text"
  | "draw"
  | "shape"
  | "highlight"
  | "whiteout"
  | "image"
  | "note"
  | "sign"
  | "stamp";
type ShapeKind = "rect" | "ellipse" | "line" | "arrow";
type FontFamily = "Helvetica" | "Times" | "Courier";

interface Anno {
  id: string;
  pageId: string;
  kind: "text" | "drawing" | "highlight" | "whiteout" | "image" | "note" | "shape" | "signature" | "stamp";
  x: number;
  y: number;
  w: number;
  h: number;
  content?: string;
  size?: number;
  color?: string;
  fillColor?: string;
  opacity?: number;
  width?: number;
  shape?: ShapeKind;
  fontFamily?: FontFamily;
  bold?: boolean;
  italic?: boolean;
}

interface PageItem {
  id: string;
  sourceIndex: number;
  origPage: number;
  rotation: number;
  deleted: boolean;
  thumb: string;
  isBlank?: boolean;
}

interface Snapshot {
  pages: PageItem[];
  annos: Anno[];
}

const STAMP_PRESETS = ["APPROVED", "CONFIDENTIAL", "DRAFT", "PAID", "REVIEWED"] as const;
const HIGHLIGHT_COLORS = ["#facc15", "#4ade80", "#f472b6", "#60a5fa"] as const;

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  if (Number.isNaN(n)) return { r: 0.07, g: 0.07, b: 0.07 };
  return { r: ((n >> 16) & 255) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255 };
}

function makeBlankThumb(): string {
  const c = document.createElement("canvas");
  c.width = 120;
  c.height = 160;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, 120, 160);
    ctx.strokeStyle = "#e5e7eb";
    ctx.strokeRect(1, 1, 118, 158);
  }
  return c.toDataURL();
}

export default function PdfEditor() {
  const [file, setFile] = useState<File | null>(null);
  const [pages, setPages] = useState<PageItem[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [preview, setPreview] = useState("");
  const [annos, setAnnos] = useState<Anno[]>([]);
  const [selected, setSelected] = useState<string | null>(null);

  const [tool, setTool] = useState<Tool>("select");
  const [color, setColor] = useState("#111111");
  const [highlightColor, setHighlightColor] = useState<string>("#facc15");
  const [size, setSize] = useState(14);
  const [penWidth, setPenWidth] = useState(3);
  const [shapeKind, setShapeKind] = useState<ShapeKind>("rect");
  const [fontFamily, setFontFamily] = useState<FontFamily>("Helvetica");
  const [bold, setBold] = useState(false);
  const [italic, setItalic] = useState(false);
  const [stampText, setStampText] = useState<string>("APPROVED");
  const [zoom, setZoom] = useState(1);

  const [savedSig, setSavedSig] = useState<string | null>(null);
  const [sigModalOpen, setSigModalOpen] = useState(false);

  const [past, setPast] = useState<Snapshot[]>([]);
  const [future, setFuture] = useState<Snapshot[]>([]);

  const [draft, setDraft] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [pageWpt, setPageWpt] = useState(612);
  const [boxW, setBoxW] = useState(0);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [snapGuides, setSnapGuides] = useState<{ v: boolean; h: boolean }>({ v: false, h: false });

  const sourcesRef = useRef<ArrayBuffer[]>([]);
  const pdfDocsRef = useRef<Array<{ numPages: number; getPage: (n: number) => Promise<{ getViewport: (o: { scale: number }) => { width: number; height: number }; render: (o: { canvas: HTMLCanvasElement; viewport: unknown }) => { promise: Promise<void> } }> }>>([]);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const drawRef = useRef<HTMLCanvasElement | null>(null);
  const appendPdfRef = useRef<HTMLInputElement | null>(null);
  const drawing = useRef(false);
  const drawBounds = useRef<{ minX: number; minY: number; maxX: number; maxY: number } | null>(null);
  const dragRef = useRef<{ id: string; dx: number; dy: number; startX: number; startY: number; snapshot: Snapshot } | null>(null);
  const draftStart = useRef<{ x: number; y: number } | null>(null);
  const resizeRef = useRef<{ id: string; sx: number; sy: number; w: number; h: number; snapshot: Snapshot } | null>(null);
  const pagesAnnosRef = useRef<{ pages: PageItem[]; annos: Anno[] }>({ pages: [], annos: [] });
  pagesAnnosRef.current = { pages, annos };

  const { sendOutput } = useWorkflowStore();
  const chainInput = useChainInput();

  const currentPage = pages[currentIdx] ?? null;

  const commitHistory = useCallback(
    (nextPages: PageItem[], nextAnnos: Anno[]) => {
      setPast((p) => [...p.slice(-39), { pages, annos }]);
      setFuture([]);
      setPages(nextPages);
      setAnnos(nextAnnos);
    },
    [pages, annos]
  );

  const undo = useCallback(() => {
    setPast((p) => {
      if (p.length === 0) return p;
      const prev = p[p.length - 1];
      setFuture((f) => [{ pages, annos }, ...f.slice(0, 39)]);
      setPages(prev.pages);
      setAnnos(prev.annos);
      setSelected(null);
      return p.slice(0, -1);
    });
  }, [pages, annos]);

  const redo = useCallback(() => {
    setFuture((f) => {
      if (f.length === 0) return f;
      const next = f[0];
      setPast((p) => [...p.slice(-39), { pages, annos }]);
      setPages(next.pages);
      setAnnos(next.annos);
      setSelected(null);
      return f.slice(1);
    });
  }, [pages, annos]);

  const pagePoint = useCallback((e: React.MouseEvent): { x: number; y: number } => {
    const box = boxRef.current;
    if (!box) return { x: 0, y: 0 };
    const r = box.getBoundingClientRect();
    return {
      x: Math.min(100, Math.max(0, ((e.clientX - r.left) / r.width) * 100)),
      y: Math.min(100, Math.max(0, ((e.clientY - r.top) / r.height) * 100)),
    };
  }, []);

  const renderPageItem = useCallback(async (pgItem: PageItem | undefined, zoomScale = 1) => {
    if (!pgItem) return;
    if (pgItem.isBlank) {
      setPageWpt(595.28);
      const c = document.createElement("canvas");
      c.width = Math.round(595 * zoomScale);
      c.height = Math.round(842 * zoomScale);
      const ctx = c.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, c.width, c.height);
      }
      setPreview(c.toDataURL());
      return;
    }

    const doc = pdfDocsRef.current[pgItem.sourceIndex];
    if (!doc) return;
    const page = await doc.getPage(pgItem.origPage);
    const vp = page.getViewport({ scale: 1.0 });
    setPageWpt(vp.width);
    const baseScale = Math.min(1.6, 680 / vp.width) * zoomScale;
    const svp = page.getViewport({ scale: baseScale });
    const canvas = document.createElement("canvas");
    canvas.width = Math.floor(svp.width);
    canvas.height = Math.floor(svp.height);
    await page.render({ canvas, viewport: svp }).promise;
    setPreview(canvas.toDataURL());
  }, []);

  const loadPdfBytes = useCallback(async (bytes: ArrayBuffer, sourceIndex: number): Promise<PageItem[]> => {
    const pdfjs = await loadPdfjs();
    const task = pdfjs.getDocument({ data: new Uint8Array(bytes.slice(0)) });
    const pdf = await task.promise;
    pdfDocsRef.current[sourceIndex] = pdf as unknown as (typeof pdfDocsRef.current)[number];

    const items: PageItem[] = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const p = await pdf.getPage(i);
      const vp = p.getViewport({ scale: 0.25 });
      const c = document.createElement("canvas");
      c.width = Math.floor(vp.width);
      c.height = Math.floor(vp.height);
      await p.render({ canvas: c, viewport: vp } as unknown as Parameters<typeof p.render>[0]).promise;
      items.push({
        id: `pg_${sourceIndex}_${i}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        sourceIndex,
        origPage: i,
        rotation: 0,
        deleted: false,
        thumb: c.toDataURL(),
      });
    }
    return items;
  }, []);

  const onFiles = useCallback(
    async (incoming: File[]) => {
      const f = incoming[0];
      if (!f) return;
      setFile(f);
      setLoading(true);
      setError(null);
      setAnnos([]);
      setPast([]);
      setFuture([]);
      setSelected(null);
      setHasUnsavedChanges(false);
      setLastSavedAt(null);
      setResultUrl((prev) => {
        if (prev?.startsWith("blob:")) URL.revokeObjectURL(prev);
        return null;
      });
      setCurrentIdx(0);
      try {
        const bytes = await f.arrayBuffer();
        sourcesRef.current = [bytes];
        pdfDocsRef.current = [];
        const items = await loadPdfBytes(bytes, 0);
        setPages(items);
        await renderPageItem(items[0], zoom);
      } catch {
        setError("Could not open this PDF. It may be encrypted or corrupted.");
      } finally {
        setLoading(false);
      }
    },
    [loadPdfBytes, renderPageItem, zoom]
  );

  // Auto-load PDF from workflow chain input
  useEffect(() => {
    if (!chainInput || !("data" in chainInput) || chainInput.type !== "pdf") return;
    const d = chainInput.data;
    if (d instanceof File) {
      void onFiles([d]);
    } else if (d instanceof Blob) {
      void onFiles([new File([d], chainInput.filename || "document.pdf", { type: "application/pdf" })]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-render current page when index or zoom changes
  useEffect(() => {
    if (pages[currentIdx]) {
      void renderPageItem(pages[currentIdx], zoom);
    }
  }, [currentIdx, zoom, pages, renderPageItem]);

  // Cleanup resultUrl on unmount
  useEffect(() => {
    return () => {
      if (resultUrl?.startsWith("blob:")) URL.revokeObjectURL(resultUrl);
    };
  }, [resultUrl]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditing =
        target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        if (isEditing) return;
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        if (isEditing) return;
        e.preventDefault();
        redo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "d" && selected && !isEditing) {
        e.preventDefault();
        const item = annos.find((a) => a.id === selected);
        if (item) {
          const dup: Anno = {
            ...item,
            id: `${item.kind}_${Date.now()}`,
            x: Math.min(90, item.x + 3),
            y: Math.min(90, item.y + 3),
          };
          commitHistory(pages, [...annos, dup]);
          setSelected(dup.id);
        }
        return;
      }
      if (e.key === "Escape") {
        setSelected(null);
        setTool("select");
        return;
      }
      if ((e.key === "Delete" || e.key === "Backspace") && selected && !isEditing) {
        e.preventDefault();
        commitHistory(
          pages,
          annos.filter((x) => x.id !== selected)
        );
        setSelected(null);
        return;
      }
      if (selected && !isEditing && ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) {
        e.preventDefault();
        const step = e.shiftKey ? 2 : 0.5;
        const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
        const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
        setAnnos((prev) =>
          prev.map((a) =>
            a.id === selected
              ? { ...a, x: Math.min(96, Math.max(0, a.x + dx)), y: Math.min(96, Math.max(0, a.y + dy)) }
              : a
          )
        );
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo, selected, annos, pages, commitHistory]);

  // Page management helpers
  const rotatePage = (idx: number) => {
    const next = pages.map((pg, i) => (i === idx ? { ...pg, rotation: (pg.rotation + 90) % 360 } : pg));
    commitHistory(next, annos);
  };

  const toggleDeletePage = (idx: number) => {
    const next = pages.map((pg, i) => (i === idx ? { ...pg, deleted: !pg.deleted } : pg));
    commitHistory(next, annos);
  };

  const movePage = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= pages.length) return;
    const next = [...pages];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    commitHistory(next, annos);
    if (currentIdx === idx) setCurrentIdx(target);
  };

  const duplicatePage = (idx: number) => {
    const src = pages[idx];
    if (!src) return;
    const copyId = `pg_dup_${Date.now()}`;
    const copyPage: PageItem = { ...src, id: copyId, deleted: false };
    const nextPages = [...pages];
    nextPages.splice(idx + 1, 0, copyPage);
    const clonedAnnos = annos
      .filter((a) => a.pageId === src.id)
      .map((a) => ({ ...a, id: `${a.id}_dup_${Math.random().toString(36).slice(2, 6)}`, pageId: copyId }));
    commitHistory(nextPages, [...annos, ...clonedAnnos]);
    setCurrentIdx(idx + 1);
  };

  const insertBlankPage = () => {
    const blank: PageItem = {
      id: `pg_blank_${Date.now()}`,
      sourceIndex: -1,
      origPage: -1,
      rotation: 0,
      deleted: false,
      thumb: makeBlankThumb(),
      isBlank: true,
    };
    const next = [...pages];
    next.splice(currentIdx + 1, 0, blank);
    commitHistory(next, annos);
    setCurrentIdx(currentIdx + 1);
  };

  const onAppendPdf = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setLoading(true);
    try {
      const bytes = await f.arrayBuffer();
      const newIdx = sourcesRef.current.length;
      sourcesRef.current.push(bytes);
      const newItems = await loadPdfBytes(bytes, newIdx);
      commitHistory([...pages, ...newItems], annos);
    } catch {
      setError("Could not append that PDF.");
    } finally {
      setLoading(false);
    }
  };

  // Click-to-place for text/highlight/whiteout/note/sign/stamp
  const onBoxClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!currentPage) return;
    if (tool === "select") {
      setSelected(null);
      return;
    }
    if (tool === "draw" || tool === "image" || tool === "shape") return;

    const { x, y } = pagePoint(e);
    const id = `${tool}_${Date.now()}`;
    let newAnno: Anno | null = null;

    if (tool === "text") {
      newAnno = {
        id,
        pageId: currentPage.id,
        kind: "text",
        x,
        y,
        w: 34,
        h: 8,
        content: "Type here",
        size,
        color,
        fontFamily,
        bold,
        italic,
      };
    } else if (tool === "highlight") {
      newAnno = {
        id,
        pageId: currentPage.id,
        kind: "highlight",
        x,
        y,
        w: 30,
        h: 4.5,
        color: highlightColor,
        opacity: 0.45,
      };
    } else if (tool === "whiteout") {
      newAnno = { id, pageId: currentPage.id, kind: "whiteout", x, y, w: 30, h: 5 };
    } else if (tool === "note") {
      newAnno = { id, pageId: currentPage.id, kind: "note", x, y, w: 26, h: 15, content: "" };
    } else if (tool === "stamp") {
      const label = stampText === "DATE" ? new Date().toISOString().slice(0, 10) : stampText;
      newAnno = {
        id,
        pageId: currentPage.id,
        kind: "stamp",
        x,
        y,
        w: 24,
        h: 6.5,
        content: label,
        color: color === "#111111" ? "#be185d" : color,
      };
    } else if (tool === "sign") {
      if (!savedSig) {
        setSigModalOpen(true);
        return;
      }
      newAnno = {
        id,
        pageId: currentPage.id,
        kind: "signature",
        x,
        y,
        w: 28,
        h: 10,
        content: savedSig,
      };
    }

    if (newAnno) {
      commitHistory(pages, [...annos, newAnno]);
      setSelected(id);
      setTool("select");
    }
  };

  // Drag-to-draw for shapes
  const onShapeDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (tool !== "shape") return;
    const p = pagePoint(e);
    draftStart.current = p;
    setDraft({ x: p.x, y: p.y, w: 0, h: 0 });
    e.preventDefault();
  };
  const onShapeMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!draftStart.current) return;
    const p = pagePoint(e);
    const s = draftStart.current;
    setDraft({ x: Math.min(s.x, p.x), y: Math.min(s.y, p.y), w: Math.abs(p.x - s.x), h: Math.abs(p.y - s.y) });
  };
  const onShapeUp = (e: React.MouseEvent<HTMLDivElement>) => {
    const s = draftStart.current;
    draftStart.current = null;
    setDraft(null);
    if (!s || tool !== "shape" || !currentPage) return;
    const p = pagePoint(e);
    const x = Math.min(s.x, p.x);
    const y = Math.min(s.y, p.y);
    const w = Math.abs(p.x - s.x);
    const h = Math.abs(p.y - s.y);
    if (w < 1 || h < 1) return;
    const id = `shape_${Date.now()}`;
    commitHistory(pages, [
      ...annos,
      { id, pageId: currentPage.id, kind: "shape", shape: shapeKind, x, y, w, h, color, width: penWidth },
    ]);
    setSelected(id);
    setTool("select");
  };

  const onImageFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f || !currentPage) return;
    const rd = new FileReader();
    rd.onload = () => {
      const url = rd.result as string;
      const id = `image_${Date.now()}`;
      commitHistory(pages, [
        ...annos,
        { id, pageId: currentPage.id, kind: "image", x: 25, y: 30, w: 32, h: 22, content: url },
      ]);
      setSelected(id);
      setTool("select");
    };
    rd.readAsDataURL(f);
  };

  // Drag & resize annotations (works anytime, with pointer/touch + undo support)
  const onAnnoDown = (e: React.PointerEvent, id: string, forceDrag = false) => {
    if (tool === "draw" && !forceDrag) return;
    const box = boxRef.current;
    if (!box) return;
    const r = box.getBoundingClientRect();
    const a = annos.find((x) => x.id === id);
    if (!a) return;
    const px = ((e.clientX - r.left) / r.width) * 100;
    const py = ((e.clientY - r.top) / r.height) * 100;
    dragRef.current = {
      id,
      dx: px - a.x,
      dy: py - a.y,
      startX: a.x,
      startY: a.y,
      snapshot: { pages, annos },
    };
    setSelected(id);
    if (forceDrag) e.preventDefault();
    e.stopPropagation();
  };

  useEffect(() => {
    const move = (e: PointerEvent) => {
      if (!dragRef.current || !boxRef.current) return;
      const r = boxRef.current.getBoundingClientRect();
      const px = ((e.clientX - r.left) / r.width) * 100;
      const py = ((e.clientY - r.top) / r.height) * 100;
      const { id, dx, dy } = dragRef.current;
      let snapV = false;
      let snapH = false;
      setAnnos((prev) =>
        prev.map((a) => {
          if (a.id !== id) return a;
          let nextX = Math.min(96, Math.max(0, px - dx));
          let nextY = Math.min(96, Math.max(0, py - dy));
          if (Math.abs(nextX + a.w / 2 - 50) < 1.2) {
            nextX = 50 - a.w / 2;
            snapV = true;
          }
          if (Math.abs(nextY + a.h / 2 - 50) < 1.2) {
            nextY = 50 - a.h / 2;
            snapH = true;
          }
          return { ...a, x: nextX, y: nextY };
        })
      );
      setSnapGuides((prev) => (prev.v === snapV && prev.h === snapH ? prev : { v: snapV, h: snapH }));
    };
    const up = () => {
      const dr = dragRef.current;
      dragRef.current = null;
      setSnapGuides({ v: false, h: false });
      if (!dr) return;
      const current = pagesAnnosRef.current.annos.find((a) => a.id === dr.id);
      if (current && (Math.abs(current.x - dr.startX) > 0.05 || Math.abs(current.y - dr.startY) > 0.05)) {
        setPast((p) => [...p.slice(-39), dr.snapshot]);
        setFuture([]);
      }
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, []);

  const startResize = (e: React.PointerEvent, id: string) => {
    const a = annos.find((x) => x.id === id);
    const box = boxRef.current;
    if (!a || !box) return;
    e.stopPropagation();
    e.preventDefault();
    const r = box.getBoundingClientRect();
    resizeRef.current = {
      id,
      sx: ((e.clientX - r.left) / r.width) * 100,
      sy: ((e.clientY - r.top) / r.height) * 100,
      w: a.w,
      h: a.h,
      snapshot: { pages, annos },
    };
    setSelected(id);
  };

  useEffect(() => {
    const move = (e: PointerEvent) => {
      const rz = resizeRef.current;
      const box = boxRef.current;
      if (!rz || !box) return;
      const r = box.getBoundingClientRect();
      const px = ((e.clientX - r.left) / r.width) * 100;
      const py = ((e.clientY - r.top) / r.height) * 100;
      setAnnos((prev) =>
        prev.map((a) =>
          a.id === rz.id
            ? {
                ...a,
                w: Math.max(5, Math.min(100 - a.x, rz.w + (px - rz.sx))),
                h: Math.max(3, Math.min(100 - a.y, rz.h + (py - rz.sy))),
              }
            : a
        )
      );
    };
    const up = () => {
      const rz = resizeRef.current;
      resizeRef.current = null;
      if (!rz) return;
      const current = pagesAnnosRef.current.annos.find((a) => a.id === rz.id);
      if (current && (Math.abs(current.w - rz.w) > 0.05 || Math.abs(current.h - rz.h) > 0.05)) {
        setPast((p) => [...p.slice(-39), rz.snapshot]);
        setFuture([]);
      }
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, []);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width;
      if (w) setBoxW(w);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [preview]);

  useEffect(() => {
    if (annos.length > 0 || past.length > 0) {
      setHasUnsavedChanges(true);
    }
  }, [annos, pages, past.length]);

  // Warn before closing or refreshing tab with unsaved PDF edits
  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [hasUnsavedChanges]);

  // Auto-committing freehand drawing with tight crop
  const drawPos = (e: React.MouseEvent | React.TouchEvent) => {
    const c = drawRef.current;
    if (!c) return { x: 0, y: 0 };
    const r = c.getBoundingClientRect();
    const cx = "touches" in e ? e.touches[0].clientX : (e as React.MouseEvent).clientX;
    const cy = "touches" in e ? e.touches[0].clientY : (e as React.MouseEvent).clientY;
    return { x: ((cx - r.left) / r.width) * c.width, y: ((cy - r.top) / r.height) * c.height };
  };

  const startDraw = (e: React.MouseEvent | React.TouchEvent) => {
    if (tool !== "draw") return;
    drawing.current = true;
    const c = drawRef.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    const { x, y } = drawPos(e);
    drawBounds.current = { minX: x, minY: y, maxX: x, maxY: y };
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.strokeStyle = color;
    ctx.lineWidth = penWidth * 2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    e.preventDefault();
  };

  const moveDraw = (e: React.MouseEvent | React.TouchEvent) => {
    if (!drawing.current || tool !== "draw") return;
    const ctx = drawRef.current?.getContext("2d");
    if (!ctx) return;
    const { x, y } = drawPos(e);
    if (drawBounds.current) {
      drawBounds.current.minX = Math.min(drawBounds.current.minX, x);
      drawBounds.current.minY = Math.min(drawBounds.current.minY, y);
      drawBounds.current.maxX = Math.max(drawBounds.current.maxX, x);
      drawBounds.current.maxY = Math.max(drawBounds.current.maxY, y);
    }
    ctx.lineTo(x, y);
    ctx.stroke();
    e.preventDefault();
  };

  const endDraw = () => {
    if (!drawing.current) return;
    drawing.current = false;
    const c = drawRef.current;
    const b = drawBounds.current;
    drawBounds.current = null;
    if (!c || !b || !currentPage) return;

    const pad = penWidth * 2 + 4;
    const sx = Math.max(0, Math.floor(b.minX - pad));
    const sy = Math.max(0, Math.floor(b.minY - pad));
    const sw = Math.min(c.width - sx, Math.ceil(b.maxX - b.minX + pad * 2));
    const sh = Math.min(c.height - sy, Math.ceil(b.maxY - b.minY + pad * 2));

    if (sw < 4 || sh < 4) {
      c.getContext("2d")?.clearRect(0, 0, c.width, c.height);
      return;
    }

    const crop = document.createElement("canvas");
    crop.width = sw;
    crop.height = sh;
    crop.getContext("2d")?.drawImage(c, sx, sy, sw, sh, 0, 0, sw, sh);
    const dataUrl = crop.toDataURL("image/png");
    c.getContext("2d")?.clearRect(0, 0, c.width, c.height);

    const id = `drawing_${Date.now()}`;
    commitHistory(pages, [
      ...annos,
      {
        id,
        pageId: currentPage.id,
        kind: "drawing",
        x: (sx / c.width) * 100,
        y: (sy / c.height) * 100,
        w: (sw / c.width) * 100,
        h: (sh / c.height) * 100,
        content: dataUrl,
        width: penWidth,
      },
    ]);
    setSelected(id);
  };

  const exportPdf = async () => {
    if (!file) return;
    setExporting(true);
    setError(null);
    try {
      const { PDFDocument, rgb, StandardFonts, degrees } = await loadPdfLib();
      const loadedSources = await Promise.all(sourcesRef.current.map((buf) => PDFDocument.load(buf)));
      const out = await PDFDocument.create();

      const fontMap = {
        Helvetica: {
          regular: await out.embedFont(StandardFonts.Helvetica),
          bold: await out.embedFont(StandardFonts.HelveticaBold),
          italic: await out.embedFont(StandardFonts.HelveticaOblique),
          boldItalic: await out.embedFont(StandardFonts.HelveticaBoldOblique),
        },
        Times: {
          regular: await out.embedFont(StandardFonts.TimesRoman),
          bold: await out.embedFont(StandardFonts.TimesRomanBold),
          italic: await out.embedFont(StandardFonts.TimesRomanItalic),
          boldItalic: await out.embedFont(StandardFonts.TimesRomanBoldItalic),
        },
        Courier: {
          regular: await out.embedFont(StandardFonts.Courier),
          bold: await out.embedFont(StandardFonts.CourierBold),
          italic: await out.embedFont(StandardFonts.CourierOblique),
          boldItalic: await out.embedFont(StandardFonts.CourierBoldOblique),
        },
      };

      const kept = pages.filter((p) => !p.deleted);
      if (!kept.length) throw new Error("All pages deleted — restore at least one page.");

      const pageIdToOutIndex = new Map<string, number>();

      for (let i = 0; i < kept.length; i++) {
        const k = kept[i];
        if (k.isBlank) {
          const pg = out.addPage([595.28, 841.89]);
          if (k.rotation) pg.setRotation(degrees(k.rotation));
        } else {
          const srcDoc = loadedSources[k.sourceIndex];
          const [copied] = await out.copyPages(srcDoc, [k.origPage - 1]);
          if (k.rotation) copied.setRotation(degrees(k.rotation));
          out.addPage(copied);
        }
        pageIdToOutIndex.set(k.id, i);
      }

      const wrapText = (text: string, font: typeof fontMap.Helvetica.regular, fontSize: number, maxW: number) => {
        const result: string[] = [];
        for (const para of text.split(/\r?\n/)) {
          const words = para.split(" ");
          let cur = "";
          for (const word of words) {
            const test = cur ? `${cur} ${word}` : word;
            if (font.widthOfTextAtSize(test, fontSize) > maxW && cur) {
              result.push(cur);
              cur = word;
            } else {
              cur = test;
            }
          }
          result.push(cur);
        }
        return result;
      };

      for (const a of annos) {
        const ni = pageIdToOutIndex.get(a.pageId);
        if (ni === undefined) continue;
        const pg = out.getPage(ni);
        const W = pg.getWidth();
        const H = pg.getHeight();
        const px = (a.x / 100) * W;
        const pw = (a.w / 100) * W;
        const ph = (a.h / 100) * H;
        const py = H - (a.y / 100) * H - ph;

        if (a.kind === "text" && a.content) {
          const c = hexToRgb(a.color || "#111111");
          const fs = a.size || 14;
          const fam = fontMap[a.fontFamily || "Helvetica"];
          const font =
            a.bold && a.italic ? fam.boldItalic : a.bold ? fam.bold : a.italic ? fam.italic : fam.regular;
          const lines = wrapText(a.content, font, fs, Math.max(20, pw - 4));
          const top = H - (a.y / 100) * H;
          lines.forEach((line, idx) => {
            const lineY = top - fs - idx * (fs * 1.25);
            if (lineY > 0) {
              pg.drawText(line, { x: px + 2, y: lineY, size: fs, font, color: rgb(c.r, c.g, c.b) });
            }
          });
        } else if (a.kind === "highlight") {
          const c = hexToRgb(a.color || "#facc15");
          pg.drawRectangle({ x: px, y: py, width: pw, height: ph, color: rgb(c.r, c.g, c.b), opacity: a.opacity ?? 0.45 });
        } else if (a.kind === "whiteout") {
          pg.drawRectangle({ x: px, y: py, width: pw, height: ph, color: rgb(1, 1, 1), opacity: 1 });
        } else if (a.kind === "note") {
          pg.drawRectangle({
            x: px,
            y: py,
            width: pw,
            height: ph,
            color: rgb(0.996, 0.953, 0.78),
            borderColor: rgb(0.85, 0.68, 0.1),
            borderWidth: 0.8,
          });
          if (a.content) {
            const lines = wrapText(a.content, fontMap.Helvetica.regular, 8, Math.max(20, pw - 8));
            lines.slice(0, 8).forEach((line, idx) => {
              pg.drawText(line, { x: px + 4, y: py + ph - 12 - idx * 10, size: 8, font: fontMap.Helvetica.regular, color: rgb(0.32, 0.22, 0) });
            });
          }
        } else if (a.kind === "stamp" && a.content) {
          const c = hexToRgb(a.color || "#be185d");
          pg.drawRectangle({
            x: px,
            y: py,
            width: pw,
            height: ph,
            borderColor: rgb(c.r, c.g, c.b),
            borderWidth: 2,
          });
          const fs = Math.max(9, Math.min(18, ph * 0.52));
          pg.drawText(a.content, {
            x: px + 6,
            y: py + (ph - fs) / 2 + 2,
            size: fs,
            font: fontMap.Helvetica.bold,
            color: rgb(c.r, c.g, c.b),
          });
        } else if (a.kind === "shape") {
          const c = hexToRgb(a.color || "#111111");
          const stroke = rgb(c.r, c.g, c.b);
          const t = a.width || 2;
          if (a.shape === "line" || a.shape === "arrow") {
            const x1 = px;
            const y1 = py + ph;
            const x2 = px + pw;
            const y2 = py;
            pg.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness: t, color: stroke });
            if (a.shape === "arrow") {
              const angle = Math.atan2(y2 - y1, x2 - x1);
              const headLen = Math.max(8, t * 4);
              pg.drawLine({
                start: { x: x2, y: y2 },
                end: { x: x2 - headLen * Math.cos(angle - Math.PI / 6), y: y2 - headLen * Math.sin(angle - Math.PI / 6) },
                thickness: t,
                color: stroke,
              });
              pg.drawLine({
                start: { x: x2, y: y2 },
                end: { x: x2 - headLen * Math.cos(angle + Math.PI / 6), y: y2 - headLen * Math.sin(angle + Math.PI / 6) },
                thickness: t,
                color: stroke,
              });
            }
          } else if (a.shape === "ellipse") {
            pg.drawEllipse({
              x: px + pw / 2,
              y: py + ph / 2,
              xScale: pw / 2,
              yScale: ph / 2,
              borderColor: stroke,
              borderWidth: t,
            });
          } else {
            pg.drawRectangle({ x: px, y: py, width: pw, height: ph, borderColor: stroke, borderWidth: t });
          }
        } else if ((a.kind === "image" || a.kind === "drawing" || a.kind === "signature") && a.content) {
          const bytes = await fetch(a.content).then((r) => r.arrayBuffer());
          let img;
          try {
            img = await out.embedPng(bytes);
          } catch {
            img = await out.embedJpg(bytes);
          }
          pg.drawImage(img, { x: px, y: py, width: pw, height: ph });
        }
      }

      const bytes = await out.save();
      const blob = new Blob([bytes as unknown as BlobPart], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      setResultUrl((prev) => {
        if (prev?.startsWith("blob:")) URL.revokeObjectURL(prev);
        return url;
      });
      setHasUnsavedChanges(false);
      setLastSavedAt(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }));
      sendOutput({
        type: "pdf",
        data: blob,
        filename: file.name.replace(/\.pdf$/i, "") + "-edited.pdf",
        sourceToolSlug: "pdf-editor",
        createdAt: Date.now(),
      });
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Export failed.");
    } finally {
      setExporting(false);
    }
  };

  const download = () => {
    if (!resultUrl || !file) return;
    const a = document.createElement("a");
    a.href = resultUrl;
    a.download = file.name.replace(/\.pdf$/i, "") + "-edited.pdf";
    a.click();
  };

  const selectedAnno = annos.find((a) => a.id === selected) ?? null;
  const updateSelected = (patch: Partial<Anno>) => {
    if (!selected) return;
    setAnnos((prev) => prev.map((a) => (a.id === selected ? { ...a, ...patch } : a)));
  };

  const pxPerPt = boxW > 0 && pageWpt > 0 ? boxW / pageWpt : 0.8;
  const curAnnos = currentPage ? annos.filter((a) => a.pageId === currentPage.id) : [];

  const toolItems: { id: Tool; label: string; icon: React.ReactNode }[] = [
    { id: "select", label: "Select", icon: <MousePointer className="w-3.5 h-3.5" /> },
    { id: "text", label: "Text", icon: <Type className="w-3.5 h-3.5" /> },
    { id: "draw", label: "Draw", icon: <PenTool className="w-3.5 h-3.5" /> },
    { id: "shape", label: "Shape", icon: <Square className="w-3.5 h-3.5" /> },
    { id: "highlight", label: "Highlight", icon: <Highlighter className="w-3.5 h-3.5" /> },
    { id: "whiteout", label: "Whiteout", icon: <Eraser className="w-3.5 h-3.5" /> },
    { id: "note", label: "Comment", icon: <MessageSquare className="w-3.5 h-3.5" /> },
    { id: "stamp", label: "Stamp", icon: <Stamp className="w-3.5 h-3.5" /> },
    { id: "sign", label: "Sign", icon: <PenLine className="w-3.5 h-3.5" /> },
  ];

  return (
    <div>
      {!file ? (
        <DropZone onFiles={onFiles} accept="application/pdf,.pdf" label="Drop a PDF here to start editing" />
      ) : (
        <div className="space-y-3">
          {/* Top Document Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-2xl border border-border-soft bg-surface">
            <div className="flex items-center gap-2.5 min-w-0">
              <FileText className="w-5 h-5 text-accent shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-semibold truncate">{file.name}</p>
                <p className="text-xs text-text-secondary">
                  {pages.filter((p) => !p.deleted).length}/{pages.length} pages · {annos.length} edits
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={undo}
                disabled={past.length === 0}
                title="Undo (Ctrl+Z)"
                className="p-2 rounded-lg border border-border-soft hover:bg-surface-hover disabled:opacity-35 cursor-pointer"
                aria-label="Undo"
              >
                <Undo2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={redo}
                disabled={future.length === 0}
                title="Redo (Ctrl+Y)"
                className="p-2 rounded-lg border border-border-soft hover:bg-surface-hover disabled:opacity-35 cursor-pointer"
                aria-label="Redo"
              >
                <Redo2 className="w-4 h-4" />
              </button>

              <span className="w-px h-5 bg-border-soft mx-0.5" />

              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.25).toFixed(2))))}
                disabled={zoom <= 0.75}
                className="p-2 rounded-lg border border-border-soft hover:bg-surface-hover disabled:opacity-35 cursor-pointer"
                aria-label="Zoom out"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <span className="text-xs font-semibold w-12 text-center">{Math.round(zoom * 100)}%</span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(2, Number((z + 0.25).toFixed(2))))}
                disabled={zoom >= 2}
                className="p-2 rounded-lg border border-border-soft hover:bg-surface-hover disabled:opacity-35 cursor-pointer"
                aria-label="Zoom in"
              >
                <ZoomIn className="w-4 h-4" />
              </button>

              <span className="w-px h-5 bg-border-soft mx-0.5" />

              {lastSavedAt && !hasUnsavedChanges && (
                <span className="hidden sm:inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-medium bg-success-soft text-success-text border border-success-border">
                  Saved {lastSavedAt}
                </span>
              )}
              {hasUnsavedChanges && (
                <span className="hidden sm:inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-medium bg-warning-soft text-warning-text border border-warning-border">
                  Unsaved edits
                </span>
              )}

              {!resultUrl || hasUnsavedChanges ? (
                <button
                  type="button"
                  onClick={exportPdf}
                  disabled={exporting || loading}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-brand-600 text-white hover:bg-brand-700 text-xs font-semibold transition-colors disabled:opacity-45 cursor-pointer shadow-xs"
                  title="Save current edits to PDF"
                >
                  <Save className="w-3.5 h-3.5" />
                  {exporting ? "Saving..." : resultUrl ? "Save changes" : "Save"}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={download}
                  disabled={exporting}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-brand-600 text-white hover:bg-brand-700 text-xs font-semibold transition-colors disabled:opacity-40 cursor-pointer shadow-xs"
                  title="Download saved PDF"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  if (resultUrl?.startsWith("blob:")) URL.revokeObjectURL(resultUrl);
                  setFile(null);
                  setPages([]);
                  setAnnos([]);
                  setResultUrl(null);
                  setHasUnsavedChanges(false);
                  setLastSavedAt(null);
                }}
                className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-text-secondary hover:text-error-text hover:bg-error-soft cursor-pointer"
              >
                Change file
              </button>
            </div>
          </div>

          {/* Primary Editing Toolbar */}
          <div className="flex flex-wrap items-center gap-1.5 p-2 rounded-2xl border border-border-soft bg-surface">
            {toolItems.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTool(t.id);
                  if (t.id === "sign" && !savedSig) setSigModalOpen(true);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border min-h-[36px] transition-colors cursor-pointer ${
                  tool === t.id
                    ? "border-accent bg-accent/10 text-accent"
                    : "border-transparent text-text-secondary hover:bg-surface-hover hover:text-text-primary"
                }`}
              >
                {t.icon}
                {t.label}
              </button>
            ))}

            <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-text-secondary hover:bg-surface-hover hover:text-text-primary cursor-pointer min-h-[36px]">
              <ImagePlus className="w-3.5 h-3.5" />
              Image
              <input type="file" accept="image/*" onChange={onImageFile} className="hidden" />
            </label>

            <span className="w-px h-6 bg-border-soft mx-1" />

            <input
              type="color"
              value={selectedAnno?.color || color}
              onChange={(e) => {
                setColor(e.target.value);
                if (selectedAnno) updateSelected({ color: e.target.value });
              }}
              className="w-8 h-8 rounded-lg cursor-pointer border border-border-soft"
              title="Color"
            />

            {(tool === "text" || selectedAnno?.kind === "text") && (
              <div className="flex flex-wrap items-center gap-1.5">
                <select
                  value={selectedAnno?.fontFamily || fontFamily}
                  onChange={(e) => {
                    const val = e.target.value as FontFamily;
                    setFontFamily(val);
                    if (selectedAnno?.kind === "text") updateSelected({ fontFamily: val });
                  }}
                  className="px-2 py-1.5 rounded-lg border border-border-soft bg-surface text-xs"
                >
                  <option value="Helvetica">Helvetica</option>
                  <option value="Times">Times</option>
                  <option value="Courier">Courier</option>
                </select>
                <input
                  type="number"
                  min={8}
                  max={72}
                  value={selectedAnno?.size || size}
                  onChange={(e) => {
                    const val = Number(e.target.value) || 14;
                    setSize(val);
                    if (selectedAnno?.kind === "text") updateSelected({ size: val });
                  }}
                  className="w-14 px-2 py-1.5 border border-border-soft rounded-lg bg-surface text-xs"
                  title="Font size"
                />
                <button
                  type="button"
                  onClick={() => {
                    const next = !(selectedAnno?.bold ?? bold);
                    setBold(next);
                    if (selectedAnno?.kind === "text") updateSelected({ bold: next });
                  }}
                  className={`p-1.5 rounded-lg border cursor-pointer ${(selectedAnno?.bold ?? bold) ? "border-accent bg-accent/10 text-accent" : "border-border-soft text-text-secondary"}`}
                  aria-label="Bold"
                >
                  <Bold className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = !(selectedAnno?.italic ?? italic);
                    setItalic(next);
                    if (selectedAnno?.kind === "text") updateSelected({ italic: next });
                  }}
                  className={`p-1.5 rounded-lg border cursor-pointer ${(selectedAnno?.italic ?? italic) ? "border-accent bg-accent/10 text-accent" : "border-border-soft text-text-secondary"}`}
                  aria-label="Italic"
                >
                  <Italic className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {(tool === "draw" || tool === "shape") && (
              <label className="text-xs text-text-secondary flex items-center gap-1.5">
                Stroke
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={penWidth}
                  onChange={(e) => setPenWidth(Number(e.target.value) || 3)}
                  className="w-14 px-2 py-1 border border-border-soft rounded-lg bg-surface text-xs"
                />
              </label>
            )}

            {selected && (
              <div className="flex items-center gap-1 ml-auto">
                <button
                  type="button"
                  onClick={() => {
                    const item = annos.find((a) => a.id === selected);
                    if (!item) return;
                    const dup: Anno = {
                      ...item,
                      id: `${item.kind}_${Date.now()}`,
                      x: Math.min(90, item.x + 3),
                      y: Math.min(90, item.y + 3),
                    };
                    commitHistory(pages, [...annos, dup]);
                    setSelected(dup.id);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-text-secondary hover:bg-surface-hover cursor-pointer"
                  title="Duplicate (Ctrl+D)"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Duplicate
                </button>
                <button
                  type="button"
                  onClick={() => {
                    commitHistory(
                      pages,
                      annos.filter((x) => x.id !== selected)
                    );
                    setSelected(null);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-error-text hover:bg-error-soft cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              </div>
            )}
          </div>

          {/* Contextual Sub-Bar */}
          {tool === "shape" && (
            <div className="flex flex-wrap items-center gap-1.5 px-3 py-2 rounded-xl bg-surface border border-border-soft">
              <span className="text-xs text-text-secondary mr-1">Shape:</span>
              {(
                [
                  { id: "rect" as ShapeKind, label: "Rectangle", icon: <Square className="w-3.5 h-3.5" /> },
                  { id: "ellipse" as ShapeKind, label: "Ellipse", icon: <Circle className="w-3.5 h-3.5" /> },
                  { id: "line" as ShapeKind, label: "Line", icon: <Minus className="w-3.5 h-3.5" /> },
                  { id: "arrow" as ShapeKind, label: "Arrow", icon: <ArrowUpRight className="w-3.5 h-3.5" /> },
                ]
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setShapeKind(s.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${
                    shapeKind === s.id ? "border-accent bg-accent/10 text-accent" : "border-transparent text-text-secondary hover:bg-surface-hover"
                  }`}
                >
                  {s.icon}
                  {s.label}
                </button>
              ))}
            </div>
          )}

          {tool === "highlight" && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-surface border border-border-soft text-xs text-text-secondary">
              <span>Highlight color:</span>
              {HIGHLIGHT_COLORS.map((hc) => (
                <button
                  key={hc}
                  type="button"
                  onClick={() => setHighlightColor(hc)}
                  className={`w-6 h-6 rounded-full border-2 cursor-pointer ${highlightColor === hc ? "border-accent scale-110" : "border-transparent"}`}
                  style={{ backgroundColor: hc }}
                  aria-label={`Highlight ${hc}`}
                />
              ))}
              <span className="ml-2">Click anywhere on the page to place highlight.</span>
            </div>
          )}

          {tool === "stamp" && (
            <div className="flex flex-wrap items-center gap-1.5 px-3 py-2 rounded-xl bg-surface border border-border-soft">
              <span className="text-xs text-text-secondary mr-1">Stamp:</span>
              {[...STAMP_PRESETS, "DATE"].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStampText(st)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold tracking-wider border cursor-pointer ${
                    stampText === st ? "border-accent bg-accent/10 text-accent" : "border-border-soft text-text-secondary hover:text-text-primary"
                  }`}
                >
                  {st === "DATE" ? "Today's Date" : st}
                </button>
              ))}
              <span className="text-xs text-text-secondary ml-2">Click page to stamp.</span>
            </div>
          )}

          {tool === "sign" && (
            <div className="flex flex-wrap items-center gap-2 px-3 py-2 rounded-xl bg-surface border border-border-soft text-xs">
              {savedSig ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={savedSig} alt="Saved signature" className="h-8 bg-white rounded border border-border-soft px-2" />
                  <span className="text-text-secondary">Click anywhere on the page to place your signature.</span>
                  <button
                    type="button"
                    onClick={() => setSigModalOpen(true)}
                    className="ml-auto px-3 py-1.5 rounded-lg border border-border-soft hover:bg-surface-hover font-medium cursor-pointer"
                  >
                    Change Signature
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setSigModalOpen(true)}
                  className="px-3 py-1.5 rounded-lg bg-accent text-white font-semibold cursor-pointer"
                >
                  Create Signature
                </button>
              )}
            </div>
          )}

          {/* Main Editor Grid: Page Rail + Canvas */}
          <div className="grid md:grid-cols-[150px_1fr] gap-4">
            {/* Page Management Rail */}
            <div className="flex md:flex-col gap-2 overflow-x-auto md:overflow-y-auto md:max-h-[680px] order-2 md:order-1 p-1">
              <div className="hidden md:flex flex-col gap-1.5 mb-1">
                <button
                  type="button"
                  onClick={insertBlankPage}
                  className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border border-border-soft bg-surface hover:border-accent/40 hover:text-accent text-xs font-medium cursor-pointer"
                >
                  <FilePlus2 className="w-3.5 h-3.5" />
                  Blank Page
                </button>
                <button
                  type="button"
                  onClick={() => appendPdfRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border border-border-soft bg-surface hover:border-accent/40 hover:text-accent text-xs font-medium cursor-pointer"
                >
                  <FilePlus2 className="w-3.5 h-3.5" />
                  Append PDF
                </button>
                <input ref={appendPdfRef} type="file" accept="application/pdf,.pdf" onChange={onAppendPdf} className="hidden" />
              </div>

              {pages.map((p, i) => (
                <div
                  key={p.id}
                  className={`relative shrink-0 rounded-xl border overflow-hidden bg-surface transition-all ${
                    i === currentIdx ? "border-accent ring-2 ring-accent/20" : "border-border-soft"
                  } ${p.deleted ? "opacity-40 grayscale" : ""}`}
                >
                  <button type="button" onClick={() => setCurrentIdx(i)} className="block w-24 md:w-full cursor-pointer">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={p.thumb}
                      alt={`Page ${i + 1}`}
                      className="w-full h-auto block"
                      style={{ transform: `rotate(${p.rotation}deg)` }}
                    />
                  </button>
                  <div className="flex items-center justify-between px-1.5 py-1 bg-surface border-t border-border-soft text-[10px]">
                    <span className="font-semibold">{p.deleted ? "del" : `#${i + 1}`}</span>
                    <span className="flex items-center gap-0.5">
                      <button type="button" onClick={() => movePage(i, -1)} disabled={i === 0} title="Move up" className="p-0.5 hover:text-accent disabled:opacity-30 cursor-pointer">
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button type="button" onClick={() => movePage(i, 1)} disabled={i === pages.length - 1} title="Move down" className="p-0.5 hover:text-accent disabled:opacity-30 cursor-pointer">
                        <ArrowDown className="w-3 h-3" />
                      </button>
                      <button type="button" onClick={() => rotatePage(i)} title="Rotate 90°" className="p-0.5 hover:text-accent cursor-pointer">
                        <RotateCw className="w-3 h-3" />
                      </button>
                      <button type="button" onClick={() => duplicatePage(i)} title="Duplicate page" className="p-0.5 hover:text-accent cursor-pointer">
                        <Copy className="w-3 h-3" />
                      </button>
                      <button type="button" onClick={() => toggleDeletePage(i)} title="Delete/restore" className="p-0.5 hover:text-error-text cursor-pointer">
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Canvas Workspace */}
            <div className="order-1 md:order-2 min-w-0">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={currentIdx <= 0}
                    onClick={() => setCurrentIdx((c) => Math.max(0, c - 1))}
                    className="w-9 h-9 flex items-center justify-center rounded-lg border border-border-soft disabled:opacity-30 cursor-pointer"
                    aria-label="Previous page"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="text-xs font-medium px-2">
                    Page {currentIdx + 1} / {pages.length}
                    {currentPage?.deleted ? " (deleted)" : ""}
                  </span>
                  <button
                    type="button"
                    disabled={currentIdx >= pages.length - 1}
                    onClick={() => setCurrentIdx((c) => Math.min(pages.length - 1, c + 1))}
                    className="w-9 h-9 flex items-center justify-center rounded-lg border border-border-soft disabled:opacity-30 cursor-pointer"
                    aria-label="Next page"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex gap-1.5">
                  <Button size="sm" variant="secondary" onClick={() => rotatePage(currentIdx)}>
                    Rotate
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => toggleDeletePage(currentIdx)}>
                    {currentPage?.deleted ? "Restore" : "Delete"}
                  </Button>
                </div>
              </div>

              <div className="flex justify-center p-3 sm:p-5 bg-surface-hover/50 border border-border-soft rounded-2xl overflow-auto max-h-[720px]">
                <div
                  ref={boxRef}
                  onClick={onBoxClick}
                  onMouseDown={onShapeDown}
                  onMouseMove={onShapeMove}
                  onMouseUp={onShapeUp}
                  className={`relative shadow-xl border border-border rounded-lg bg-white overflow-hidden select-none shrink-0 ${
                    tool !== "select" && tool !== "draw" ? "cursor-crosshair" : ""
                  }`}
                  style={{ width: "fit-content" }}
                >
                  {preview && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={preview}
                      alt={`Page ${currentIdx + 1}`}
                      className="block w-auto pointer-events-none"
                      style={{
                        maxHeight: `${Math.round(640 * zoom)}px`,
                        transform: `rotate(${currentPage?.rotation || 0}deg)`,
                      }}
                      draggable={false}
                    />
                  )}

                  {draft && (
                    <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                      {shapeKind === "ellipse" ? (
                        <ellipse cx={draft.x + draft.w / 2} cy={draft.y + draft.h / 2} rx={draft.w / 2} ry={draft.h / 2} fill="none" stroke={color} strokeWidth={penWidth} vectorEffect="non-scaling-stroke" />
                      ) : shapeKind === "line" || shapeKind === "arrow" ? (
                        <line x1={draft.x} y1={draft.y} x2={draft.x + draft.w} y2={draft.y + draft.h} stroke={color} strokeWidth={penWidth} vectorEffect="non-scaling-stroke" />
                      ) : (
                        <rect x={draft.x} y={draft.y} width={draft.w} height={draft.h} fill="none" stroke={color} strokeWidth={penWidth} vectorEffect="non-scaling-stroke" />
                      )}
                    </svg>
                  )}

                  {tool === "draw" && (
                    <canvas
                      ref={drawRef}
                      width={900}
                      height={1150}
                      onMouseDown={startDraw}
                      onMouseMove={moveDraw}
                      onMouseUp={endDraw}
                      onMouseLeave={endDraw}
                      onTouchStart={startDraw}
                      onTouchMove={moveDraw}
                      onTouchEnd={endDraw}
                      className="absolute inset-0 w-full h-full cursor-crosshair touch-none z-20"
                    />
                  )}

                  {snapGuides.v && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute top-0 bottom-0 left-1/2 -translate-x-px w-px bg-brand-500/80 z-30"
                    />
                  )}
                  {snapGuides.h && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute left-0 right-0 top-1/2 -translate-y-px h-px bg-brand-500/80 z-30"
                    />
                  )}

                  {curAnnos.map((a) => (
                    <div
                      key={a.id}
                      onPointerDown={(e) => onAnnoDown(e, a.id)}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelected(a.id);
                      }}
                      className={`group/anno absolute touch-none ${tool === "draw" ? "pointer-events-none" : "cursor-move"} ${
                        selected === a.id
                          ? "ring-2 ring-accent rounded z-10"
                          : "hover:ring-1 hover:ring-accent/50 rounded"
                      }`}
                      style={{
                        left: `${a.x}%`,
                        top: `${a.y}%`,
                        width: `${a.w}%`,
                        height: `${a.h}%`,
                        background:
                          a.kind === "highlight"
                            ? a.color || "rgba(250,204,21,0.45)"
                            : a.kind === "whiteout"
                              ? "#ffffff"
                              : undefined,
                        opacity: a.kind === "highlight" ? a.opacity ?? 0.45 : undefined,
                        border: a.kind === "whiteout" ? "1px dashed #cbd5e1" : undefined,
                      }}
                    >
                      {a.kind === "text" && (
                        <textarea
                          value={a.content || ""}
                          autoFocus={selected === a.id && a.content === "Type here"}
                          onFocus={(e) => {
                            setSelected(a.id);
                            if (e.target.value === "Type here") {
                              e.target.select();
                            }
                          }}
                          onChange={(e) => setAnnos((p) => p.map((x) => (x.id === a.id ? { ...x, content: e.target.value } : x)))}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelected(a.id);
                          }}
                          onPointerDown={(e) => {
                            setSelected(a.id);
                            e.stopPropagation();
                          }}
                          className="w-full h-full bg-transparent outline-none resize-none leading-snug cursor-text"
                          style={{
                            fontSize: `${(a.size || 14) * pxPerPt}px`,
                            fontFamily:
                              a.fontFamily === "Times"
                                ? "Times New Roman, serif"
                                : a.fontFamily === "Courier"
                                  ? "Courier New, monospace"
                                  : "Helvetica, Arial, sans-serif",
                            fontWeight: a.bold ? 700 : 400,
                            fontStyle: a.italic ? "italic" : "normal",
                            padding: `${2 * pxPerPt}px`,
                            color: a.color || "#111",
                          }}
                        />
                      )}

                      {a.kind === "note" && (
                        <div className="flex h-full w-full flex-col overflow-hidden rounded border border-yellow-300 bg-yellow-100 shadow-sm">
                          <div
                            onPointerDown={(e) => onAnnoDown(e, a.id, true)}
                            className="flex items-center gap-1 px-1.5 py-0.5 bg-yellow-200/80 border-b border-yellow-300 select-none cursor-move touch-none"
                          >
                            <Move className="w-2.5 h-2.5 text-yellow-800 shrink-0" aria-hidden="true" />
                            <span className="text-[9px] font-semibold uppercase tracking-wide text-yellow-900">Note</span>
                          </div>
                          <textarea
                            value={a.content || ""}
                            placeholder="Add a comment…"
                            onChange={(e) => setAnnos((p) => p.map((x) => (x.id === a.id ? { ...x, content: e.target.value } : x)))}
                            onFocus={() => setSelected(a.id)}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelected(a.id);
                            }}
                            onPointerDown={(e) => {
                              setSelected(a.id);
                              e.stopPropagation();
                            }}
                            className="flex-1 w-full resize-none bg-transparent p-1 text-[10px] leading-tight text-yellow-900 outline-none placeholder:text-yellow-700/60 cursor-text"
                          />
                        </div>
                      )}

                      {a.kind === "stamp" && a.content && (
                        <div
                          className="w-full h-full flex items-center justify-center font-bold tracking-wider uppercase rounded border-2 px-1.5 select-none"
                          style={{
                            borderColor: a.color || "#be185d",
                            color: a.color || "#be185d",
                            fontSize: `${Math.max(10, 13 * pxPerPt)}px`,
                          }}
                        >
                          {a.content}
                        </div>
                      )}

                      {a.kind === "shape" && (
                        <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                          {a.shape === "ellipse" ? (
                            <ellipse cx={50} cy={50} rx={48} ry={48} fill="none" stroke={a.color || "#111111"} strokeWidth={a.width || 2} vectorEffect="non-scaling-stroke" />
                          ) : a.shape === "line" ? (
                            <line x1={0} y1={0} x2={100} y2={100} stroke={a.color || "#111111"} strokeWidth={a.width || 2} vectorEffect="non-scaling-stroke" />
                          ) : a.shape === "arrow" ? (
                            <>
                              <line x1={0} y1={0} x2={96} y2={96} stroke={a.color || "#111111"} strokeWidth={a.width || 2} vectorEffect="non-scaling-stroke" />
                              <polyline points="82,96 96,96 96,82" fill="none" stroke={a.color || "#111111"} strokeWidth={a.width || 2} vectorEffect="non-scaling-stroke" />
                            </>
                          ) : (
                            <rect x={1} y={1} width={98} height={98} fill="none" stroke={a.color || "#111111"} strokeWidth={a.width || 2} vectorEffect="non-scaling-stroke" />
                          )}
                        </svg>
                      )}

                      {(a.kind === "image" || a.kind === "drawing" || a.kind === "signature") && a.content && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={a.content} alt="" className="w-full h-full object-contain pointer-events-none" draggable={false} />
                      )}

                      {selected === a.id && (
                        <>
                          <button
                            type="button"
                            onPointerDown={(e) => onAnnoDown(e, a.id, true)}
                            onClick={(e) => e.stopPropagation()}
                            className={`absolute ${
                              a.y < 7 ? "-bottom-7" : "-top-7"
                            } left-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-brand-600 text-white text-[10px] font-semibold shadow-md cursor-move touch-none select-none z-20 whitespace-nowrap`}
                            aria-label="Drag to move section"
                            title="Drag to move (or use Arrow keys)"
                          >
                            <Move className="w-3 h-3" aria-hidden="true" />
                            Move
                          </button>
                          <span
                            role="button"
                            aria-label="Resize"
                            title="Drag to resize"
                            onPointerDown={(e) => startResize(e, a.id)}
                            className="absolute -bottom-1.5 -right-1.5 w-4 h-4 rounded-sm bg-brand-600 border-2 border-white shadow cursor-nwse-resize touch-none"
                          />
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              commitHistory(
                                pages,
                                annos.filter((x) => x.id !== a.id)
                              );
                              setSelected(null);
                            }}
                            className="absolute -top-2.5 -right-2.5 w-6 h-6 rounded-full bg-red-600 text-white flex items-center justify-center shadow text-xs cursor-pointer"
                            aria-label="Remove annotation"
                          >
                            ×
                          </button>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <ResultPanel
            loading={exporting || loading}
            loadingLabel={loading ? "Opening PDF..." : "Saving PDF..."}
            error={error}
            onAction={!resultUrl || hasUnsavedChanges ? exportPdf : undefined}
            actionLabel={resultUrl ? `Save changes (${pages.filter((p) => !p.deleted).length} pages)` : `Save PDF (${pages.filter((p) => !p.deleted).length} pages)`}
            onDownload={resultUrl && !hasUnsavedChanges ? download : undefined}
            downloadLabel="Download saved PDF"
            sourceToolSlug="pdf-editor"
            outputType="pdf"
          >
            {resultUrl && (
              <p className={`text-sm font-semibold ${hasUnsavedChanges ? "text-warning-text" : "text-success-text"}`}>
                {hasUnsavedChanges
                  ? `Last saved at ${lastSavedAt} — you have newer unsaved edits. Save your changes to enable Download.`
                  : `PDF saved${lastSavedAt ? ` at ${lastSavedAt}` : ""} — ready to download.`}
              </p>
            )}
          </ResultPanel>
        </div>
      )}

      <PdfSignatureModal
        open={sigModalOpen}
        onClose={() => setSigModalOpen(false)}
        initialColor={color}
        onApply={(dataUrl) => {
          setSavedSig(dataUrl);
          setTool("sign");
        }}
      />
    </div>
  );
}
