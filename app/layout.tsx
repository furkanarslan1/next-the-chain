import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { PwaCapture } from "@/components/pwa/pwa-capture";
import { SkyBackground } from "@/components/sky-background";
import { Toaster } from "@/components/toaster";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin", "latin-ext"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin", "latin-ext"],
});

export const metadata: Metadata = {
  title: "The Chain",
  description: "Zinciri kırma. Her gün bir halka ekle.",
  appleWebApp: { capable: true, title: "The Chain", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: "#14161c",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="tr"
      className={`${geistSans.variable} ${geistMono.variable} dark h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <SkyBackground />
        <PwaCapture />
        {children}
        <Toaster />
      </body>
    </html>
  );
}
