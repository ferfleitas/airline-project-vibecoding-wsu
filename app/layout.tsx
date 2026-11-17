import type { Metadata } from "next";
import { ThemeClass } from "@/components/settings/theme-class";
import { OpsVersionProvider } from "@/components/shell/ops-version";
import { readSettings } from "@/lib/agent-store";
import { systemVersion } from "@/lib/regulatory-engine";
import type { SettingsTheme } from "@/lib/console-settings";
import "./globals.css";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const metadata: Metadata = {
  title: "Southwest Ops Console",
  description: "MCI ground-stop operations console. Synthetic classroom data.",
};

function currentTheme(): SettingsTheme {
  try {
    return readSettings().theme;
  } catch {
    return "light";
  }
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const theme = currentTheme();
  return (
    <html lang="en" className={theme === "dark" ? "dark" : undefined}>
      <head>
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" />
        <link
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200"
          rel="stylesheet"
        />
      </head>
      <body className="bg-surface font-sans text-on-surface antialiased">
        <ThemeClass theme={theme} />
        <OpsVersionProvider version={systemVersion()}>{children}</OpsVersionProvider>
      </body>
    </html>
  );
}
