"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { tools, categories } from "@/data/tools";
import { collections, workflowPresets } from "@/data/workflow";
import { ToolCard } from "@/components/ToolCard";
import { useFavorites } from "@/lib/useFavorites";
import { useHistory } from "@/lib/useHistory";
import { searchTools } from "@/lib/toolSearch";
import Link from "next/link";
import {
  ChevronRight,
  Clock,
  Grid3x3,
  Heart,
  Layers,
  Lock,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  WifiOff,
  Workflow,
  Zap,
} from "lucide-react";
import { HomeStructuredData } from "@/components/StructuredData";
import { SmartDropHub } from "@/components/SmartDropHub";
import { ToolIcon } from "@/components/ToolIcon";

function HeroSearch() {
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const q = params.get("q");
      if (q) {
        setQuery(q);
        setFocused(true);
      }
    } catch {}
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setFocused(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const filtered = query ? searchTools(query, 8) : [];

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  return (
    <div ref={ref} className="relative w-full max-w-xl mx-auto">
      <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-text-secondary pointer-events-none" />
      <input
        type="text"
        placeholder={`Search ${tools.length} tools... (e.g. compress pdf, json formatter)`}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setFocused(true);
        }}
        onFocus={() => setFocused(true)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" && filtered.length > 0) {
            e.preventDefault();
            setFocused(true);
            setActiveIndex((prev) => (prev + 1) % filtered.length);
          } else if (e.key === "ArrowUp" && filtered.length > 0) {
            e.preventDefault();
            setFocused(true);
            setActiveIndex((prev) => (prev - 1 + filtered.length) % filtered.length);
          } else if (e.key === "Enter" && filtered.length > 0) {
            const target = filtered[activeIndex] || filtered[0];
            setQuery("");
            setFocused(false);
            router.push(`/tools/${target.slug}`);
          } else if (e.key === "Escape") {
            setQuery("");
            setFocused(false);
          }
        }}
        autoComplete="off"
        spellCheck={false}
        aria-label="Search tools"
        className="w-full pl-12 pr-20 py-3.5 sm:py-4 text-base rounded-full border border-border bg-surface text-text-primary shadow-resting focus:shadow-hover focus:outline-none focus:ring-2 focus:ring-accent/25 focus:border-accent/50 transition-all placeholder:text-text-secondary/60"
      />
      <button
        type="button"
        onClick={() => window.dispatchEvent(new CustomEvent("open-command-palette"))}
        className="hidden sm:inline-flex items-center gap-1 absolute right-3 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-full border border-border-soft bg-surface-hover text-[11px] font-medium text-text-secondary hover:text-text-primary hover:border-accent/40 transition-colors cursor-pointer"
        aria-label="Open command palette"
        title="Open Command Palette (Ctrl+K / ⌘K)"
      >
        <kbd className="font-sans">⌘K</kbd>
      </button>
      {focused && filtered.length > 0 && (
        <div className="absolute top-full left-0 right-0 mt-1.5 bg-surface-raised rounded-2xl shadow-xl border border-border p-2 max-h-72 overflow-y-auto z-20">
          {filtered.map((tool, idx) => {
            const cat = categories.find((c) => c.id === tool.category);
            const isActive = idx === activeIndex;
            return (
              <button
                key={tool.id}
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => { setQuery(""); setFocused(false); router.push(`/tools/${tool.slug}`); }}
                className={`flex items-center gap-3 w-full px-3.5 py-3 rounded-xl text-sm transition-colors text-left min-h-[44px] cursor-pointer ${
                  isActive ? "bg-surface-hover" : "hover:bg-surface-hover"
                }`}
              >
                <ToolIcon name={tool.icon} className="w-[18px] h-[18px] shrink-0" style={{ color: cat?.color }} />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium truncate">{tool.name}</div>
                </div>
                {cat && (
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-medium px-2 py-0.5 rounded-full bg-surface text-text-secondary shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: cat.color }} aria-hidden="true" />
                    {cat.label}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function HomePage() {
  const { value: favorites, update: setFavorites } = useFavorites();
  const { value: history } = useHistory();
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [discoverTab, setDiscoverTab] = useState<"collections" | "workflows" | "recent">("collections");

  const toggleFav = (slug: string) => {
    setFavorites((prev: string[]) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug]
    );
  };

  const favTools = favorites.map((s) => tools.find((t) => t.slug === s)).filter(Boolean) as typeof tools;
  const recentSlugs = history.map((e) => e.slug);
  const recentTools = recentSlugs.map((s) => tools.find((t) => t.slug === s)).filter(Boolean) as typeof tools;
  const grouped = categories
    .filter((cat) => activeCategory === "all" || cat.id === activeCategory)
    .map((cat) => ({
      ...cat,
      items: tools.filter((t) => t.category === cat.id),
    }));

  const recentAdditions = [...tools].sort((a, b) => b.id - a.id).slice(0, 8);

  return (
    <div className="hero-mesh grain">
      <HomeStructuredData toolCount={tools.length} />
      {/* Ambient blobs */}
      <div aria-hidden="true" className="hero-blob w-72 h-72 -top-10 -left-16 bg-brand-300/30 dark:bg-brand-500/20" />
      <div aria-hidden="true" className="hero-blob w-80 h-80 top-24 -right-20 bg-brand-200/40 dark:bg-brand-700/20" />
      <div className="max-w-7xl mx-auto px-4 pb-24 md:pb-12 relative">
        <section className="text-center pt-8 pb-6 sm:pt-12 sm:pb-8 md:pt-14 md:pb-8 max-w-3xl mx-auto">
          <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-brand-700 dark:text-brand-200 bg-brand-50/90 dark:bg-brand-950/90 border border-brand-200/70 dark:border-brand-800/60 rounded-full px-3.5 py-1.5 mb-5 animate-fade-up">
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            Private by design — runs locally in your browser
          </p>
          <h1 className="text-4xl sm:text-5xl lg:text-[3.5rem] font-bold tracking-tight leading-[1.06] animate-fade-up">
            <span className="bg-gradient-to-r from-brand-600 via-brand-500 to-brand-700 dark:from-brand-200 dark:via-brand-300 dark:to-brand-400 bg-clip-text text-transparent">{tools.length} Free</span>{" "}
            Online Tools
          </h1>
          <p className="text-text-secondary text-[15px] sm:text-lg max-w-lg mx-auto mt-3.5 mb-7 animate-fade-up animate-fade-up-d1 leading-relaxed">
            Professional-grade tools for PDF, images, text, video, and development.
            No uploads, no signup — your files never leave your device.
          </p>
          <div className="relative z-30 animate-fade-up animate-fade-up-d2 space-y-3">
            <HeroSearch />
            <SmartDropHub />
          </div>
          {/* Polished stat bar */}
          <dl className="mt-7 inline-flex items-stretch divide-x divide-border-soft bg-surface/95 backdrop-blur border border-border-soft rounded-2xl shadow-resting px-1 py-1 animate-fade-up animate-fade-up-d3 max-w-full overflow-x-auto">
            {[
              { icon: Grid3x3, value: String(tools.length), label: "Tools", tint: "text-accent" },
              { icon: Lock, value: "Zero", label: "Uploads", tint: "text-success" },
              { icon: Heart, value: "100%", label: "Free", tint: "text-rose-500" },
              { icon: Zap, value: "Local", label: "Processing", tint: "text-warning" },
            ].map(({ icon: Icon, value, label, tint }) => (
              <div key={label} className="flex items-center gap-2.5 px-4 sm:px-5 py-2 min-w-0">
                <span className="flex items-center justify-center w-7 h-7 rounded-lg bg-surface-hover shrink-0">
                  <Icon className={`w-3.5 h-3.5 ${tint}`} aria-hidden="true" />
                </span>
                <span className="text-left leading-none">
                  <dt className="sr-only">{label}</dt>
                  <dd className="text-sm font-bold text-text-primary">{value}</dd>
                  <dd className="text-[11px] text-text-secondary mt-0.5">{label}</dd>
                </span>
              </div>
            ))}
          </dl>
        </section>

        {favTools.length > 0 && (
          <section className="mb-6">
            <h2 className="text-sm font-heading font-semibold flex items-center gap-2 text-amber-500 mb-3">
              <Star className="w-4 h-4 fill-amber-400 text-amber-400" /> Favorites
            </h2>
            <div className="flex overflow-x-auto gap-2 pb-1.5 -mx-4 px-4 snap-x md:flex-wrap md:overflow-visible md:mx-0 md:px-0">
              {favTools.map((tool) => {
                const cat = categories.find((c) => c.id === tool.category)!;
                return (
                  <Link
                    key={tool.id}
                    href={`/tools/${tool.slug}`}
                    className="flex items-center gap-2 px-3.5 py-2 sm:py-1.5 rounded-full border border-border-soft bg-surface text-xs hover:border-accent/40 hover:bg-accent/5 transition-all whitespace-nowrap snap-start shrink-0 min-h-[36px] sm:min-h-0"
                  >
                    <ToolIcon name={tool.icon} className="w-4 h-4" style={{ color: cat.color }} />
                    {tool.name}
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        {recentTools.length > 0 && (
          <section className="mb-6">
            <h2 className="text-sm font-heading font-semibold flex items-center gap-2 text-text-secondary mb-3">
              <Clock className="w-4 h-4 text-accent" /> Recently Used
            </h2>
            <div className="flex overflow-x-auto gap-2 pb-1.5 -mx-4 px-4 snap-x">
              {recentTools.map((tool) => {
                const cat = categories.find((c) => c.id === tool.category)!;
                return (
                  <Link
                    key={tool.id}
                    href={`/tools/${tool.slug}`}
                    className="flex items-center gap-2 px-3.5 py-2 sm:py-1.5 rounded-full border border-border-soft bg-surface text-xs hover:border-accent/40 hover:bg-accent/5 transition-all whitespace-nowrap snap-start shrink-0 min-h-[36px] sm:min-h-0"
                  >
                    <ToolIcon name={tool.icon} className="w-4 h-4" style={{ color: cat.color }} />
                    {tool.name}
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        {/* Category filter pills */}
        <nav aria-label="Filter tools by category" className="mb-6 sm:mb-8">
          <div className="flex items-center gap-2 overflow-x-auto pb-2 -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap">
            <button
              type="button"
              onClick={() => setActiveCategory("all")}
              className={`px-3.5 py-2 rounded-full text-xs font-semibold border transition-all whitespace-nowrap shrink-0 min-h-[36px] cursor-pointer ${
                activeCategory === "all"
                  ? "bg-brand-600 text-white border-brand-600 shadow-resting"
                  : "bg-surface border-border-soft text-text-secondary hover:text-text-primary hover:border-accent/40"
              }`}
            >
              All Tools ({tools.length})
            </button>
            {categories.map((cat) => {
              const count = tools.filter((t) => t.category === cat.id).length;
              const isSelected = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategory(cat.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold border transition-all whitespace-nowrap shrink-0 min-h-[36px] cursor-pointer ${
                    isSelected
                      ? "bg-brand-600 text-white border-brand-600 shadow-resting"
                      : "bg-surface border-border-soft text-text-secondary hover:text-text-primary hover:border-accent/40"
                  }`}
                >
                  <ToolIcon name={cat.icon} fallback="folder" className="w-4 h-4" style={!isSelected ? { color: cat.color } : undefined} />
                  {cat.label}
                  <span className={`text-[10px] ${isSelected ? "opacity-80" : "opacity-60"}`}>{count}</span>
                </button>
              );
            })}
          </div>
        </nav>

        {grouped.map((cat) =>
          cat.items.length > 0 ? (
            <section key={cat.id} className="mb-8 sm:mb-12" style={{ contentVisibility: "auto", containIntrinsicSize: "auto 600px" }}>
              <div className="flex items-center justify-between mb-3 sm:mb-4">
                <h2 className="text-base font-heading font-semibold tracking-tight flex items-center gap-2.5">
                  <span
                    className="flex items-center justify-center w-9 h-9 rounded-[12px] border"
                    style={{ backgroundColor: `${cat.color}14`, borderColor: `${cat.color}26`, color: cat.color }}
                  >
                    <ToolIcon name={cat.icon} fallback="folder" className="w-[18px] h-[18px]" />
                  </span>
                  <span className="text-text-primary">{cat.label}</span>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-surface-hover text-text-secondary">{cat.items.length}</span>
                </h2>
                <Link
                  href={`/category/${cat.id}`}
                  className="group inline-flex items-center gap-1 text-xs font-semibold text-text-secondary hover:text-accent border border-border-soft hover:border-accent/40 bg-surface hover:bg-brand-50 dark:hover:bg-brand-950 rounded-full px-3 py-2 min-h-[36px] transition-all duration-200 ease-out"
                >
                  View all <ChevronRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
                {cat.items.map((tool) => (
                  <ToolCard
                    key={tool.id}
                    tool={tool}
                    isFav={favorites.includes(tool.slug)}
                    onToggleFav={toggleFav}
                  />
                ))}
              </div>
            </section>
          ) : null
        )}
        {/* Tabbed Discovery: Collections, Quick Workflows, Recently Added */}
        <section aria-label="Explore collections, workflows, and new tools" className="mt-4 mb-10 sm:mb-12 pt-8 border-t border-border-soft">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="inline-flex items-center p-1 rounded-full bg-surface border border-border-soft shadow-resting" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={discoverTab === "collections"}
                onClick={() => setDiscoverTab("collections")}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                  discoverTab === "collections"
                    ? "bg-brand-600 text-white shadow-xs"
                    : "text-text-secondary hover:text-text-primary"
                }`}
              >
                <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                Collections
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={discoverTab === "workflows"}
                onClick={() => setDiscoverTab("workflows")}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                  discoverTab === "workflows"
                    ? "bg-brand-600 text-white shadow-xs"
                    : "text-text-secondary hover:text-text-primary"
                }`}
              >
                <Workflow className="w-3.5 h-3.5" aria-hidden="true" />
                Quick Workflows
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={discoverTab === "recent"}
                onClick={() => setDiscoverTab("recent")}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                  discoverTab === "recent"
                    ? "bg-brand-600 text-white shadow-xs"
                    : "text-text-secondary hover:text-text-primary"
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                Recently Added
              </button>
            </div>
            <div className="flex items-center gap-4 text-[11px] font-medium uppercase tracking-wider">
              <Link href="/guides" className="text-text-secondary hover:text-accent transition-colors">
                Guides →
              </Link>
              <Link href="/pipeline" className="text-accent hover:underline">
                Pipeline Builder →
              </Link>
            </div>
          </div>

          {discoverTab === "collections" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
              {collections.map((c) => (
                <div key={c.slug} className="rounded-[18px] border border-border-soft bg-surface shadow-resting p-4">
                  <h3 className="text-sm font-bold">{c.title}</h3>
                  <p className="text-xs text-text-secondary mt-0.5 mb-3">{c.description}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {c.tools.map((slug) => {
                      const t = tools.find((x) => x.slug === slug);
                      if (!t) return null;
                      return (
                        <Link key={slug} href={`/tools/${slug}`} className="text-xs px-3 py-1.5 rounded-full bg-surface-hover border border-border-soft hover:border-accent/40 hover:text-accent transition-all min-h-[32px] inline-flex items-center">
                          {t.name}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          {discoverTab === "workflows" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              {workflowPresets.map((wf) => (
                <Link
                  key={wf.id}
                  href={`/tools/${wf.steps[0]}`}
                  className="group rounded-[18px] border border-border-soft bg-surface shadow-resting hover:shadow-hover hover:border-accent/40 p-4 transition-all block"
                >
                  <h3 className="text-sm font-bold group-hover:text-accent transition-colors">{wf.title}</h3>
                  <p className="text-xs text-text-secondary mt-0.5 mb-3">{wf.description}</p>
                  <div className="flex flex-wrap items-center gap-1 text-[11px] text-text-secondary">
                    {wf.steps.map((stepSlug, idx) => {
                      const st = tools.find((x) => x.slug === stepSlug);
                      if (!st) return null;
                      return (
                        <span key={stepSlug} className="inline-flex items-center gap-1">
                          <span className="px-2 py-0.5 rounded-md bg-surface-hover border border-border-soft font-medium text-text-primary">
                            {st.name}
                          </span>
                          {idx < wf.steps.length - 1 && <span aria-hidden="true">→</span>}
                        </span>
                      );
                    })}
                  </div>
                </Link>
              ))}
            </div>
          )}

          {discoverTab === "recent" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
              {recentAdditions.map((tool) => (
                <ToolCard
                  key={tool.id}
                  tool={tool}
                  isFav={favorites.includes(tool.slug)}
                  onToggleFav={toggleFav}
                />
              ))}
            </div>
          )}
        </section>

        {/* Why Professionals Choose MultiTool — SEO & Trust Section */}
        <section aria-label="Why MultiTool" className="mt-10 sm:mt-14 pt-8 border-t border-border-soft">
          <div className="text-center max-w-2xl mx-auto mb-6">
            <h2 className="text-lg sm:text-xl font-heading font-bold tracking-tight text-text-primary">
              Built for Speed, Privacy, and Everyday Work
            </h2>
            <p className="text-xs sm:text-sm text-text-secondary mt-1.5 leading-relaxed">
              Every PDF, image, video, audio, and developer utility runs directly inside your browser using modern Web APIs — no queues, no watermarks, and no server uploads.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4">
            <div className="rounded-[18px] border border-border-soft bg-surface shadow-resting p-5">
              <div className="w-9 h-9 rounded-[12px] bg-success-soft border border-success-border flex items-center justify-center mb-3">
                <ShieldCheck className="w-4 h-4 text-success" aria-hidden="true" />
              </div>
              <h3 className="text-sm font-heading font-semibold text-text-primary">Private by Architecture</h3>
              <p className="text-xs text-text-secondary mt-1 leading-relaxed">
                Confidential contracts, ID photos, and JSON payloads stay on your device. Nothing is ever transmitted to external servers.
              </p>
            </div>
            <div className="rounded-[18px] border border-border-soft bg-surface shadow-resting p-5">
              <div className="w-9 h-9 rounded-[12px] bg-brand-50 dark:bg-brand-950 border border-brand-200/60 dark:border-brand-800/60 flex items-center justify-center mb-3">
                <Zap className="w-4 h-4 text-accent" aria-hidden="true" />
              </div>
              <h3 className="text-sm font-heading font-semibold text-text-primary">Zero-Friction Workflows</h3>
              <p className="text-xs text-text-secondary mt-1 leading-relaxed">
                Drop or paste any file on the homepage to jump straight to the right tool, then chain outputs to the next step in one click.
              </p>
            </div>
            <div className="rounded-[18px] border border-border-soft bg-surface shadow-resting p-5">
              <div className="w-9 h-9 rounded-[12px] bg-warning-soft border border-warning-border flex items-center justify-center mb-3">
                <WifiOff className="w-4 h-4 text-warning" aria-hidden="true" />
              </div>
              <h3 className="text-sm font-heading font-semibold text-text-primary">Works Offline &amp; Free Forever</h3>
              <p className="text-xs text-text-secondary mt-1 leading-relaxed">
                No accounts, no paywalls, and no daily file limits. Install as a web app and keep working even without an internet connection.
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
