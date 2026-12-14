"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { NaamaHeader } from "./NaamaHeader";
import { NaamaFooter } from "./NaamaFooter";

export function PortalShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAdminPortal = pathname.startsWith("/admin");

  if (isAdminPortal) {
    // Admin portal uses its own completely separate layout in src/app/admin/layout.tsx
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
