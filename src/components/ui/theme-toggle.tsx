"use client";

import { useTheme } from "@/components/providers/theme-provider";

export function ThemeToggle() {
  const { theme, toggleTheme, mounted } = useTheme();

  // Prevent hydration mismatch
  if (!mounted) {
    return (
      <div className="inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium bg-white/80 text-slate-800 border-slate-200">
        <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-yellow-400/80 text-[0.65rem] shadow-sm">
          ☀
        </span>
        <span>Light mode</span>
      </div>
    );
  }

  const isDark = theme === "dark";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className="inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors bg-white/80 text-slate-800 border-slate-200 hover:bg-white dark:bg-slate-800/80 dark:text-slate-100 dark:border-slate-600 dark:hover:bg-slate-700"
    >
      <span
        className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-yellow-400/80 text-[0.65rem] shadow-sm dark:bg-slate-700"
        aria-hidden="true"
      >
        {isDark ? "☾" : "☀"}
      </span>
      <span>{isDark ? "Dark" : "Light"} mode</span>
    </button>
  );
}


