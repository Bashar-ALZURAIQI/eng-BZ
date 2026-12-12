import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
];

const config: NextConfig = {
  agentRules: false,
  experimental: { agentUpgrade: false },
  poweredByHeader: false,
  serverExternalPackages: ["playwright"],
  outputFileTracingIncludes: {
    "/*/owner/admin/cv": [
      "./node_modules/@fontsource-variable/{inter,cairo}/files/*.woff2",
    ],
    "/api/owner/cv/**/*": [
      "./node_modules/@fontsource-variable/{inter,cairo}/files/*.woff2",
    ],
  },
  async redirects() {
    return [
      { source: "/", destination: "/en", permanent: false },
      { source: "/admin", destination: "/en/owner/admin", permanent: false },
      {
        source: "/:locale(en|ar|tr)/admin/:path*",
        destination: "/:locale/owner/admin/:path*",
        permanent: false,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
    ];
  },
};

export default config;
