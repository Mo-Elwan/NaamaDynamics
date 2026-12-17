"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Search, ArrowLeft } from "lucide-react";
import type { BeneficiaryStatus, BeneficiaryType, ParsedRequest } from "@/lib/types";
import { BENEFICIARY_STATUS_META } from "@/lib/types";

export default function MyRequestsPage() {
  const [requests, setRequests] = useState<ParsedRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [accountTab, setAccountTab] = useState<"ALL" | BeneficiaryType>("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 250);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setLoading(true);
      try {
        const params = new URLSearchParams({ includeDrafts: "1" });
        if (accountTab !== "ALL") params.set("applicantType", accountTab);
        if (statusFilter !== "ALL") params.set("beneficiaryStatus", statusFilter);
        if (debouncedSearch.trim()) params.set("q", debouncedSearch.trim());
        const res = await fetch(`/api/requests?${params.toString()}`, {
          signal: controller.signal,
        });
        setRequests((await res.json()) as ParsedRequest[]);
      } catch {
        // ignore abort
      } finally {
        setLoading(false);
      }
    }
    load();
    return () => controller.abort();
  }, [accountTab, statusFilter, debouncedSearch]);

  return (
    <div>
      {/* Exact Naama My Requests Mint Header (matching image.png) */}
      <section className="bg-[#F0F7F4] border-b border-emerald-100">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 pt-8 pb-0">
          <div className="text-xs text-slate-500 flex items-center gap-1.5 mb-2">
            <Link href="/" className="hover:text-[#1B8354]">
              الرئيسية
            </Link>
            <span>›</span>
            <span className="text-slate-700 font-medium">طلباتي</span>
          </div>
          <h1 className="text-3xl font-extrabold text-slate-900 mb-8">طلباتي</h1>

          {/* Horizontal Underline Tabs */}
          <div className="flex items-center gap-6 overflow-x-auto">
            {[
              { key: "ALL", label: "جميع الطلبات" },
              { key: "INDIVIDUAL", label: "طلبات الأفراد" },
              { key: "BUSINESS", label: "طلبات قطاع الأعمال" },
              { key: "GOVERNMENT", label: "طلبات الجهات الحكومية" },
              { key: "VISITOR", label: "طلبات زوار المملكة" },
              { key: "VOLUNTARY", label: "طلبات الجمعيات التطوعية" },
            ].map((t) => {
              const active = accountTab === t.key;
              return (
                <button
                  key={t.key}
                  onClick={() => setAccountTab(t.key as typeof accountTab)}
                  className={`pb-3 text-sm font-semibold whitespace-nowrap border-b-2 transition cursor-pointer ${
                    active
                      ? "border-[#1B8354] text-slate-900 font-bold"
                      : "border-transparent text-slate-500 hover:text-slate-800"
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Filter Bar + Table (matching image.png) */}
      <section className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="text-sm font-bold text-slate-800">
          الطلبات المسجلة{" "}
          <span className="text-slate-400 font-normal">({requests.length}) طلب</span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[260px] max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="بحث برقم الطلب أو اسم الخدمة..."
              className="w-full pr-9 pl-3 py-2 rounded-md border border-slate-300 text-xs focus:outline-none focus:border-[#1B8354]"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3.5 py-2 rounded-md border border-slate-300 bg-white text-xs text-slate-700 focus:outline-none focus:border-[#1B8354]"
          >
            <option value="ALL">كل الحالات</option>
            <option value="DRAFT">مسودة</option>
            <option value="UNDER_REVIEW">تحت الإجراء</option>
            <option value="RETURNED_TO_BENEFICIARY">تم إرجاع الطلب للمستفيد</option>
            <option value="AWAITING_PAYMENT">بانتظار الدفع</option>
            <option value="COMPLETED">الطلب مكتمل</option>
          </select>
        </div>

        <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-[#F4F6F5] border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-3.5 px-4 font-bold">عنوان الطلب</th>
                  <th className="py-3.5 px-4 font-bold">الحالة</th>
                  <th className="py-3.5 px-4 font-bold">رقم الحساب / الهوية</th>
                  <th className="py-3.5 px-4 font-bold">رقم الطلب</th>
                  <th className="py-3.5 px-4 font-bold">تاريخ الطلب</th>
                  <th className="py-3.5 px-4 font-bold text-left">الإجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-400">
                      جاري تحميل الطلبات...
                    </td>
                  </tr>
                ) : requests.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-500">
                      لا توجد طلبات مطابقة حالياً.{" "}
                      <Link href="/" className="text-[#1B8354] font-bold underline">
                        تصفح دليل الخدمات لتقديم طلب جديد
                      </Link>
                    </td>
                  </tr>
                ) : (
                  requests.map((r) => {
                    const benStatus: BeneficiaryStatus =
                      r.beneficiaryStatus ||
                      (r.status === "DRAFT"
                        ? "DRAFT"
                        : r.status === "RETURNED_FOR_EDIT"
                          ? "RETURNED_TO_BENEFICIARY"
                          : r.status === "COMPLETED" || r.status === "REJECTED"
                            ? "COMPLETED"
                            : "UNDER_REVIEW");
                    const meta =
                      BENEFICIARY_STATUS_META[benStatus] ||
                      BENEFICIARY_STATUS_META.UNDER_REVIEW;
                    const actionLabel =
                      benStatus === "DRAFT"
                        ? "استكمال المسودة"
                        : benStatus === "AWAITING_PAYMENT"
                          ? "الدفع والمتابعة"
                          : benStatus === "RETURNED_TO_BENEFICIARY"
                            ? "تعديل وإعادة الإرسال"
                            : "التفاصيل";
                    return (
                      <tr key={r.id} className="hover:bg-slate-50/70 transition">
                        <td className="py-4 px-4">
                          <Link
                            href={`/requests/${r.id}`}
                            className="font-bold text-[#1B8354] hover:underline text-sm"
                          >
                            {r.serviceName}
                          </Link>
                        </td>
                        <td className="py-4 px-4">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold ${meta.bg} ${meta.text}`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                              {meta.label}
                            </span>
                            {benStatus === "COMPLETED" && r.finalOutcomeLabel && (
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  r.finalOutcomeLabel === "مرفوض"
                                    ? "bg-rose-100 text-rose-800"
                                    : r.finalOutcomeLabel === "مغلق"
                                      ? "bg-slate-200 text-slate-800"
                                      : "bg-emerald-100 text-emerald-800"
                                }`}
                              >
                                {r.finalOutcomeLabel}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-4 px-4 font-mono text-slate-700">
                          {r.applicantNationalId}
                        </td>
                        <td className="py-4 px-4 font-mono font-bold text-slate-900">
                          {r.requestNumber}
                        </td>
                        <td className="py-4 px-4 font-mono text-slate-600">
                          {new Date(r.createdAt).toISOString().split("T")[0].replace(/-/g, "/")}
                        </td>
                        <td className="py-4 px-4 text-left">
                          <Link
                            href={`/requests/${r.id}`}
                            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded bg-[#182A36] hover:bg-slate-800 text-white text-xs font-bold transition"
                          >
                            <span>{actionLabel}</span>
                            <ArrowLeft className="w-3.5 h-3.5" />
                          </Link>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
