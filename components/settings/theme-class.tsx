"use client";

import { useEffect } from "react";
import type { SettingsTheme } from "@/lib/console-settings";

export function paintTheme(theme: SettingsTheme) {
  document.documentElement.classList.toggle("dark", theme === "dark");
}

export function ThemeClass({ theme }: { theme: SettingsTheme }) {
  useEffect(() => {
    paintTheme(theme);
  }, [theme]);
  return null;
}
