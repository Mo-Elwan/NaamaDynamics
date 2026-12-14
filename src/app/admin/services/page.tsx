"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { PlusCircle, Edit3, ExternalLink, Trash2, Layers, GitBranch } from "lucide-react";
import type { ParsedService } from "@/lib/types";
import { BENEFICIARY_LABELS } from "@/lib/types";

export default function AdminServicesListPage() {
  const [services, setServices] = useState<ParsedService[]>([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    fetch("/api/services")
      .then((r) => r.json())
      .then((list: ParsedService[]) => setServices(list))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`حذف الخدمة "${name}"؟`)) return;
    await fetch(`/api/services/${id}`, { method: "DELETE" });
    load();
  };

  return (
    <div className="space-y-5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-lg font-extrabold text-slate-800 flex items-center gap-2">
          <Layers className="w-5 h-5 text-[#1B8354]" />
          إدارة الخدمات والنماذج الديناميكية ({services.length})
        </h1>
        <Link
          href="/admin/services/new"
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#1B8354] hover:bg-[#146C43] text-white font-bold"
        >
          <PlusCircle className="w-4 h-4" />
          إنشاء خدمة ديناميكية جديدة
        </Link>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right">
            <thead className="bg-[#F4F6F5] border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-3.5 px-4 font-bold">اسم الخدمة والرمز</th>
                <th className="py-3.5 px-4 font-bold">النظام / المجموعة</th>
                <th className="py-3.5 px-4 font-bold">مسار العمل</th>
                <th className="py-3.5 px-4 font-bold">المستفيدون</th>
                <th className="py-3.5 px-4 font-bold">الحالة</th>
                <th className="py-3.5 px-4 font-bold text-left">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    جاري التحميل...
                  </td>
                </tr>
              ) : (
                services.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-900 text-sm">{s.name}</div>
                      <div className="text-[11px] text-slate-400 font-mono">
                        {s.code} • v{s.version}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2 py-0.5 rounded bg-emerald-50 text-[#1B8354] font-bold">
                        {s.system?.nameAr || "عام"}
                      </span>
                      {s.subGroup && (
                        <div className="text-[11px] text-slate-500 mt-0.5">{s.subGroup.nameAr}</div>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="inline-flex items-center gap-1 text-slate-700 font-semibold">
                        <GitBranch className="w-3.5 h-3.5 text-[#1B8354]" />
                        {s.workflow?.nameAr || `${s.workflowSteps.length} خطوات مخصصة`}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      {s.beneficiaryTypes.map((b) => BENEFICIARY_LABELS[b]).join("، ")}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                          s.status === "PUBLISHED"
                            ? "bg-[#1B8354] text-white"
                            : "bg-slate-200 text-slate-700"
                        }`}
                      >
                        {s.status === "PUBLISHED" ? "منشورة" : "مسودة"}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-left">
                      <div className="inline-flex items-center gap-1.5">
                        <Link
                          href={`/admin/services/${s.id}`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-[#182A36] text-white font-bold"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          تصميم
                        </Link>
                        <Link
                          href={`/services/${s.id}`}
                          className="p-1.5 rounded border border-slate-300 text-slate-600 hover:border-[#1B8354]"
                          title="معاينة في بوابة المستفيد"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </Link>
                        <button
                          onClick={() => handleDelete(s.id, s.name)}
                          className="p-1.5 rounded text-rose-500 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
