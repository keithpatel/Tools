import { describe, it, expect } from "vitest";
import { searchTools } from "./toolSearch";

describe("searchTools", () => {
  it("matches exact tool names first", () => {
    const res = searchTools("Merge PDF");
    expect(res[0]?.slug).toBe("merge-pdf");
  });

  it("matches intent synonyms like 100kb and transparent", () => {
    expect(searchTools("100kb").some((t) => t.slug === "compress-pdf")).toBe(true);
    expect(searchTools("transparent").some((t) => t.slug === "background-remover")).toBe(true);
    expect(searchTools("unzip").some((t) => t.slug === "zip-creator")).toBe(true);
    expect(searchTools("compare pdf").some((t) => t.slug === "pdf-diff")).toBe(true);
  });

  it("returns empty array for empty query", () => {
    expect(searchTools("   ")).toEqual([]);
  });
});
