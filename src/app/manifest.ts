import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "مُلك | عقارات كربلاء المقدسة",
    short_name: "مُلك",
    description:
      "منصة عقارية تجارية احترافية لبيع وشراء وإيجار العقارات والمكاتب المعتمدة في كربلاء المقدسة.",
    start_url: "/",
    scope: "/",
    dir: "rtl",
    lang: "ar",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#091529",
    theme_color: "#0B1A2E",
    categories: ["real estate", "business", "lifestyle"],
    icons: [
      {
        src: "/icons/icon-192x192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icons/icon-512x512.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/icons/icon-maskable-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icons/mulk-mark.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
