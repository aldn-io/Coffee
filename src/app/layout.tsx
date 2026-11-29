import type { Metadata, Viewport } from "next";
import { Instrument_Serif, Inter, JetBrains_Mono } from "next/font/google";
import { TransitionGuard } from "@/components/Transitions";
import "./globals.css";

// Display face: Instrument Serif is italic-only in this design.
const serif = Instrument_Serif({
  weight: "400",
  style: "italic",
  subsets: ["latin"],
  variable: "--font-serif",
  display: "swap",
});

// Variable fonts: the full weight axis is loaded (mono uses 400/500, body 400/500/600).
const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

const sans = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Ma caféothèque",
  description: "Mes cafés, mes partitions, mon comptoir.",
  appleWebApp: { capable: true, title: "Caféothèque", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#e9e3d8",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${serif.variable} ${mono.variable} ${sans.variable}`}>
      <body>
        <TransitionGuard />
        {children}
      </body>
    </html>
  );
}
