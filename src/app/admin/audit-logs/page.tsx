"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  History,
  Search,
  RefreshCw,
  PlusCircle,
  Pencil,
  Trash2,
  ChevronDown,
  ChevronUp,
  User,
  Layers,
  GitBranch,
  RotateCcw,
} from "lucide-react";

interface AuditLogRow {
  id: string;
  entityType: "SERVICE" | "WORKFLOW" | string;
  entityId: string;
  entityName: string;
  action: "CREATE" | "UPDATE" | "DELETE" | string;
  actorName: string;
  actorEmail: string;
  summary: string;
  details: string[];
  createdAt: string;
}

const ACTION_META: Record<
  string,
  { label: string; bg: string; text: string; icon: React.ComponentType<{ className?: string }> }
> = {
  CREATE: {
    label: "إضافة",
    bg: "bg-emerald-50 border-emerald-200",
    text: "text-[#1B8354]",
    icon: PlusCircle,
  },
  UPDATE: {
    label: "تعديل",
    bg: "bg-amber-50 border-amber-200",
    text: "text-amber-800",
    icon: Pencil,
  },
  DELETE: {
    label: "حذف",
    bg: "bg-rose-50 border-rose-200",
    text: "text-rose-700",
    icon: Trash2,
  },
};

export default function AdminAuditLogsPage() {
  const [logs, setLogs] = useState<AuditLogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Filters
  const [q, setQ] = useState("");
  const [actionFilter, setActionFilter] = useState("");
  const [entityTypeFilter, setEntityTypeFilter] = useState("");
  const [entityIdFilter, setEntityIdFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  useEffect(() => {
    if (typeof window !== "undefined") {
      const qs = new URLSearchParams(window.location.search);
      const eid = qs.get("entityId");
      if (eid) setEntityIdFilter(eid);
    }
  }, []);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (actionFilter) params.set("action", actionFilter);
      if (entityTypeFilter) params.set("entityType", entityTypeFilter);
      if (entityIdFilter) params.set("entityId", entityIdFilter);
      if (dateFrom) params.set("dateFrom", dateFrom);
      if (dateTo) params.set("dateTo", dateTo);

      const res = await fetch(`/api/audit-logs?${params.toString()}`);
      if (res.ok) {
        const data = (await res.json()) as AuditLogRow[];
        setLogs(Array.isArray(data) ? data : []);
      }
    } finally {
      setLoading(false);
    }
  }, [q, actionFilter, entityTypeFilter, entityIdFilter, dateFrom, dateTo]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const resetFilters = () => {
    setQ("");
    setActionFilter("");
    setEntityTypeFilter("");
    setEntityIdFilter("");
    setDateFrom("");
    setDateTo("");
  };

  const createCount = logs.filter((l) => l.action === "CREATE").length;
  const updateCount = logs.filter((l) => l.action === "UPDATE").length;
  const deleteCount = logs.filter((l) => l.action === "DELETE").length;

  return (
    <div className="space-y-5 text-xs">
      {/* Header */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
            <History className="w-5 h-5 text-[#1B8354]" />
            سجل التدقيق والتعديلات (Audit Log)
          </h1>
          <p className="text-slate-500 mt-1">
            توثيق آلي وتفصيلي لجميع عمليات الإضافة والتعديل والحذف على الخدمات والنماذج وقواعد
            الأعمال ومسارات العمل بالوقت والتاريخ واسم المنفّذ.
          </p>
        </div>

        <button
          type="button"
          onClick={loadLogs}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:border-[#1B8354] text-slate-700 font-bold cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          تحديث السجل
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-slate-500 font-semibold">إجمالي الحركات</div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">{logs.length}</div>
        </div>
        <div className="bg-white rounded-xl border border-emerald-200 p-4">
          <div className="text-[#1B8354] font-semibold">عمليات الإضافة</div>
          <div className="text-2xl font-extrabold text-[#1B8354] mt-1">{createCount}</div>
        </div>
        <div className="bg-white rounded-xl border border-amber-200 p-4">
          <div className="text-amber-700 font-semibold">عمليات التعديل</div>
          <div className="text-2xl font-extrabold text-amber-700 mt-1">{updateCount}</div>
        </div>
        <div className="bg-white rounded-xl border border-rose-200 p-4">
          <div className="text-rose-700 font-semibold">عمليات الحذف</div>
          <div className="text-2xl font-extrabold text-rose-700 mt-1">{deleteCount}</div>
        </div>
      </div>

      {/* Filters Card */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
          <div className="lg:col-span-4">
            <label className="block font-bold text-slate-700 mb-1">بحث في السجل</label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="اسم الخدمة، اسم المنفّذ، أو تفاصيل التعديل..."
                className="w-full pr-9 pl-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-[#1B8354]"
              />
            </div>
          </div>

          <div className="lg:col-span-2">
            <label className="block font-bold text-slate-700 mb-1">نوع العملية</label>
            <select
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white font-semibold"
            >
              <option value="">الكل</option>
              <option value="CREATE">إضافة</option>
              <option value="UPDATE">تعديل</option>
              <option value="DELETE">حذف</option>
            </select>
          </div>

          <div className="lg:col-span-2">
            <label className="block font-bold text-slate-700 mb-1">نوع العنصر</label>
            <select
              value={entityTypeFilter}
              onChange={(e) => setEntityTypeFilter(e.target.value)}
              className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white font-semibold"
            >
              <option value="">الكل</option>
              <option value="SERVICE">الخدمات والنماذج</option>
              <option value="WORKFLOW">مسارات العمل</option>
            </select>
          </div>

          <div className="lg:col-span-2">
            <label className="block font-bold text-slate-700 mb-1">من تاريخ</label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full px-2.5 py-2 rounded-lg border border-slate-300"
            />
          </div>

          <div className="lg:col-span-2 flex items-center gap-2">
            <div className="flex-1">
              <label className="block font-bold text-slate-700 mb-1">إلى تاريخ</label>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg border border-slate-300"
              />
            </div>
            <button
              type="button"
              onClick={resetFilters}
              title="مسح الفلاتر"
              className="mt-5 p-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-slate-600 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {entityIdFilter && (
          <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#F0F7F4] border border-emerald-200 text-[#0B4F32] font-bold">
            <span>يتم حالياً عرض سجل التعديلات المصفّى على خدمة محددة فقط.</span>
            <button
              type="button"
              onClick={() => setEntityIdFilter("")}
              className="underline cursor-pointer"
            >
              عرض كل السجلات
            </button>
          </div>
        )}
      </div>

      {/* Audit Log Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-right">
            <thead className="bg-[#F8FAF9] border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-3 px-4 font-bold">التاريخ والوقت</th>
                <th className="py-3 px-4 font-bold">نوع العملية</th>
                <th className="py-3 px-4 font-bold">العنصر / الخدمة</th>
                <th className="py-3 px-4 font-bold">القائم بالعملية</th>
                <th className="py-3 px-4 font-bold">ملخص التغيير</th>
                <th className="py-3 px-4 font-bold text-left">التفاصيل</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    جاري تحميل سجل التدقيق...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500">
                    لا توجد حركات مسجلة مطابقة حتى الآن. أي إضافة أو تعديل أو حذف على الخدمات
                    والنماذج سيُوثّق هنا تلقائياً.
                  </td>
                </tr>
              ) : (
                logs.map((log) => {
                  const meta = ACTION_META[log.action] || ACTION_META.UPDATE;
                  const ActionIcon = meta.icon;
                  const isOpen = expandedId === log.id;
                  const dt = new Date(log.createdAt);

                  return (
                    <React.Fragment key={log.id}>
                      <tr className="hover:bg-slate-50/70 transition">
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="font-mono font-bold text-slate-800">
                            {dt.toLocaleDateString("ar-SA")}
                          </div>
                          <div className="font-mono text-[10px] text-slate-400">
                            {dt.toLocaleTimeString("ar-SA", {
                              hour: "2-digit",
                              minute: "2-digit",
                              second: "2-digit",
                            })}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border font-bold text-[11px] ${meta.bg} ${meta.text}`}
                          >
                            <ActionIcon className="w-3.5 h-3.5" />
                            {meta.label}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-1.5 font-bold text-slate-900">
                            {log.entityType === "WORKFLOW" ? (
                              <GitBranch className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                            ) : (
                              <Layers className="w-3.5 h-3.5 text-[#1B8354] shrink-0" />
                            )}
                            {log.entityType === "SERVICE" && log.action !== "DELETE" ? (
                              <Link
                                href={`/admin/services/${log.entityId}`}
                                className="hover:text-[#1B8354] hover:underline"
                              >
                                {log.entityName}
                              </Link>
                            ) : (
                              <span>{log.entityName}</span>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-400 mt-0.5">
                            {log.entityType === "WORKFLOW" ? "مسار عمل" : "خدمة ونموذج"}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-1.5 font-bold text-slate-800">
                            <User className="w-3.5 h-3.5 text-slate-400" />
                            <span>{log.actorName}</span>
                          </div>
                          <div className="font-mono text-[10px] text-slate-400 mt-0.5">
                            {log.actorEmail}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-slate-700 font-medium max-w-xs">
                          {log.summary}
                        </td>
                        <td className="py-3.5 px-4 text-left whitespace-nowrap">
                          {log.details.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setExpandedId(isOpen ? null : log.id)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:border-[#1B8354] text-slate-700 font-bold cursor-pointer"
                            >
                              <span>التفاصيل ({log.details.length})</span>
                              {isOpen ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                            </button>
                          )}
                        </td>
                      </tr>
                      {isOpen && (
                        <tr className="bg-[#F8FAF9]">
                          <td colSpan={6} className="px-6 py-4">
                            <div className="text-[11px] font-extrabold text-[#0B4F32] mb-2">
                              تفاصيل التغييرات المسجلة:
                            </div>
                            <ul className="space-y-1.5 pr-4 list-disc text-slate-700">
                              {log.details.map((line, i) => (
                                <li key={i} className="leading-relaxed font-medium">
                                  {line}
                                </li>
                              ))}
                            </ul>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
