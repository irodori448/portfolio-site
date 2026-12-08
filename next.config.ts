import path from "node:path";
import type { NextConfig } from "next";
import { withBotId } from "botid/next/config";

const nextConfig: NextConfig = {
  // Pins the workspace root explicitly. Without this, Turbopack walks up
  // looking for a lockfile and can land on an unrelated one in a parent
  // directory (e.g. the user's home folder), which it then ignores with a
  // warning — this avoids that ambiguity outright.
  turbopack: {
    root: path.join(__dirname),
  },
  // 外部IT担当サービスのLP（public/it-support/ の静的HTML）を、
  // 拡張子なしの URL で配信する。
  async rewrites() {
    return [
      { source: "/it-support", destination: "/it-support/index.html" },
      { source: "/it-support/privacy", destination: "/it-support/privacy.html" },
    ];
  },
  images: {
    remotePatterns: [
      {
        // microCMS's media library serves images from this fixed host
        // regardless of your service domain — safe to allow up front even
        // before the service exists.
        protocol: "https",
        hostname: "images.microcms-assets.io",
      },
    ],
    // Allow SVG for placeholder images (will be replaced with actual JPG/PNG screenshots)
    dangerouslyAllowSVG: true,
    contentDispositionType: 'attachment',
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
  },
};

export default withBotId(nextConfig);
