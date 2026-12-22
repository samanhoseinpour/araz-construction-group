import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The reminders write to AGENTS.md and can stop a build halfway to ask.
  experimental: { agentUpgrade: false },
  async headers() {
    // Scoped to the authenticated surface; the public site's needs differ
    // and are out of scope here.
    return [
      {
        source: "/admin/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
      {
        // Drafts. The editor under /admin shows them in a frame.
        source: "/preview/:path*",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
    ];
  },
  async redirects() {
    // Pre-rebrand service slugs still circulating in old links and search
    // results; send them to the services index instead of a 404.
    return [
      "full-renovation",
      "kitchen-bath",
      "additions-adu",
      "historic-restoration",
    ].map((slug) => ({
      source: `/services/${slug}`,
      destination: "/services",
      permanent: true,
    }));
  },
  async rewrites() {
    return {
      beforeFiles: [],
      // Bots probe for thousands of files like /wp-login.php. No page can have
      // such an address, so they share one 404; otherwise the route that
      // serves editor pages would save a copy of its own for each.
      afterFiles: [
        {
          source:
            "/:path((?!api/|admin/|media/|preview/|og/|_next/|_vercel/).*[^a-z0-9/-].*)",
          destination: "/not-here",
        },
      ],
      fallback: [],
    };
  },
  images: {
    // Required from Next.js 16: an unrestricted quality list would let anyone
    // ask the optimizer for arbitrary renditions.
    // Frozen once live: qualities and size lists are encoded into every
    // /_next/image URL, so changing them re-mints each image URL sitewide and
    // Google re-indexes images slowly enough to cost real traffic.
    qualities: [75, 90],
    formats: ["image/avif", "image/webp"],
    // Temporary Unsplash placeholder photography; swap for the real
    // project-photo host when assets land. Object form on purpose: a URL
    // pattern pins `search: ""`, which rejects Unsplash's ?q=&w= params.
    remotePatterns: [{ protocol: "https", hostname: "images.unsplash.com" }],
  },
};

export default nextConfig;
