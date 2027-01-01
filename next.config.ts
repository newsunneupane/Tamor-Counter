import type { NextConfig } from "next";

const SECURITY_HEADERS = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "same-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const config: NextConfig = {
  headers: async () => [{ source: "/:path*", headers: SECURITY_HEADERS }],
  poweredByHeader: false,
  turbopack: { root: import.meta.dirname },
  // These read their own data files from disk, so they must not be bundled
  serverExternalPackages: ["pdfkit", "exceljs"],
  outputFileTracingIncludes: {
    "/api/reports/[type]": ["./node_modules/@expo-google-fonts/noto-sans-devanagari/{400Regular,700Bold}/*.ttf"],
  },
};

export default config;
