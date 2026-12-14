"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Search,
  Clock,
  Users,
  Coins,
  ArrowLeft,
  PlusCircle,
  GitBranch,
  Sparkles,
  CheckCircle2,
} from "lucide-react";
import type { BeneficiaryType, ParsedService } from "@/lib/types";
import { BENEFICIARY_LABELS } from "@/lib/types";

export default function ServiceCatalogPage() {
  const [services, setServices] = useState<ParsedService[]>([]);
  const [loading, setLoading] = useState(true);
  const [beneficiary, setBeneficiary] = useState<"ALL" | BeneficiaryType>("ALL");
  const [search, setSearch] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setLoading(true);
      try {
        const params = new URLSearchParams({ status: "PUBLISHED" });
        if (beneficiary !== "ALL") params.set("beneficiary", beneficiary);
        if (search.trim()) params.set("q", search.trim());
        const res = await fetch(`/api/services?${params.toString()}`, {
          signal: controller.signal,
        });
        const data = (await res.json()) as ParsedService[];
        setServices(data);
      } catch {
        // ignore abort
      } finally {
        setLoading(false);
      }
    }
    load();
    return () => controller.abort();
  }, [beneficiary, search]);

  return (
    <div>
      {/* Naama Mint Hero Section */}
      <section className="bg-[#F0F7F4] border-b border-emerald-100">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-10">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <div className="text-xs text-slate-500 flex items-center gap-1.5">
                <span>الرئيسية</span>
                <span>›</span>
                <span className="text-[#1B8354] font-semibold">دليل الخدمات الإلكترونية</span>
              </div>
              <h1 className="text-3xl font-extrabold text-slate-900">دليل الخدمات الإلكترونية</h1>
              <p className="text-sm text-slate-600 leading-relaxed">
                تصفح جميع الخدمات الإلكترونية المنشورة ديناميكياً عبر محرك نما. أي خدمة يتم إنشاؤها
                وتعديل حقولها ومسار إجراءاتها وتكاملاتها من استوديو الأدمن تظهر هنا فوراً بنفس الهوية
                الموحدة.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/admin/services/new"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#1B8354] hover:bg-[#146C43] text-white text-sm font-semibold shadow-xs transition"
              >
                <PlusCircle className="w-4 h-4" />
                إنشاء خدمة ديناميكية جديدة
              </Link>
              <Link
                href="/admin"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white border border-slate-300 hover:border-[#1B8354] text-slate-700 text-sm font-semibold transition"
              >
                <Sparkles className="w-4 h-4 text-[#1B8354]" />
                إدارة الخدمات والمسارات
              </Link>
            </div>
          </div>

          {/* Search + Beneficiary Filter Tabs */}
          <div className="mt-8 flex flex-col md:flex-row items-stretch md:items-center gap-3">
            <div className="relative flex-1 max-w-xl">
              <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ابحث باسم الخدمة أو الوصف أو التصنيف..."
                className="w-full pr-10 pl-4 py-2.5 bg-white border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-[#1B8354] focus:ring-2 focus:ring-[#1B8354]/15"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(["ALL", "INDIVIDUAL", "BUSINESS", "GOVERNMENT"] as const).map((type) => {
                const active = beneficiary === type;
                return (
                  <button
                    key={type}
                    onClick={() => setBeneficiary(type)}
                    className={`px-4 py-2 rounded-lg text-xs font-semibold transition border ${
                      active
                        ? "bg-[#1B8354] text-white border-[#1B8354]"
                        : "bg-white text-slate-700 border-slate-200 hover:border-[#1B8354]"
                    }`}
                  >
                    {type === "ALL" ? "جميع الفئات" : BENEFICIARY_LABELS[type]}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Services Grid */}
      <section className="max-w-[1360px] mx-auto px-4 sm:px-6 py-10">
        <div className="flex items-center justify-between mb-6">
          <div className="text-sm text-slate-600">
            إجمالي الخدمات المتاحة:{" "}
            <span className="font-bold text-slate-900">{services.length}</span> خدمة
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-64 rounded-xl border border-slate-200 bg-slate-50 animate-pulse"
              />
            ))}
          </div>
        ) : services.length === 0 ? (
          <div className="text-center py-16 bg-slate-50 rounded-xl border border-dashed border-slate-300">
            <p className="text-slate-600 font-medium">لا توجد خدمات منشورة مطابقة للبحث حالياً.</p>
            <Link
              href="/admin/services/new"
              className="inline-flex items-center gap-2 mt-4 px-5 py-2.5 rounded-lg bg-[#1B8354] text-white text-sm font-semibold"
            >
              <PlusCircle className="w-4 h-4" />
              صمم أول خدمة الآن
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {services.map((service) => (
              <div
                key={service.id}
                className="bg-white rounded-xl border border-slate-200 hover:border-[#1B8354]/60 hover:shadow-md transition flex flex-col justify-between overflow-hidden"
              >
                <div className="p-6 space-y-4">
                  {/* Tags */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {service.tags.slice(0, 2).map((tag, idx) => (
                      <span
                        key={idx}
                        className="px-2.5 py-0.5 rounded-full bg-[#F0F7F4] text-[#1B8354] text-[11px] font-semibold"
                      >
                        {tag}
                      </span>
                    ))}
                    <span className="mr-auto text-[11px] text-slate-400 font-mono">
                      v{service.version}
                    </span>
                  </div>

                  {/* Title & Desc */}
                  <div>
                    <h2 className="text-lg font-bold text-slate-900 leading-snug mb-2">
                      {service.name}
                    </h2>
                    <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                      {service.description}
                    </p>
                  </div>

                  {/* Meta Info */}
                  <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-100 text-xs text-slate-600">
                    <div className="flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-[#1B8354]" />
                      <span className="truncate">
                        {service.beneficiaryTypes.map((b) => BENEFICIARY_LABELS[b]).join("، ")}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[#1B8354]" />
                      <span>{service.slaDuration}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Coins className="w-3.5 h-3.5 text-[#1B8354]" />
                      <span>{service.fees}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <GitBranch className="w-3.5 h-3.5 text-[#1B8354]" />
                      <span>{service.workflowSteps.length} خطوات معالجة</span>
                    </div>
                  </div>
                </div>

                {/* Card Footer */}
                <div className="px-6 py-4 bg-[#F8FAF9] border-t border-slate-100 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 text-[11px] text-[#1B8354] font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    متاحة إلكترونياً
                  </span>
                  <Link
                    href={`/services/${service.id}`}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#1B8354] hover:bg-[#146C43] text-white text-xs font-semibold transition"
                  >
                    <span>عرض بطاقة الخدمة</span>
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
