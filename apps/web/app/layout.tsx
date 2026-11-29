import type { Metadata } from "next";
import { IBM_Plex_Sans_Arabic, Inter, Instrument_Serif, Quicksand } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
});

const display = Inter({
  subsets: ["latin"],
  variable: "--font-display",
});

const serif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-serif",
});

const quicksand = Quicksand({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-rounded",
});

const plexArabic = IBM_Plex_Sans_Arabic({
  subsets: ["arabic"],
  weight: ["400", "500", "600"],
  variable: "--font-arabic",
});

export const metadata: Metadata = {
  title: "MemoryCue — Memory, when you need it.",
  description: "AI-assisted memory support that brings everyday context back into view for people experiencing memory loss and their caregivers.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${display.variable} ${plexArabic.variable} ${serif.variable} ${quicksand.variable}`}
    >
      <body>{children}</body>
    </html>
  );
}
