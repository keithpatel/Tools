"use client";

import Link from "next/link";
import { Star } from "lucide-react";
import { categories, type Tool } from "@/data/tools";
import { ToolIcon } from "@/components/ToolIcon";
import { useFavorites } from "@/lib/useFavorites";

export function ToolCard({
  tool,
  isFav: controlledFav,
  onToggleFav,
}: {
  tool: Tool;
  isFav?: boolean;
  onToggleFav?: (slug: string) => void;
}) {
  const cat = categories.find((c) => c.id === tool.category)!;
  const { value: favorites, update: setFavorites } = useFavorites();
  const isFav = controlledFav !== undefined ? controlledFav : favorites.includes(tool.slug);

  return (
    <div className="group relative block p-4 rounded-[18px] border border-border-soft bg-surface shadow-resting hover:shadow-hover hover:-translate-y-0.5 hover:border-accent/40 transition-all duration-200 ease-out">
      <button
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (onToggleFav) {
            onToggleFav(tool.slug);
          } else {
            setFavorites((prev: string[]) =>
              isFav ? prev.filter((s) => s !== tool.slug) : [...prev, tool.slug]
            );
          }
        }}
        className={`absolute top-2 right-2 p-2 rounded-full hover:bg-surface-hover min-w-[40px] min-h-[40px] flex items-center justify-center transition-all z-10 cursor-pointer ${
          isFav ? "opacity-100" : "opacity-60 sm:opacity-0 sm:group-hover:opacity-100"
        }`}
        aria-label={isFav ? "Remove from favorites" : "Add to favorites"}
      >
        <Star
          className={`w-4 h-4 ${isFav ? "fill-amber-400 text-amber-400" : "text-text-secondary/60 hover:text-amber-400"}`}
        />
      </button>
      <Link href={`/tools/${tool.slug}`} className="block pr-8 sm:pr-6 min-h-[44px]">
        <div className="flex items-start gap-3.5">
          <div
            className="flex items-center justify-center w-11 h-11 rounded-[14px] shrink-0 border border-transparent transition-all duration-200 ease-out group-hover:scale-[1.04]"
            style={{ backgroundColor: `${cat.color}14`, borderColor: `${cat.color}24` }}
          >
            <ToolIcon name={tool.icon} className="w-[22px] h-[22px]" style={{ color: cat.color }} />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="font-heading font-semibold tracking-tight text-sm group-hover:text-accent transition-colors duration-200 truncate">
              {tool.name}
            </h3>
            <p className="text-xs text-text-secondary mt-0.5 line-clamp-2 leading-relaxed">
              {tool.description}
            </p>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium mt-2.5 px-2 py-0.5 rounded-full bg-surface-hover text-text-secondary">
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{ backgroundColor: cat.color }}
                aria-hidden="true"
              />
              {cat.label}
            </span>
          </div>
        </div>
      </Link>
    </div>
  );
}
