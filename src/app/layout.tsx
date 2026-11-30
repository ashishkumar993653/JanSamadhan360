import type { Metadata, Viewport } from "next";
import "./globals.css";
import DemoQuickSwitch from "@/components/common/DemoQuickSwitch";

export const metadata: Metadata = {
  title: "JanSamadhan 360 | India's All-in-One Civic Problem Solution",
  description:
    "Transparent, Tamper-Proof Civic Accountability Platform — Complaints, Officers, Tenders, DLP Warranty Tracking & PIL Dossier Generation.",
  manifest: "/manifest.json",
};

export const viewport: Viewport = {
  themeColor: "#FF9933",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-gray-950 text-gray-100 min-h-screen antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[10000] focus:px-4 focus:py-2 focus:rounded-lg focus:bg-orange-600 focus:text-white focus:font-semibold focus:shadow-lg"
        >
          Skip to main content
        </a>
        <DemoQuickSwitch />
        <main id="main-content" tabIndex={-1} className="min-h-[calc(100vh-56px)] focus:outline-none">
          {children}
        </main>
        <footer className="text-center text-xs text-gray-400 py-3 border-t border-gray-800">
          🇮🇳 JanSamadhan 360 · Satyameva Jayate · Built for India&apos;s Civic Accountability
        </footer>
      </body>
    </html>
  );
}
