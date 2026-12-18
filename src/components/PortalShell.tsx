"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { NaamaHeader } from "./NaamaHeader";
import { NaamaFooter } from "./NaamaFooter";

export function PortalShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isStandaloneLayout =
    pathname.startsWith("/admin") || pathname.startsWith("/presentation");

  if (isStandaloneLayout) {
    // Admin portal and Executive Presentation use their own dedicated Naama layouts
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen flex flex-col bg-white">
      <NaamaHeader />
      <main className="flex-1">{children}</main>
      <NaamaFooter />
    </div>
  );
}
