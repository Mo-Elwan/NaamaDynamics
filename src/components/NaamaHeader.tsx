"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Search,
  LogOut,
  RefreshCw,
  Bell,
  Shield,
  Briefcase,
  Sliders,
  FileText,
  Layers,
  Eye,
  Type,
} from "lucide-react";
import { useNafath } from "./NafathContext";
import { BENEFICIARY_LABELS } from "@/lib/types";

export function NaamaHeader() {
  const pathname = usePathname();
  const { session, logout, openNafathModal } = useNafath();

  const isCatalog = pathname === "/" || pathname.startsWith("/services");
  const isMyRequests = pathname.startsWith("/my-requests");
  const isEmployee = pathname.startsWith("/employee");
  const isAdmin = pathname.startsWith("/admin");

  return (
    <header className="w-full bg-white border-b border-slate-200 sticky top-0 z-40">
      {/* Row 1: Saudi Digital Government Bar */}
      <div className="bg-[#F4F6F5] border-b border-slate-200/80 text-xs text-slate-600">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-8 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center justify-center w-5 h-3.5 rounded-[2px] bg-[#006C35] text-[8px] text-white font-bold">
              SA
            </span>
            <span>موقع حكومي مسجل لدى هيئة الحكومة الرقمية</span>
            <span className="text-[#1B8354] font-medium hidden sm:inline">كيف تتحقق؟</span>
          </div>
          <div className="flex items-center gap-3 text-slate-500">
            <Eye className="w-3.5 h-3.5" />
            <Type className="w-3.5 h-3.5" />
            <span className="text-[11px] bg-emerald-100 text-[#1B8354] px-2 py-0.5 rounded font-semibold">
              نسخة POC ديناميكية
            </span>
          </div>
        </div>
      </div>

      {/* Row 2: User Utility Bar */}
      <div className="border-b border-slate-100 bg-white">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-11 flex items-center justify-between text-xs">
          <div className="flex items-center gap-4">
            {session ? (
              <div className="flex items-center gap-2.5">
                <div className="leading-tight">
                  <div className="font-bold text-slate-800 text-[13px]">{session.fullName}</div>
                  <div className="text-[11px] text-slate-500">
                    {session.orgName || `هوية: ${session.nationalId}`}
                  </div>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-[#E6F4EC] text-[#1B8354] font-semibold text-[11px]">
                  {BENEFICIARY_LABELS[session.accountType]}
                </span>
              </div>
            ) : (
              <button
                onClick={() => openNafathModal()}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#E6F4EC] text-[#1B8354] font-semibold hover:bg-emerald-100 transition"
              >
                <Shield className="w-3.5 h-3.5" />
                تسجيل الدخول عبر نفاذ
              </button>
            )}

            <div className="hidden md:flex items-center gap-4 text-slate-600 pr-3 border-r border-slate-200">
              <Link
                href="/my-requests"
                className={`hover:text-[#1B8354] transition ${isMyRequests ? "text-[#1B8354] font-bold" : ""}`}
              >
                طلباتي
              </Link>
              <Link
                href="/employee"
                className={`hover:text-[#1B8354] transition ${isEmployee ? "text-[#1B8354] font-bold" : ""}`}
              >
                صندوق الموظف
              </Link>
              <Link
                href="/admin"
                className={`hover:text-[#1B8354] transition ${isAdmin ? "text-[#1B8354] font-bold" : ""}`}
              >
                استوديو الأدمن
              </Link>
            </div>
          </div>

          <div className="flex items-center gap-3 text-slate-600">
            <Bell className="w-4 h-4 text-slate-400 hidden sm:block" />
            <button
              onClick={() => openNafathModal()}
              className="inline-flex items-center gap-1 hover:text-[#1B8354] font-medium transition"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>تبديل الحساب</span>
            </button>
            {session && (
              <button
                onClick={logout}
                className="inline-flex items-center gap-1 text-rose-600 hover:text-rose-700 font-medium transition"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>تسجيل الخروج</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Row 3: Main Naama Navigation Bar */}
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 sm:gap-6 h-full">
          {/* Naama Brand Emblem */}
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <div className="flex items-center gap-1">
              <svg width="34" height="34" viewBox="0 0 36 36" fill="none" aria-hidden="true">
                <path d="M18 4L25 11V31L18 24V4Z" fill="#1B8354" />
                <path d="M10 10L16 16V31L10 25V10Z" fill="#2E9D68" />
                <path d="M26 12L31 17V29L26 24V12Z" fill="#146C43" />
              </svg>
              <div className="leading-none">
                <div className="text-2xl font-extrabold text-[#1B8354] tracking-tight">نما</div>
                <div className="text-[10px] font-bold text-[#146C43] tracking-[0.22em]">NAAMA</div>
              </div>
            </div>
          </Link>

          {/* Main Nav Links */}
          <nav className="flex items-center h-full text-[13.5px] font-medium">
            <Link
              href="/"
              className={`h-full px-3.5 flex items-center gap-1.5 transition ${
                isCatalog
                  ? "bg-[#1B8354] text-white font-semibold"
                  : "text-slate-700 hover:text-[#1B8354]"
              }`}
            >
              <Layers className="w-4 h-4" />
              <span>دليل الخدمات الإلكترونية</span>
            </Link>

            <Link
              href="/my-requests"
              className={`h-full px-3.5 flex items-center gap-1.5 transition ${
                isMyRequests
                  ? "bg-[#1B8354] text-white font-semibold"
                  : "text-slate-700 hover:text-[#1B8354]"
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>طلباتي</span>
            </Link>

            <Link
              href="/employee"
              className={`h-full px-3.5 flex items-center gap-1.5 transition ${
                isEmployee
                  ? "bg-[#1B8354] text-white font-semibold"
                  : "text-slate-700 hover:text-[#1B8354]"
              }`}
            >
              <Briefcase className="w-4 h-4" />
              <span>بوابة الموظف</span>
            </Link>

            <Link
              href="/admin"
              className={`h-full px-3.5 flex items-center gap-1.5 transition ${
                isAdmin
                  ? "bg-[#1B8354] text-white font-semibold"
                  : "text-slate-700 hover:text-[#1B8354]"
              }`}
            >
              <Sliders className="w-4 h-4" />
              <span>استوديو الأدمن</span>
            </Link>
          </nav>
        </div>

        {/* Left Search Input (visual parity with Naama) */}
        <div className="hidden lg:flex items-center relative w-56">
          <Search className="w-4 h-4 text-slate-400 absolute right-3 pointer-events-none" />
          <input
            type="text"
            readOnly
            onClick={() => (window.location.href = "/")}
            placeholder="ابحث هنا ..."
            className="w-full pr-9 pl-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#1B8354] cursor-pointer"
          />
        </div>
      </div>
    </header>
  );
}
