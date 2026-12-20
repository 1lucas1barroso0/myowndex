import type { NextConfig } from "next";
import packageInfo from "./package.json";
import { OfflineBuildAssetsPlugin } from "./scripts/offline-build-plugin.cjs";

const nextConfig: NextConfig = {
  // Separate verification builds from an already running local game.
  distDir: process.env.MYOWNDEX_BUILD_DIR || ".next",
  allowedDevOrigins: ["127.0.0.1"],
  webpack(config, { dev, isServer }) {
    if (!dev && !isServer) {
      config.plugins.push(new OfflineBuildAssetsPlugin(packageInfo.version));
      // Keep battle data in a separate hashed asset within the offline per-file limit.
      config.optimization.splitChunks.cacheGroups.myOwnDexMeta = {
        test: /[\\/]data[\\/](?:sem-lendas(?:-[a-z-]+)?|meta-aberto|meta-desempenho|vale-tudo-catalogo)\.json$/,
        name: "myowndex-meta",
        chunks: "all",
        priority: 60,
        enforce: true,
      };
    }
    return config;
  },
  // Mirror production freshness guarantees under next start, previews and
  // alternate hosts, not only in Vercel-specific headers.
  async headers() {
    return [
      { source: "/", headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }] },
      { source: "/offline-assets.json", headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }] },
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }] },
      { source: "/manifest.webmanifest", headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }] },
      { source: "/icons/:path*", headers: [{ key: "Cache-Control", value: "no-cache, max-age=0, must-revalidate" }] },
      { source: "/sprites/:path*", headers: [{ key: "Cache-Control", value: "no-cache, max-age=0, must-revalidate" }] },
      { source: "/fonts/:path*", headers: [{ key: "Cache-Control", value: "no-cache, max-age=0, must-revalidate" }] },
    ];
  },
  // Sprite ZIPs are verified and unpacked only at build time. Exclude them
  // from every serverless function trace: only the resulting public art is
  // needed at runtime. Never exclude the resulting static sprites.
  outputFileTracingExcludes: {
    "/*": [
      "./assets/sprites-2d/**/*",
      "./tests/**/*",
      "./docs/**/*",
      "./coverage/**/*",
    ],
  },
};

export default nextConfig;
