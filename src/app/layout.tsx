import type { Metadata } from "next";
import { IBM_Plex_Sans_Arabic } from "next/font/google";
import "./globals.css";
import { NafathProvider } from "@/components/NafathContext";
import { PortalShell } from "@/components/PortalShell";

const ibmArabic = IBM_Plex_Sans_Arabic({
  subsets: ["arabic", "latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-ibm-arabic",
  display: "swap",
});

export const metadata: Metadata = {
  title: "منصة نما الديناميكية | NaamaDynamics",
  description:
    "منصة بناء وإدارة الخدمات الإلكترونية الديناميكية بهوية منصة نما مع محرك مسارات العمل وبوابة الأنظمة الداخلية",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl" className={ibmArabic.variable}>
      <body className="min-h-screen bg-white text-slate-800 antialiased">
        <NafathProvider>
          <PortalShell>{children}</PortalShell>
        </NafathProvider>
      </body>
    </html>
  );
}
