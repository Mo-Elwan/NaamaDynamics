"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  BellRing,
  Mail,
  MessageSquare,
  Bell,
  Search,
  RefreshCw,
  ArrowLeft,
} from "lucide-react";
import type { NotificationLogItem } from "@/lib/types";

const CHANNEL_BADGE: Record<string, { label: string; cls: string }> = {
  IN_APP: { label: "داخل المنصة", cls: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  SMS: { label: "رسالة نصية SMS", cls: "bg-sky-50 text-sky-800 border-sky-200" },
  EMAIL: { label: "بريد إلكتروني", cls: "bg-indigo-50 text-indigo-800 border-indigo-200" },
};

export default function AdminNotificationsPage() {
  const [items, setItems] = useState<NotificationLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [audience, setAudience] = useState("ALL");
  const [channel, setChannel] = useState("ALL");
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: "100" });
      if (audience !== "ALL") params.set("audience", audience);
      if (channel !== "ALL") params.set("channel", channel);
      if (search.trim()) params.set("q", search.trim());
      const res = await fetch(`/api/notifications?${params.toString()}`);
      if (res.ok) {
        const data = (await res.json()) as { items: NotificationLogItem[] };
        setItems(data.items || []);
      }
    } finally {
      setLoading(false);
    }
  }, [audience, channel, search]);

  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [load]);

  return (
    <div className="space-y-5 text-xs">
      <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
            <BellRing className="w-5 h-5 text-[#1B8354]" />
            سجل الإشعارات التلقائية (SMS / Email / داخل المنصة)
          </h1>
          <p className="text-slate-500 mt-1">
            متابعة كافة الإشعارات المرسلة تلقائياً من محرك سير العمل للمستفيدين والموظفين.
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 font-bold text-slate-700 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          تحديث السجل
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث برقم الطلب أو المستلم أو نص الإشعار..."
            className="w-full pr-9 pl-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-[#1B8354]"
          />
        </div>
        <select
          value={audience}
          onChange={(e) => setAudience(e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-300 bg-white font-semibold"
        >
          <option value="ALL">جميع المستلمين</option>
          <option value="BENEFICIARY">المستفيد الخارجي</option>
          <option value="EMPLOYEE">الموظفين</option>
        </select>
        <select
          value={channel}
          onChange={(e) => setChannel(e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-300 bg-white font-semibold"
        >
          <option value="ALL">جميع القنوات</option>
          <option value="SMS">SMS</option>
          <option value="EMAIL">Email</option>
          <option value="IN_APP">داخل المنصة</option>
        </select>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right">
            <thead className="bg-[#F4F6F5] border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-3 px-4 font-bold">الوقت</th>
                <th className="py-3 px-4 font-bold">القناة</th>
                <th className="py-3 px-4 font-bold">الفئة</th>
                <th className="py-3 px-4 font-bold">المستلم والوجهة</th>
                <th className="py-3 px-4 font-bold">الإشعار والرسالة</th>
                <th className="py-3 px-4 font-bold">المرحلة</th>
                <th className="py-3 px-4 font-bold text-left">الطلب</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    جاري تحميل سجل الإشعارات...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    لا توجد إشعارات مرسلة مطابقة حالياً.
                  </td>
                </tr>
              ) : (
                items.map((n) => {
                  const ch = CHANNEL_BADGE[n.channel] || CHANNEL_BADGE.IN_APP;
                  return (
                    <tr key={n.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4 font-mono text-slate-500 whitespace-nowrap">
                        {new Date(n.createdAt).toLocaleString("ar-SA")}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${ch.cls}`}
                        >
                          {n.channel === "SMS" && <MessageSquare className="w-3 h-3" />}
                          {n.channel === "EMAIL" && <Mail className="w-3 h-3" />}
                          {n.channel === "IN_APP" && <Bell className="w-3 h-3" />}
                          {ch.label}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap font-bold">
                        {n.audience === "BENEFICIARY" ? "مستفيد" : "موظف"}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900">{n.recipientName}</div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {n.recipientTarget}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 max-w-md">
                        <div className="font-bold text-slate-900">{n.title}</div>
                        <div className="text-slate-600 mt-0.5 leading-relaxed">{n.message}</div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-600">{n.stageName || "—"}</td>
                      <td className="py-3.5 px-4 text-left whitespace-nowrap">
                        {n.requestId ? (
                          <Link
                            href={`/admin/requests/${n.requestId}`}
                            className="inline-flex items-center gap-1 px-3 py-1 rounded bg-[#182A36] text-white font-bold hover:bg-slate-800"
                          >
                            <span>#{n.requestNumber}</span>
                            <ArrowLeft className="w-3 h-3" />
                          </Link>
                        ) : (
                          "—"
                        )}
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
