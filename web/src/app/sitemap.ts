import type { MetadataRoute } from "next";
import { getSnapshot } from "@/lib/data";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://dalalwall.vercel.app";
  const snapshot = getSnapshot();
  const lastModified = new Date(snapshot.meta.synced_at_utc);

  const staticRoutes: MetadataRoute.Sitemap = ["/", "/bridge", "/screener", "/pairs", "/adr", "/compare", "/about"].map(
    (route) => ({
      url: `${baseUrl}${route}`,
      lastModified,
      changeFrequency: route === "/about" ? "monthly" : "daily",
      priority: route === "/" ? 1.0 : route === "/screener" || route === "/pairs" ? 0.9 : 0.7,
    })
  );

  const stockRoutes: MetadataRoute.Sitemap = snapshot.symbols.map((s) => ({
    url: `${baseUrl}/stock/${encodeURIComponent(s.ticker)}`,
    lastModified,
    changeFrequency: "daily",
    priority: s.is_benchmark ? 0.6 : 0.8,
  }));

  return [...staticRoutes, ...stockRoutes];
}
