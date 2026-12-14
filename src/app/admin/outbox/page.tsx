"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Send, ArrowLeft } from "lucide-react";
import type { ParsedRequest } from "@/lib/types";
import { BENEFICIARY_LABELS, REQUEST_STATUS_META } from "@/lib/types";

export default function AdminOutboxPage() {
  const [requests, setRequests] = useState<ParsedRequest[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/requests")
      .then((r) => r.json())
      .then((list: ParsedRequest[]) => {
        if (Array.isArray(list)) {
          setRequests(
            list.filter((r) => r.status === "COMPLETED" || r.status === "REJECTED")
          );
        }
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-5 text-xs">
      <div className="flex items-center gap-2 text-base font-extrabold text-slate-800">
        <Send className="w-5 h-5 text-[#1B8354]" />
        <h1>الصادر (الطلبات المكتملة والمغلقة)</h1>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs">
        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-right">
            <thead className="bg-[#F4F6F5] border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-3 px-3 font-bold">إسم الخدمة</th>
                <th className="py-3 px-3 font-bold">رقم الطلب</th>
                <th className="py-3 px-3 font-bold">الحالة النهائية</th>
                <th className="py-3 px-3 font-bold">اسم المستفيد</th>
                <th className="py-3 px-3 font-bold">نوع الحساب</th>
                <th className="py-3 px-3 font-bold">تاريخ الإغلاق</th>
                <th className="py-3 px-3 font-bold text-left">التفاصيل</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    جاري التحميل...
                  </td>
                </tr>
              ) : requests.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    لا توجد طلبات صادرة حتى الآن
                  </td>
                </tr>
              ) : (
                requests.map((r) => {
                  const meta = REQUEST_STATUS_META[r.status] || REQUEST_STATUS_META.COMPLETED;
                  return (
                    <tr key={r.id} className="hover:bg-slate-50/80">
                      <td className="py-3.5 px-3 font-bold text-slate-900">{r.serviceName}</td>
                      <td className="py-3.5 px-3 font-mono font-bold text-[#1B8354]">
                        {r.requestNumber}
                      </td>
                      <td className="py-3.5 px-3">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${meta.bg} ${meta.text}`}
                        >
                          {meta.label}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-slate-800">{r.applicantName}</td>
                      <td className="py-3.5 px-3 text-slate-600">
                        {BENEFICIARY_LABELS[r.applicantType]}
                      </td>
                      <td className="py-3.5 px-3 font-mono text-slate-500">
                        {new Date(r.updatedAt).toISOString().split("T")[0]}
                      </td>
                      <td className="py-3.5 px-3 text-left">
                        <Link
                          href={`/admin/requests/${r.id}`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-[#182A36] text-white font-bold"
                        >
                          <span>عرض</span>
                          <ArrowLeft className="w-3 h-3" />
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
    </div>
  );
}
