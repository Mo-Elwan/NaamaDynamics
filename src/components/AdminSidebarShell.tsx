"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Inbox,
  Send,
  ChevronDown,
  ChevronLeft,
  Layers,
  GitBranch,
  ShieldCheck,
  Database,
  Plug,
  Globe,
  PanelRightClose,
  PanelRightOpen,
  Folder,
  ExternalLink,
  Settings,
  LogOut,
  History,
  BellRing,
} from "lucide-react";
import { NotificationBell } from "./NotificationBell";
import {
  AdminLoginScreen,
  AdminSession,
  clearAdminSession,
  readAdminSession,
} from "./AdminAuthGate";

interface SidebarSystem {
  id: string;
  code: string;
  nameAr: string;
  subGroups: Array<{ id: string; code: string; nameAr: string }>;
}

export function AdminSidebarShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [adminSession, setAdminSession] = useState<AdminSession | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [systems, setSystems] = useState<SidebarSystem[]>([]);
  const [expandedSys, setExpandedSys] = useState<Record<string, boolean>>({ ANAAM: true });
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    setAdminSession(readAdminSession());
    setAuthChecked(true);
  }, []);

  useEffect(() => {
    if (!adminSession) return;
    try {
      const cached = sessionStorage.getItem("naama_admin_systems_cache");
      if (cached) {
        const parsed = JSON.parse(cached) as SidebarSystem[];
        if (Array.isArray(parsed)) setSystems(parsed);
      }
    } catch {
      // ignore storage error
    }
    fetch("/api/systems")
      .then((r) => r.json())
      .then((list: SidebarSystem[]) => {
        if (Array.isArray(list)) {
          setSystems(list);
          try {
            sessionStorage.setItem("naama_admin_systems_cache", JSON.stringify(list));
          } catch {
            // ignore
          }
        }
      })
      .catch(() => {});
  }, [adminSession]);

  const toggleSys = (code: string) => {
    setExpandedSys((prev) => ({ ...prev, [code]: !prev[code] }));
  };

  const handleLogout = () => {
    clearAdminSession();
    setAdminSession(null);
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-[#F4F6F8] flex items-center justify-center">
        <div className="w-10 h-10 rounded-full border-4 border-[#0B4F32]/20 border-t-[#0B4F32] animate-spin" />
      </div>
    );
  }

  if (!adminSession) {
    return <AdminLoginScreen onSuccess={(sess) => setAdminSession(sess)} />;
  }

  return (
    <div className="min-h-screen flex bg-[#F4F6F8] text-slate-800">
      {/* Deep Forest Green Admin Sidebar (#0B4F32) matching user screenshot */}
      <aside
        className={`${
          collapsed ? "w-16" : "w-64"
        } bg-[#0B4F32] text-white shrink-0 flex flex-col transition-all duration-200 border-l border-[#083B25] sticky top-0 h-screen overflow-y-auto`}
      >
        {/* Top Logo + Collapse Toggle */}
        <div className="h-14 px-4 flex items-center justify-between border-b border-white/10 shrink-0">
          {!collapsed && (
            <Link href="/admin" className="flex items-center gap-2">
              <svg width="26" height="26" viewBox="0 0 36 36" fill="none" aria-hidden="true">
                <path d="M18 4L25 11V31L18 24V4Z" fill="#FFFFFF" />
                <path d="M10 10L16 16V31L10 25V10Z" fill="#A7F3D0" />
                <path d="M26 12L31 17V29L26 24V12Z" fill="#6EE7B7" />
              </svg>
              <div className="leading-none">
                <div className="text-lg font-extrabold text-white">نما</div>
                <div className="text-[9px] font-bold text-emerald-200 tracking-[0.2em]">NAAMA</div>
              </div>
            </Link>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="p-1.5 rounded-lg hover:bg-white/10 text-emerald-100 cursor-pointer"
            title={collapsed ? "توسيع القائمة" : "طي القائمة"}
          >
            {collapsed ? (
              <PanelRightOpen className="w-4 h-4" />
            ) : (
              <PanelRightClose className="w-4 h-4" />
            )}
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="p-2.5 space-y-1 text-xs flex-1">
          {/* Primary Inbox & Outbox */}
          <Link
            href="/admin"
            className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg font-bold transition ${
              pathname === "/admin"
                ? "bg-[#22A06B] text-white shadow-xs"
                : "text-emerald-100 hover:bg-white/10"
            }`}
          >
            <Inbox className="w-4 h-4 shrink-0" />
            {!collapsed && <span>الوارد</span>}
          </Link>

          <Link
            href="/admin/outbox"
            className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg font-bold transition ${
              pathname === "/admin/outbox"
                ? "bg-[#22A06B] text-white shadow-xs"
                : "text-emerald-100 hover:bg-white/10"
            }`}
          >
            <Send className="w-4 h-4 shrink-0" />
            {!collapsed && <span>الصادر</span>}
          </Link>

          {/* Ministry Systems Tree */}
          {!collapsed && (
            <div className="pt-3 pb-1 px-2 text-[10px] font-bold text-emerald-300/80 uppercase tracking-wider">
              أنظمة الوزارة
            </div>
          )}

          {systems.map((sys) => {
            const isOpen = Boolean(expandedSys[sys.code]);
            const isSysActive = pathname.startsWith(`/admin/systems/${sys.code}`);
            return (
              <div key={sys.id} className="space-y-0.5">
                <button
                  type="button"
                  onClick={() => toggleSys(sys.code)}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg font-semibold transition cursor-pointer ${
                    isSysActive || isOpen
                      ? "bg-[#198754] text-white"
                      : "text-emerald-100 hover:bg-white/10"
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <Layers className="w-4 h-4 shrink-0" />
                    {!collapsed && <span className="truncate">{sys.nameAr}</span>}
                  </span>
                  {!collapsed &&
                    (isOpen ? (
                      <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <ChevronLeft className="w-3.5 h-3.5 shrink-0" />
                    ))}
                </button>

                {!collapsed && isOpen && (
                  <div className="pr-4 pl-1 py-1 space-y-0.5 border-r border-emerald-700/70 mr-3">
                    <Link
                      href={`/admin/systems/${sys.code}`}
                      className={`flex items-center gap-2 px-2.5 py-1.5 rounded-md text-[11.5px] transition ${
                        pathname === `/admin/systems/${sys.code}`
                          ? "bg-white/15 text-white font-bold"
                          : "text-emerald-100/90 hover:bg-white/10"
                      }`}
                    >
                      <Settings className="w-3.5 h-3.5 shrink-0 text-emerald-300" />
                      <span>إدارة نظام {sys.nameAr}</span>
                    </Link>

                    {sys.subGroups.map((sg) => (
                      <Link
                        key={sg.id}
                        href={`/admin/systems/${sys.code}?subGroup=${sg.id}`}
                        className="flex items-center gap-2 px-2.5 py-1.5 rounded-md text-[11.5px] text-emerald-100/80 hover:bg-white/10 hover:text-white transition"
                      >
                        <Folder className="w-3.5 h-3.5 shrink-0 text-emerald-300/80" />
                        <span className="truncate">{sg.nameAr}</span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          {/* Central Platform Configuration */}
          {!collapsed && (
            <div className="pt-4 pb-1 px-2 text-[10px] font-bold text-emerald-300/80 uppercase tracking-wider">
              بناء الخدمات والحوكمة
            </div>
          )}

          {[
            { href: "/admin/services", label: "الخدمات والنماذج", icon: Layers },
            { href: "/admin/rules", label: "القواعد العامة والشروط", icon: ShieldCheck },
            { href: "/admin/workflows", label: "مسارات العمل والمراحل", icon: GitBranch },
            { href: "/admin/permissions", label: "المجموعات والصلاحيات", icon: ShieldCheck },
            { href: "/admin/lookups", label: "جداول الـ Lookups", icon: Database },
            { href: "/admin/integrations", label: "بوابة تكاملات WSO2", icon: Plug },
            { href: "/admin/notifications", label: "سجل الإشعارات", icon: BellRing },
            { href: "/admin/audit-logs", label: "سجل التدقيق والتعديلات", icon: History },
          ].map((item) => {
            const Icon = item.icon;
            const active = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-lg font-semibold transition ${
                  active
                    ? "bg-[#22A06B] text-white font-bold"
                    : "text-emerald-100 hover:bg-white/10"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {!collapsed && <span>{item.label}</span>}
              </Link>
            );
          })}
        </nav>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Clean White Admin Top Bar matching screenshot */}
        <header className="h-14 bg-white border-b border-slate-200 px-6 flex items-center justify-between sticky top-0 z-30">
          <div className="text-sm font-bold text-slate-800 flex items-center gap-2">
            <span>مرحباً بعودتك، محمد عبدالرحيم علوان</span>
            <span aria-hidden="true">👋</span>
          </div>

          <div className="flex items-center gap-4 text-xs">
            <NotificationBell audience="EMPLOYEE" />
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200 hover:border-[#1B8354] text-slate-700 hover:text-[#1B8354] font-semibold transition"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>البوابة الخارجية للمستفيد</span>
            </Link>
            <span className="inline-flex items-center gap-1 text-slate-600 font-medium">
              <Globe className="w-3.5 h-3.5" />
              العربية
            </span>
            <div className="flex items-center gap-2 pr-3 border-r border-slate-200">
              <div className="w-7 h-7 rounded-full bg-[#E6F4EC] text-[#1B8354] font-bold flex items-center justify-center">
                م
              </div>
              <span className="font-semibold text-slate-700 hidden sm:inline">
                {adminSession.role}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1 mr-1 px-2.5 py-1.5 rounded-md text-rose-600 hover:bg-rose-50 font-bold transition cursor-pointer"
                title="تسجيل الخروج"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden md:inline">خروج</span>
              </button>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-5 sm:p-6">{children}</main>

        {/* Subtle Internal Footer */}
        <footer className="px-6 py-3 border-t border-slate-200 bg-white text-[11px] text-slate-500 text-center">
          جميع الحقوق محفوظة لوزارة البيئة والمياه والزراعة، وكالة الوزارة لتقنية المعلومات والتحول
          الرقمي — البوابة الداخلية
        </footer>
      </div>
    </div>
  );
}
