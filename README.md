# MultiTool

A free, fast, and privacy-first collection of **119 browser-based tools** across 8 categories. No uploads required — everything runs locally in your browser.

🌐 **Live Site:** [https://mahant-tools.vercel.app/](https://mahant-tools.vercel.app/)

## Platform Features

- 🔒 **100% Private** — All processing happens in your browser. Files never leave your device.
- 🔗 **Multi-Step Pipeline Builder** (`/pipeline`) — Chain 2–4 compatible Image, PDF, or Text tools, save custom presets in `localStorage`, track progress, and download outputs as a ZIP.
- ✨ **Smart File & Paste Detector** — Drop any file (PDF, image, HEIC, video, audio, ZIP, `.xlsx`) or press `Ctrl+V` (SQL, `.env`, JSON, YAML, XML, `.ics`, `.vtt`/`.srt`, Markdown tables, JWT, cron, URLs) to jump straight to the right tool.
- 📦 **Batch Processing Queue** — Process multiple files with per-file status, size savings, and one-click ZIP export.
- 📤 **Shareable Tool Presets** — Share safe tool settings via `#preset=` URL hashes (never user files).
- 📶 **Offline Pack Manager** (`/offline`) — Opt in to caching the app shell, PDF.js worker, and OCR runtime for airplane-mode use.
- 🔍 **Command Palette** (`Ctrl+K`), **Favorites**, **History**, **Dark Mode**, and **Responsive PWA**.

## Tool Categories (119 Total)

- **Image Tools (32)** — Compress, resize, convert (PNG/JPG/WebP/AVIF/BMP/ICO), HEIC converter, crop, rotate, watermark, EXIF viewer/stripper, color picker, palette extractor, collage, favicon, AI background remover, filters, passport photo, meme, splitter, sticker maker, compare slider, border/frame, image to GIF, SVG optimizer & converter, batch renamer, QR scanner, blur/pixelate, **OCR Image to Text**, **Screenshot Beautifier**, **DPI Print Calculator**.
- **PDF Tools (24)** — Merge, split, compress (single & batch), PDF to images, images to PDF, rotate, reorder, watermark, page numbers, extract text/images, protect/unlock, fill & sign, extract/remove pages, crop, metadata editor, redact, PDF editor, visual PDF diff, **OCR Searchable PDF**, **PDF Form Creator / Flattener**, **Bates Numbering**.
- **Developer Tools (24)** — JSON formatter, JSON to CSV, **JSONPath Explorer**, structured data diff, YAML/XML converters, **SQL Formatter**, Base64, URL encode/decode, **URL Parser & Builder**, hash/UUID/QR/barcode generators, **Keypair / HMAC / TOTP Toolkit**, color converter, CSS gradient generator, regex tester, code minifier, JWT decoder, timestamp converter, cron explainer, **HTTP Status & Headers**, **Chmod Calculator**.
- **Text Tools (15)** — Word counter, case converter, text diff checker, lorem ipsum, find & replace, slug generator, remove duplicates, text reverser, Markdown ↔ HTML, **Markdown Live Editor**, line sorter, readability analyzer, CSV viewer, text to speech.
- **Utility Tools (9)** — Password generator, random number generator, unit converter, age/BMI/date/loan calculators, Pomodoro timer, invoice generator.
- **Video Tools (6)** — Screen & webcam recorder, video trimmer, extract audio, video to frames, **Subtitle (SRT/VTT) Editor & Converter**, **Video to GIF**.
- **Audio Tools (5)** — Audio trimmer, voice recorder, audio converter, **Audio Normalizer / Volume Booster**, **Waveform Image Generator**.
- **File Tools (4)** — ZIP creator/extractor, **File Checksum Verifier**, **CSV ↔ Excel (XLSX) Converter**, **Archive Inspector**.

## Tech Stack

- **Framework:** Next.js 16 (App Router, static export)
- **Language:** TypeScript & React 19
- **Styling:** Tailwind CSS v4
- **Icons:** Lucide React (via tree-shaken `ToolIcon` map)
- **Processing:** `pdf-lib`, `pdfjs-dist`, `jszip`, `browser-image-compression`, `heic2any`, `gifenc`, `papaparse`, `fast-xml-parser`, `crypto-js`, Web Audio API, Web Crypto API, lazy-loaded Tesseract.js v5
- **Deployment:** Vercel

## Development

```bash
npm install
npm run dev      # http://localhost:3456
npm run lint
npm run build    # Static export to out/ + sitemap
```

## License

MIT
