import type { MetadataRoute } from "next";

/** Install on a phone's home screen: opens on the dial, full screen, paper-coloured. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Ma caféothèque",
    short_name: "Caféothèque",
    description: "Mes cafés, mes partitions, mon comptoir.",
    lang: "fr",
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
