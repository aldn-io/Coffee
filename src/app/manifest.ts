import type { MetadataRoute } from "next";
import { t } from "@/i18n";

/** Install on a phone's home screen: opens on the dial, full screen, paper-coloured. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: t.meta.appName,
    short_name: t.meta.shortName,
    description: t.meta.description,
    lang: t.meta.languageTag,
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#e9e3d8",
    theme_color: "#e9e3d8",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
