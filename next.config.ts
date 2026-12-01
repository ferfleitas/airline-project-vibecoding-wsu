import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // pdfkit reads its font files from disk, so it must not be bundled.
  serverExternalPackages: ["pdfkit"],
  // The fonts are loaded at run time, so serverless builds (Vercel) must be told to ship them.
  outputFileTracingIncludes: {
    "/api/report/pdf": ["./node_modules/pdfkit/js/standard-fonts/**/*"],
  },
};

export default nextConfig;
