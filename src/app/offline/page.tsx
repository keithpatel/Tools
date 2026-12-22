import type { Metadata } from "next";
import { WifiOff } from "lucide-react";
import { OfflinePackManager } from "@/components/OfflinePackManager";
import { SITE_URL } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Offline Pack Manager",
  description:
    "Opt in to caching heavy assets like the PDF.js worker and OCR runtime in your browser for reliable airplane-mode offline use.",
  alternates: { canonical: `${SITE_URL}/offline` },
};

export default function OfflinePage() {
  return (
    <div className="max-w-3xl mx-auto px-4 py-10 sm:py-14">
      <div className="flex items-center gap-3 mb-2">
        <span className="w-10 h-10 rounded-xl bg-brand-50 dark:bg-brand-950 border border-brand-200/60 dark:border-brand-800/60 flex items-center justify-center">
          <WifiOff className="w-5 h-5 text-accent" />
        </span>
        <div>
          <h1 className="text-2xl sm:text-3xl font-heading font-bold tracking-tight">Offline Pack Manager</h1>
          <p className="text-xs sm:text-sm text-text-secondary">
            Choose which assets to cache locally in your browser for true offline work.
          </p>
        </div>
      </div>

      <div className="mt-6">
        <OfflinePackManager />
      </div>
    </div>
  );
}
