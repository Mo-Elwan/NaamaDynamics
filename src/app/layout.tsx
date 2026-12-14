import type { Metadata } from "next";
import { IBM_Plex_Sans_Arabic } from "next/font/google";
import "./globals.css";
import { NafathProvider } from "@/components/NafathContext";
import { NaamaHeader } from "@/components/NaamaHeader";
import { NaamaFooter } from "@/components/NaamaFooter";

const ibmArabic = IBM_Plex_Sans_Arabic({
  subsets: ["arabic", "latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-ibm-arabic",
  display: "swap",
});

export const metadata: Metadata = {
  title: "منصة نما الديناميكية | NaamaDynamics",
  description:
    "منصة بناء وإدارة الخدمات الإلكترونية الديناميكية بهوية منصة نما مع محرك سير عمل مرن وتكامل WSO2",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl" className={ibmArabic.variable}>
      <body className="min-h-screen flex flex-col bg-white text-slate-800 antialiased">
        <NafathProvider>
          <NaamaHeader />
          <main className="flex-1">{children}</main>
          <NaamaFooter />
        </NafathProvider>
      </body>
    </html>
  );
}
