"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Lock,
  User,
  Eye,
  EyeOff,
  ShieldCheck,
  AlertCircle,
  ExternalLink,
  LogIn,
} from "lucide-react";

export const ADMIN_STORAGE_KEY = "naama_admin_session_v1";
export const ADMIN_SAVED_CREDS_KEY = "naama_admin_saved_creds_v1";

export interface AdminSession {
  username: string;
  displayName: string;
  role: string;
  loggedInAt: string;
}

export function readAdminSession(): AdminSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw =
      window.localStorage.getItem(ADMIN_STORAGE_KEY) ||
      window.sessionStorage.getItem(ADMIN_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AdminSession;
  } catch {
    return null;
  }
}

export function clearAdminSession(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(ADMIN_STORAGE_KEY);
    window.sessionStorage.removeItem(ADMIN_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function AdminLoginScreen({
  onSuccess,
}: {
  onSuccess: (session: AdminSession) => void;
}) {
  const [username, setUsername] = useState<string>(() => {
    if (typeof window === "undefined") return "";
    try {
      const saved = window.localStorage.getItem(ADMIN_SAVED_CREDS_KEY);
      if (saved) return (JSON.parse(saved) as { username?: string }).username || "";
    } catch {
      // ignore
    }
    return "";
  });

  const [password, setPassword] = useState<string>(() => {
    if (typeof window === "undefined") return "";
    try {
      const saved = window.localStorage.getItem(ADMIN_SAVED_CREDS_KEY);
      if (saved) return (JSON.parse(saved) as { password?: string }).password || "";
    } catch {
      // ignore
    }
    return "";
  });

  const [rememberMe, setRememberMe] = useState<boolean>(true);
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedUser = username.trim();
    if (trimmedUser === "admin" && password === "1234") {
      const session: AdminSession = {
        username: "admin",
        displayName: "محمد عبدالرحيم علوان",
        role: "مدير النظام",
        loggedInAt: new Date().toISOString(),
      };

      try {
        if (rememberMe) {
          window.localStorage.setItem(ADMIN_STORAGE_KEY, JSON.stringify(session));
          window.localStorage.setItem(
            ADMIN_SAVED_CREDS_KEY,
            JSON.stringify({ username: trimmedUser, password })
          );
          window.sessionStorage.removeItem(ADMIN_STORAGE_KEY);
        } else {
          window.sessionStorage.setItem(ADMIN_STORAGE_KEY, JSON.stringify(session));
          window.localStorage.removeItem(ADMIN_STORAGE_KEY);
          window.localStorage.removeItem(ADMIN_SAVED_CREDS_KEY);
        }
      } catch {
        // ignore storage errors
      }

      onSuccess(session);
      return;
    }

    setError("اسم المستخدم أو كلمة المرور غير صحيحة. يرجى التحقق والمحاولة مرة أخرى.");
  };

  return (
    <div
      dir="rtl"
      className="min-h-screen bg-[#F4F6F8] flex flex-col justify-between text-slate-800"
    >
      {/* Top thin brand bar */}
      <div className="h-1.5 bg-gradient-to-l from-[#0B4F32] via-[#1B8354] to-[#22A06B]" />

      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-4xl bg-white rounded-2xl border border-slate-200 shadow-lg overflow-hidden grid grid-cols-1 md:grid-cols-12">
          {/* Right Panel: Deep Forest Green Admin Brand Identity (#0B4F32) */}
          <div className="md:col-span-5 bg-[#0B4F32] text-white p-8 flex flex-col justify-between relative overflow-hidden">
            {/* Subtle decorative geometric circles */}
            <div className="absolute -bottom-16 -left-16 w-48 h-48 rounded-full bg-white/5 pointer-events-none" />
            <div className="absolute -top-12 -right-12 w-36 h-36 rounded-full bg-[#22A06B]/20 pointer-events-none" />

            <div className="relative z-10 space-y-6">
              {/* Naama Logo */}
              <div className="flex items-center gap-3">
                <svg width="38" height="38" viewBox="0 0 36 36" fill="none" aria-hidden="true">
                  <path d="M18 4L25 11V31L18 24V4Z" fill="#FFFFFF" />
                  <path d="M10 10L16 16V31L10 25V10Z" fill="#A7F3D0" />
                  <path d="M26 12L31 17V29L26 24V12Z" fill="#6EE7B7" />
                </svg>
                <div className="leading-none">
                  <div className="text-2xl font-extrabold text-white">نما</div>
                  <div className="text-[10px] font-bold text-emerald-200 tracking-[0.22em] mt-0.5">
                    NAAMA ADMIN
                  </div>
                </div>
              </div>

              <div className="space-y-2.5 pt-2">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 text-emerald-100 text-[11px] font-bold">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#6EE7B7]" />
                  <span>بوابة الموظفين ومدراء النظام</span>
                </div>
                <h1 className="text-xl font-extrabold leading-relaxed">
                  البوابة الداخلية لإدارة الخدمات ومسارات العمل
                </h1>
                <p className="text-xs text-emerald-100/85 leading-relaxed">
                  إدارة صندوق الوارد والصادر، تصميم الخدمات والنماذج الديناميكية، مسارات العمل
                  المتغيرة، جداول الـ Lookups، وتكاملات WSO2 في مكان واحد.
                </p>
              </div>
            </div>

            <div className="relative z-10 pt-8 mt-6 border-t border-white/15 space-y-2">
              <div className="text-[11px] text-emerald-200/90 font-medium">
                وزارة البيئة والمياه والزراعة
              </div>
              <div className="text-[10px] text-emerald-200/70">
                وكالة الوزارة لتقنية المعلومات والتحول الرقمي
              </div>
            </div>
          </div>

          {/* Left Panel: Clean White Login Form */}
          <div className="md:col-span-7 p-7 sm:p-10 flex flex-col justify-center">
            <div className="space-y-1.5 mb-7">
              <h2 className="text-xl font-extrabold text-slate-900">تسجيل دخول الموظف</h2>
              <p className="text-xs text-slate-500">
                أدخل اسم المستخدم وكلمة المرور للوصول إلى لوحة التحكم الداخلية.
              </p>
            </div>

            {error && (
              <div className="mb-5 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2 font-semibold">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="admin-username"
                  className="block text-xs font-bold text-slate-700 mb-1.5"
                >
                  اسم المستخدم
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="admin-username"
                    type="text"
                    autoComplete="username"
                    required
                    dir="ltr"
                    value={username}
                    onChange={(e) => {
                      setUsername(e.target.value);
                      setError(null);
                    }}
                    placeholder="admin"
                    className="w-full pr-10 pl-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-right font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1B8354] focus:ring-2 focus:ring-[#1B8354]/15 transition"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="admin-password"
                  className="block text-xs font-bold text-slate-700 mb-1.5"
                >
                  كلمة المرور
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="admin-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    dir="ltr"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setError(null);
                    }}
                    placeholder="••••"
                    className="w-full pr-10 pl-10 py-2.5 rounded-lg border border-slate-300 text-sm text-right font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1B8354] focus:ring-2 focus:ring-[#1B8354]/15 transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    title={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Remember Me / Save Password Checkbox */}
              <div className="flex items-center justify-between pt-1">
                <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-700 select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 accent-[#1B8354] rounded cursor-pointer"
                  />
                  <span>حفظ كلمة المرور وتذكر تسجيلي (عدم الطلب في كل مرة)</span>
                </label>
              </div>

              <button
                type="submit"
                className="w-full mt-2 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#0B4F32] hover:bg-[#1B8354] text-white text-sm font-bold shadow-xs transition cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>تسجيل الدخول</span>
              </button>
            </form>

            <div className="mt-7 pt-5 border-t border-slate-100 flex items-center justify-between text-xs">
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-slate-500 hover:text-[#1B8354] font-semibold transition"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>العودة للبوابة الخارجية للمستفيد</span>
              </Link>
              <span className="text-[11px] text-slate-400">دخول آمن • البوابة الداخلية</span>
            </div>
          </div>
        </div>
      </main>

      <footer className="px-6 py-3 text-[11px] text-slate-500 text-center">
        جميع الحقوق محفوظة لوزارة البيئة والمياه والزراعة — البوابة الداخلية لمنصة نما
      </footer>
    </div>
  );
}
