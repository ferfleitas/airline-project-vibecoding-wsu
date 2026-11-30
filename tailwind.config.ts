import type { Config } from "tailwindcss";

/** Tokens from docs/DESIGN.md (Southwest Ops Console). Light and dark values are in app/globals.css. */
const TOKENS = [
  "canvas",
  "surface",
  "surface-raised",
  "hairline",
  "ink",
  "body",
  "muted",
  "faint",
  "primary",
  "primary-pressed",
  "primary-tint",
  "on-primary",
  "action",
  "action-pressed",
  "on-action",
  "command",
  "on-command",
  "critical",
  "critical-ink",
  "critical-tint",
  "success",
  "success-tint",
  "caution-ink",
  "caution-tint",
];

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: Object.fromEntries(TOKENS.map((name) => [name, `rgb(var(--${name}) / <alpha-value>)`])),
      fontFamily: {
        sans: ['"SF Pro Text"', "Inter", "-apple-system", "system-ui", "sans-serif"],
        display: ['"SF Pro Display"', '"Inter Display"', "Inter", "-apple-system", "system-ui", "sans-serif"],
      },
      fontSize: {
        display: ["48px", { lineHeight: "1.08", letterSpacing: "-0.14px", fontWeight: "600" }],
        "headline-xl": ["32px", { lineHeight: "1.13", letterSpacing: "0.13px", fontWeight: "600" }],
        "headline-lg": ["24px", { lineHeight: "1.17", letterSpacing: "0.22px", fontWeight: "600" }],
        "headline-md": ["19px", { lineHeight: "1.21", letterSpacing: "0.23px", fontWeight: "600" }],
        title: ["15px", { lineHeight: "1.33", letterSpacing: "-0.12px", fontWeight: "600" }],
        ui: ["14px", { lineHeight: "1.43", letterSpacing: "-0.15px" }],
        caption: ["12px", { lineHeight: "1.33", letterSpacing: "-0.08px" }],
      },
      borderRadius: {
        control: "11px",
        card: "18px",
        banner: "28px",
        pill: "9999px",
      },
    },
  },
  plugins: [],
};

export default config;
