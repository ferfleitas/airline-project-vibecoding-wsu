/** Heart mark used as the app icon (same artwork as app/icon.svg). */
export function Logo({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 1200 1200" className={className} role="img" aria-label="Southwest Ops Console">
      <path fill="#CFD8DD" d="M600 1075C300 880 100 690 100 450 100 250 230 125 390 125c100 0 180 35 210 80 30-45 110-80 210-80 160 0 290 125 290 325 0 240-200 430-500 625z" />
      <path fill="#E71D24" d="M162 350C190 235 270 175 385 175c85 0 135 20 171 49l472 338c-38 103-108 183-200 272z" />
      <path fill="#0C53A1" d="M153 394l609 499c-62 52-112 87-162 122C300 820 150 640 150 455c0-25 1-43 3-61z" />
      <path fill="#FFCD0A" d="M652 224c48-34 108-49 158-49 150 0 240 115 240 275v15z" />
    </svg>
  );
}
