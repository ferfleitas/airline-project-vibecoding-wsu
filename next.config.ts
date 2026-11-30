import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // pdfkit reads its font files from disk, so it must not be bundled.
  serverExternalPackages: ["pdfkit"],
};

export default nextConfig;
