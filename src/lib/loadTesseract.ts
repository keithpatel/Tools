export interface TesseractWord {
  text: string;
  bbox: { x0: number; y0: number; x1: number; y1: number };
}

export interface TesseractResult {
  data: {
    text: string;
    confidence: number;
    words?: TesseractWord[];
  };
}

export interface TesseractGlobal {
  recognize: (
    image: string | File | Blob | HTMLCanvasElement,
    lang: string,
    options?: {
      logger?: (m: { status: string; progress: number }) => void;
    }
  ) => Promise<TesseractResult>;
}

const TESSERACT_CDN = "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js";

let loadingPromise: Promise<TesseractGlobal> | null = null;

/**
 * Lazily loads Tesseract.js in the browser only when the user explicitly triggers OCR.
 * Images and PDFs are processed 100% locally — nothing is ever uploaded to any server.
 */
export function loadTesseract(): Promise<TesseractGlobal> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("OCR is only available in the browser."));
  }
  const existing = (window as unknown as { Tesseract?: TesseractGlobal }).Tesseract;
  if (existing) return Promise.resolve(existing);

  if (loadingPromise) return loadingPromise;

  loadingPromise = new Promise<TesseractGlobal>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = TESSERACT_CDN;
    script.async = true;
    script.crossOrigin = "anonymous";
    script.onload = () => {
      const api = (window as unknown as { Tesseract?: TesseractGlobal }).Tesseract;
      if (api) resolve(api);
      else reject(new Error("Tesseract.js loaded but API was unavailable."));
    };
    script.onerror = () => {
      loadingPromise = null;
      reject(new Error("Failed to load OCR engine. Check your internet connection or cache it in the Offline Pack Manager."));
    };
    document.head.appendChild(script);
  });

  return loadingPromise;
}
