import type { Metadata } from "next";
import { Workflow } from "lucide-react";
import { PipelineBuilder } from "@/components/PipelineBuilder";
import { SITE_URL } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Multi-Step Pipeline Builder",
  description:
    "Chain 2–4 compatible browser tools together (images, PDFs, or text), save custom presets locally, and download all outputs as a ZIP.",
  alternates: { canonical: `${SITE_URL}/pipeline` },
};

export default function PipelinePage() {
  return (
    <div className="max-w-5xl mx-auto px-4 py-10 sm:py-14">
      <div className="flex items-center gap-3 mb-2">
        <span className="w-10 h-10 rounded-xl bg-brand-50 dark:bg-brand-950 border border-brand-200/60 dark:border-brand-800/60 flex items-center justify-center">
          <Workflow className="w-5 h-5 text-accent" />
        </span>
        <div>
          <h1 className="text-2xl sm:text-3xl font-heading font-bold tracking-tight">
            Multi-Step Pipeline Builder
          </h1>
          <p className="text-xs sm:text-sm text-text-secondary">
            Chain 2–4 tools into a single one-click workflow. Save custom presets locally — zero uploads.
          </p>
        </div>
      </div>

      <div className="mt-6">
        <PipelineBuilder />
      </div>
    </div>
  );
}
