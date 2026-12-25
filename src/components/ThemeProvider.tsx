"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

type Theme = "light" | "dark";
export type ThemePreference = "light" | "dark" | "system";

const ThemeContext = createContext<{
  theme: Theme;
  preference: ThemePreference;
  setTheme: (pref: ThemePreference) => void;
  toggle: () => void;
}>({
  theme: "light",
  preference: "system",
  setTheme: () => {},
  toggle: () => {},
});

export function useTheme() {
  return useContext(ThemeContext);
}

function resolveTheme(pref: ThemePreference): Theme {
  if (pref === "system") {
    if (typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches) {
      return "dark";
    }
    return "light";
  }
  return pref;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreference] = useState<ThemePreference>("system");
  const [theme, setResolvedTheme] = useState<Theme>("light");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const stored = localStorage.getItem("theme") as ThemePreference | null;
    const initialPref: ThemePreference =
      stored === "light" || stored === "dark" || stored === "system" ? stored : "system";
    setPreference(initialPref);
    const resolved = resolveTheme(initialPref);
    setResolvedTheme(resolved);
    document.documentElement.classList.toggle("dark", resolved === "dark");

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onSystemChange = () => {
      const current = (localStorage.getItem("theme") as ThemePreference | null) || "system";
      if (current === "system") {
        const nextResolved = media.matches ? "dark" : "light";
        setResolvedTheme(nextResolved);
        document.documentElement.classList.toggle("dark", nextResolved === "dark");
      }
    };
    media.addEventListener("change", onSystemChange);
    return () => media.removeEventListener("change", onSystemChange);
  }, []);

  const setTheme = (pref: ThemePreference) => {
    setPreference(pref);
    if (pref === "system") {
      localStorage.removeItem("theme");
    } else {
      localStorage.setItem("theme", pref);
    }
    const resolved = resolveTheme(pref);
    setResolvedTheme(resolved);
    document.documentElement.classList.toggle("dark", resolved === "dark");
  };

  const toggle = () => {
    const next: Theme = theme === "light" ? "dark" : "light";
    setTheme(next);
  };

  if (!mounted) return <>{children}</>;

  return (
    <ThemeContext.Provider value={{ theme, preference, setTheme, toggle }}>
      {children}
    </ThemeContext.Provider>
  );
}
