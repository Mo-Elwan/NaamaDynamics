"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck, Mail, MessageSquare, ExternalLink } from "lucide-react";
import type { NotificationLogItem } from "@/lib/types";

const CHANNEL_LABEL: Record<string, { label: string; cls: string }> = {
  IN_APP: { label: "داخل المنصة", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  SMS: { label: "SMS", cls: "bg-sky-50 text-sky-700 border-sky-200" },
  EMAIL: { label: "بريد", cls: "bg-indigo-50 text-indigo-700 border-indigo-200" },
};

export function NotificationBell({
  audience,
}: {
  audience: "BENEFICIARY" | "EMPLOYEE";
}) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationLogItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/notifications?audience=${audience}&limit=20`);
      if (res.ok) {
        const data = (await res.json()) as {
          items: NotificationLogItem[];
          unreadCount: number;
        };
        setItems(data.items || []);
        setUnreadCount(data.unreadCount || 0);
      }
    } catch {
      // ignore network error
    }
  }, [audience]);

  useEffect(() => {
    load();
    const timer = setInterval(load, 25000);
    return () => clearInterval(timer);
  }, [load]);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const markRead = async (id: string) => {
    setItems((prev) => prev.map((x) => (x.id === id ? { ...x, isRead: true } : x)));
    setUnreadCount((c) => Math.max(0, c - 1));
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    }).catch(() => {});
  };

  const markAllRead = async () => {
    setItems((prev) => prev.map((x) => ({ ...x, isRead: true })));
    setUnreadCount(0);
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAllRead: true, audience }),
    }).catch(() => {});
  };

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) load();
        }}
        className="relative p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 hover:text-[#1B8354] transition cursor-pointer"
        title="الإشعارات"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -left-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[10px] font-extrabold flex items-center justify-center">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute left-0 mt-2 w-80 sm:w-96 bg-white rounded-xl border border-slate-200 shadow-2xl z-50 overflow-hidden text-right">
          <div className="px-4 py-3 bg-[#F8FAF9] border-b border-slate-200 flex items-center justify-between gap-2">
            <div className="text-xs font-extrabold text-slate-900">
              الإشعارات ({unreadCount} غير مقروء)
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllRead}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1B8354] hover:underline cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                تحديد الكل كمقروء
              </button>
            )}
          </div>

          <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
            {items.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                لا توجد إشعارات حالياً.
              </div>
            ) : (
              items.map((n) => {
                const ch = CHANNEL_LABEL[n.channel] || CHANNEL_LABEL.IN_APP;
                const href = n.requestId
                  ? audience === "EMPLOYEE"
                    ? `/admin/requests/${n.requestId}`
                    : `/requests/${n.requestId}`
                  : "#";
                return (
                  <Link
                    key={n.id}
                    href={href}
                    onClick={() => {
                      if (!n.isRead) markRead(n.id);
                      setOpen(false);
                    }}
                    className={`block p-3.5 hover:bg-slate-50 transition space-y-1 ${
                      n.isRead ? "bg-white" : "bg-emerald-50/40"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                        {!n.isRead && (
                          <span className="w-2 h-2 rounded-full bg-[#1B8354] shrink-0" />
                        )}
                        {n.title}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[9px] font-bold shrink-0 ${ch.cls}`}
                      >
                        {n.channel === "SMS" && <MessageSquare className="w-2.5 h-2.5" />}
                        {n.channel === "EMAIL" && <Mail className="w-2.5 h-2.5" />}
                        {ch.label}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 leading-relaxed line-clamp-2">
                      {n.message}
                    </p>
                    <div className="flex items-center justify-between text-[10px] text-slate-400 pt-0.5">
                      <span>{n.recipientTarget}</span>
                      <span className="font-mono">
                        {new Date(n.createdAt).toLocaleTimeString("ar-SA", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                  </Link>
                );
              })
            )}
          </div>

          {audience === "EMPLOYEE" && (
            <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 text-center">
              <Link
                href="/admin/notifications"
                onClick={() => setOpen(false)}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#1B8354] hover:underline"
              >
                <span>عرض سجل الإشعارات الكامل (SMS / Email)</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
