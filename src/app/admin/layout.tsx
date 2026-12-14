import React from "react";
import { AdminSidebarShell } from "@/components/AdminSidebarShell";

export default function AdminPortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AdminSidebarShell>{children}</AdminSidebarShell>;
}
