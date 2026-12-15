import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async rewrites() {
    return {
      beforeFiles: [],
      afterFiles: [],
      // Static UI demos in public/projects/<name> are single-page apps: any deep
      // link that isn't a real file (e.g. /projects/selectstart/boards) is served
      // the demo's index.html, which routes on the client.
      fallback: [
        { source: "/projects/selectstart", destination: "/projects/selectstart/index.html" },
        { source: "/projects/selectstart/:path*", destination: "/projects/selectstart/index.html" },
        { source: "/projects/kkk-ticketing", destination: "/projects/kkk-ticketing/index.html" },
        { source: "/projects/kkk-ticketing/:path*", destination: "/projects/kkk-ticketing/index.html" },
        { source: "/projects/kkk-inventory", destination: "/projects/kkk-inventory/index.html" },
        { source: "/projects/kkk-inventory/:path*", destination: "/projects/kkk-inventory/index.html" },
        { source: "/projects/gerona-marketplace", destination: "/projects/gerona-marketplace/index.html" },
        { source: "/projects/gerona-marketplace/:path*", destination: "/projects/gerona-marketplace/index.html" },
      ],
    };
  },
};

export default nextConfig;
