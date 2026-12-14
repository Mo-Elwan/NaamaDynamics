import React from "react";
import { AdminLookupsManager } from "@/components/AdminLookupsManager";
import { Database } from "lucide-react";

export default function AdminLookupsPage() {
  return (
    <div className="space-y-5">
      <h1 className="text-lg font-extrabold text-slate-800 flex items-center gap-2">
        <Database className="w-5 h-5 text-[#1B8354]" />
        إدارة جداول الـ Lookups المركزية
      </h1>
      <AdminLookupsManager />
    </div>
  );
}
