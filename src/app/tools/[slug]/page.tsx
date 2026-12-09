import { notFound } from "next/navigation";
import { tools, getToolBySlug } from "@/data/tools";
import { ToolPageClient } from "./client";
import { toolMeta } from "@/components/ToolMeta";
import { toolUrl } from "@/lib/seo";
import type { Metadata } from "next";

export function generateStaticParams() {
  return tools.map((tool) => ({ slug: tool.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const tool = getToolBySlug(slug);
  if (!tool) return { title: "Tool Not Found" };

  const meta = toolMeta[slug];
  const title = meta?.title || `${tool.name} — Free Online Tool | MultiTool`;
  const baseDesc = meta?.description || tool.description;
  const description =
    baseDesc.length >= 110
      ? baseDesc
      : `${baseDesc} Free, fast, and 100% private in-browser ${tool.category} tool — no uploads, no watermarks, works offline.`;
  const url = toolUrl(slug);

  return {
    // Absolute: per-tool titles already carry the "| MultiTool" brand suffix,
    // so the layout template must not append it a second time.
    title: { absolute: title },
    description,
    keywords: [
      tool.name,
      `${tool.name} online`,
      `free ${tool.name.toLowerCase()}`,
      `how to ${tool.name.toLowerCase()}`,
      `${tool.name.toLowerCase()} without uploading`,
      `${tool.category} tool`,
      "no signup",
      "no upload",
      "browser tool",
    ],
    alternates: { canonical: url },
    robots: { index: true, follow: true },
    openGraph: {
      title: meta?.ogTitle || title,
      description: meta?.ogDesc || description,
      type: "website",
      url,
      siteName: "MultiTool",
      images: [{ url: "/icon-512.svg", width: 512, height: 512, alt: tool.name }],
    },
    twitter: {
      card: "summary_large_image",
      title: meta?.ogTitle || title,
      description: meta?.ogDesc || description,
      images: ["/icon-512.svg"],
    },
  };
}

export default async function ToolPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const tool = getToolBySlug(slug);
  if (!tool) notFound();

  return <ToolPageClient slug={slug} />;
}
