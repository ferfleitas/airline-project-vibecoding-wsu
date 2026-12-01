---
name: Ops Console
colors:
  canvas: '#FFFFFF'
  surface: '#F3F5FB'
  surface-raised: '#E9EDF8'
  hairline: '#D9DDEA'
  ink: '#0B1230'
  body: '#1D1F2B'
  muted: '#5A607A'
  faint: '#8A90A8'
  primary: '#304CB2'
  primary-pressed: '#0F329A'
  primary-tint: '#EEF1F8'
  action: '#FFBF27'
  action-pressed: '#F0A30A'
  on-action: '#111B40'
  command: '#111B40'
  on-command: '#F5F7FF'
  critical: '#E5273D'
  critical-ink: '#B5122A'
  critical-tint: '#FDE9EC'
  success: '#0A7A1F'
  success-tint: '#E7F5EA'
  caution-ink: '#7A5200'
  caution-tint: '#FFF6E0'
  surface-dim: '#d8d9e9'
  surface-bright: '#fbf8ff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f3f2ff'
  surface-container: '#ececfe'
  surface-container-high: '#e7e7f8'
  surface-container-highest: '#e1e1f2'
  on-surface: '#191b27'
  on-surface-variant: '#444653'
  inverse-surface: '#2e303c'
  inverse-on-surface: '#f0efff'
  outline: '#757684'
  outline-variant: '#c5c5d5'
  surface-tint: '#3b56bc'
  on-primary: '#ffffff'
  primary-container: '#304cb2'
  on-primary-container: '#bcc7ff'
  inverse-primary: '#b8c4ff'
  secondary: '#7b5900'
  on-secondary: '#ffffff'
  secondary-container: '#ffbf27'
  on-secondary-container: '#6e4f00'
  tertiary: '#323c62'
  on-tertiary: '#ffffff'
  tertiary-container: '#4a537b'
  on-tertiary-container: '#bfc8f6'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#dde1ff'
  primary-fixed-dim: '#b8c4ff'
  on-primary-fixed: '#001453'
  on-primary-fixed-variant: '#1e3da3'
  secondary-fixed: '#ffdea4'
  secondary-fixed-dim: '#fcbc23'
  on-secondary-fixed: '#261900'
  on-secondary-fixed-variant: '#5d4200'
  tertiary-fixed: '#dde1ff'
  tertiary-fixed-dim: '#bbc4f3'
  on-tertiary-fixed: '#0f193e'
  on-tertiary-fixed-variant: '#3b456c'
  background: '#fbf8ff'
  on-background: '#191b27'
  surface-variant: '#e1e1f2'
typography:
  display:
    fontFamily: '"SF Pro Display", "Inter Display", Inter, -apple-system, system-ui, sans-serif'
    fontSize: 48px
    fontWeight: 600
    lineHeight: 1.08
    letterSpacing: -0.14px
  headline-xl:
    fontFamily: '"SF Pro Display", "Inter Display", Inter, -apple-system, system-ui, sans-serif'
    fontSize: 32px
    fontWeight: 600
    lineHeight: 1.13
    letterSpacing: 0.13px
  headline-lg:
    fontFamily: '"SF Pro Display", "Inter Display", Inter, -apple-system, system-ui, sans-serif'
    fontSize: 24px
    fontWeight: 600
    lineHeight: 1.17
    letterSpacing: 0.22px
  headline-md:
    fontFamily: '"SF Pro Display", "Inter Display", Inter, -apple-system, system-ui, sans-serif'
    fontSize: 19px
    fontWeight: 600
    lineHeight: 1.21
    letterSpacing: 0.23px
  title:
    fontFamily: '"SF Pro Text", Inter, -apple-system, system-ui, sans-serif'
    fontSize: 15px
    fontWeight: 600
    lineHeight: 1.33
    letterSpacing: -0.12px
  body:
    fontFamily: '"SF Pro Text", Inter, -apple-system, system-ui, sans-serif'
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.43
    letterSpacing: -0.15px
  body-strong:
    fontFamily: '"SF Pro Text", Inter, -apple-system, system-ui, sans-serif'
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.43
    letterSpacing: -0.15px
  caption:
    fontFamily: '"SF Pro Text", Inter, -apple-system, system-ui, sans-serif'
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.33
    letterSpacing: -0.08px
  display-mobile:
    fontFamily: Inter
    fontSize: 36px
    fontWeight: '600'
    lineHeight: '1.12'
    letterSpacing: -0.1px
  headline-xl-mobile:
    fontFamily: Inter
    fontSize: 26px
    fontWeight: '600'
    lineHeight: '1.15'
    letterSpacing: 0.1px
rounded:
  control: 11px
  card: 20px
  banner: 28px
  pill: 9999px
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 1rem
  gutter-desktop: 1.5rem
  margin: 1rem
  margin-desktop: 2rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 0.75rem
  space-lg: 1.25rem
  space-xl: 1.75rem
---

# Ops Console design system (v3.0)

Version 3 keeps the colours and makes the screens quieter:

- Neutral identity: "Ops Console", no airline name or logo.
- Cards 12px and controls 8px radius. Buttons are not pills; badges are.
- Page headers are plain text. No dark banners.
- Every state has an icon and a word. Unknown is grey with a dashed border and never looks like OK.
- One primary button per view, for the step that matters. Closing a decision asks for confirmation.
- Show what needs this person first; fold the rest.

## Themes

The app ships light and dark themes. Colour values live as CSS variables in `app/globals.css` (`R G B` channels, so Tailwind opacity classes work); `tailwind.config.ts` only lists the token names. Users choose light, dark or "match my device" in **My settings**. Printing always uses the light theme.

| Token | Light | Dark |
|---|---|---|
| canvas | #FFFFFF | #141A2E |
| surface | #F3F5FB | #0B1020 |
| surface-raised | #E9EDF8 | #222B47 |
| hairline | #D9DDEA | #2E385A |
| ink | #0B1230 | #EEF1FF |
| body | #1D1F2B | #D5DAEE |
| muted | #5A607A | #9EA6C8 |
| primary | #304CB2 | #93A6FF |
| command | #111B40 | #1A2450 |
| critical | #E5273D | #D11F35 |
| success | #0A7A1F | #63D87C |
| caution-ink | #7A5200 | #FFD06B |

The yellow `action` colour is the same in both themes.
