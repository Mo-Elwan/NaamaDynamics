"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  Users,
  Globe,
  Clock,
  Zap,
  Coins,
  Calendar,
  MonitorSmartphone,
  Phone,
  Mail,
  CheckCircle2,
  GitBranch,
  FileText,
  ExternalLink,
  Cpu,
  UserCheck,
} from "lucide-react";
import type { GeneralRuleItem, ParsedService } from "@/lib/types";
import { BENEFICIARY_LABELS } from "@/lib/types";
import { buildServiceConditionLines } from "@/lib/general-rules-helper";
import { useNafath } from "@/components/NafathContext";

export default function ServiceCardDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { session, openNafathModal } = useNafath();
  const [service, setService] = useState<ParsedService | null>(null);
  const [generalRules, setGeneralRules] = useState<GeneralRuleItem[]>([]);
  const [allServices, setAllServices] = useState<Array<{ id: string; name: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"overview" | "steps" | "terms" | "docs">("overview");

  useEffect(() => {
    async function load() {
      try {
        const [srvRes, rulesRes, listRes] = await Promise.all([
          fetch(`/api/services/${params.id}`),
          fetch("/api/general-rules"),
          fetch("/api/services"),
        ]);
        if (srvRes.ok) {
          setService((await srvRes.json()) as ParsedService);
        }
        if (rulesRes.ok) {
          const rules = await rulesRes.json();
          if (Array.isArray(rules)) setGeneralRules(rules);
        }
        if (listRes.ok) {
          const list = await listRes.json();
          if (Array.isArray(list)) {
            setAllServices(
              list.map((s: { id: string; name: string }) => ({
                id: s.id,
                name: s.name,
              }))
            );
          }
        }
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [params.id]);

  const handleRequestService = () => {
    if (!service) return;
    if (session && service.beneficiaryTypes.includes(session.accountType)) {
      router.push(`/services/${service.id}/apply`);
      return;
    }
    openNafathModal({
      allowedTypes: service.beneficiaryTypes,
      onAuthenticated: () => {
        router.push(`/services/${service.id}/apply`);
      },
    });
  };

  if (loading) {
    return (
      <div className="max-w-[1360px] mx-auto px-6 py-16">
        <div className="h-48 bg-slate-100 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (!service) {
    return (
      <div className="max-w-[1360px] mx-auto px-6 py-20 text-center space-y-4">
        <h2 className="text-xl font-bold text-slate-800">الخدمة غير موجودة</h2>
        <Link href="/" className="inline-block px-5 py-2 bg-[#1B8354] text-white rounded-lg text-sm">
          العودة لدليل الخدمات
        </Link>
      </div>
    );
  }

  return (
    <div>
      {/* Exact Naama Service Card Mint Hero (matching image_2.png) */}
      <section className="bg-[#F0F7F4] border-b border-emerald-100">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Right Content (8 cols) */}
            <div className="lg:col-span-8 space-y-4">
              <div className="text-xs text-slate-500 flex flex-wrap items-center gap-1.5">
                <Link href="/" className="hover:text-[#1B8354]">
                  الرئيسية
                </Link>
                <span>›</span>
                <Link href="/" className="hover:text-[#1B8354]">
                  دليل الخدمات الإلكترونية
                </Link>
                <span>›</span>
                <span className="text-slate-700 font-medium">{service.name}</span>
              </div>

              <div className="flex flex-wrap items-start justify-between gap-4">
                <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 leading-snug">
                  {service.name}
                </h1>
                <button
                  onClick={handleRequestService}
                  className="px-6 py-2.5 rounded-md bg-[#1B8354] hover:bg-[#146C43] text-white text-sm font-bold shadow-xs transition shrink-0 cursor-pointer"
                >
                  طلب الخدمة
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {service.tags.map((tag, idx) => (
                  <span
                    key={idx}
                    className="px-3 py-1 rounded bg-white/90 border border-emerald-200 text-slate-600 text-xs font-medium"
                  >
                    {tag}
                  </span>
                ))}
              </div>

              <p className="text-sm text-slate-700 leading-relaxed pt-1">{service.description}</p>

              <div className="pt-1">
                <span className="inline-flex items-center gap-1.5 text-xs text-[#1B8354] font-semibold">
                  <span>اتفاقية مستوى الخدمة</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content + Left Sticky Metadata Card (exact match to image_2.png) */}
      <section className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Right 8 cols: Tabs */}
          <div className="lg:col-span-8">
            <div className="border-b border-slate-200 flex items-center gap-6 overflow-x-auto">
              {[
                { key: "overview", label: "نظرة عامة" },
                { key: "steps", label: "آلية المعالجة والخطوات" },
                { key: "terms", label: "الشروط" },
                { key: "docs", label: "المستندات المطلوبة" },
              ].map((tab) => {
                const active = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    onClick={() => setActiveTab(tab.key as typeof activeTab)}
                    className={`pb-3.5 text-sm font-semibold whitespace-nowrap border-b-2 transition cursor-pointer ${
                      active
                        ? "border-[#1B8354] text-slate-900"
                        : "border-transparent text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="py-6 text-sm text-slate-700 leading-relaxed">
              {activeTab === "overview" && (
                <div className="space-y-4">
                  <p className="whitespace-pre-line">{service.overview || service.description}</p>
                  <div className="p-4 rounded-lg bg-[#F0F7F4] border border-emerald-100">
                    <h3 className="font-bold text-[#1B8354] mb-1.5">آلية معالجة الطلب بعد التقديم</h3>
                    <p className="text-slate-700 text-xs leading-relaxed">
                      {service.processingMechanism}
                    </p>
                  </div>
                </div>
              )}

              {activeTab === "steps" && (
                <div className="space-y-5">
                  <div>
                    <h3 className="font-bold text-slate-900 mb-3">
                      تسلسل معالجة الطلب في محرك سير العمل (Workflow)
                    </h3>
                    <div className="space-y-3">
                      {service.workflowSteps
                        .filter(
                          (step) =>
                            step.type !== "WSO2" &&
                            !step.name.includes("WSO2") &&
                            !step.name.includes("التحقق الآلي") &&
                            !step.name.includes("معاد") &&
                            !step.name.includes("إرجاع") &&
                            !step.name.includes("مرفوض")
                        )
                        .map((step, index) => (
                        <div
                          key={step.id}
                          className="flex items-start gap-3.5 p-4 rounded-lg border border-slate-200 bg-white"
                        >
                          <div
                            className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                              step.type === "WSO2"
                                ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
                                : "bg-[#E6F4EC] text-[#1B8354] border border-emerald-200"
                            }`}
                          >
                            {index + 1}
                          </div>
                          <div className="flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-slate-900">{step.name}</span>
                              {step.type === "WSO2" ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[11px] font-semibold">
                                  <Cpu className="w-3 h-3" />
                                  تكامل آلي عبر WSO2
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F0F7F4] text-[#1B8354] text-[11px] font-semibold">
                                  <UserCheck className="w-3 h-3" />
                                  {step.assignedRole || "مراجعة موظف"}
                                </span>
                              )}
                            </div>
                            {step.description && (
                              <p className="text-xs text-slate-500 mt-1">{step.description}</p>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {activeTab === "terms" && (() => {
                const targetTypes = session?.accountType
                  ? [session.accountType]
                  : service.beneficiaryTypes;
                return (
                  <div className="space-y-5">
                    {targetTypes.map((bType) => {
                      const dynamicLines = buildServiceConditionLines(
                        service.eligibilityRules,
                        generalRules,
                        bType,
                        allServices
                      );
                      if (dynamicLines.length === 0) return null;
                      return (
                        <div
                          key={bType}
                          className="p-4 rounded-xl bg-[#F0F7F4]/80 border border-emerald-200 space-y-2.5"
                        >
                          <div className="text-xs font-extrabold text-[#146C43]">
                            شروط الأهلية والتحقق ({BENEFICIARY_LABELS[bType]}):
                          </div>
                          <ul className="space-y-2">
                            {dynamicLines.map((line, i) => (
                              <li key={i} className="flex items-start gap-2 text-sm text-slate-800">
                                <CheckCircle2 className="w-4 h-4 text-[#1B8354] mt-0.5 shrink-0" />
                                <span>{line}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      );
                    })}
                    <ul className="space-y-3">
                      {service.terms.map((term, idx) => (
                        <li key={idx} className="flex items-start gap-2.5">
                          <CheckCircle2 className="w-4 h-4 text-[#1B8354] mt-0.5 shrink-0" />
                          <span>{term}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })()}

              {activeTab === "docs" && (
                <div className="space-y-3">
                  {service.requiredDocs.length === 0 ? (
                    <p className="text-slate-500">لا توجد مستندات إضافية مطلوبة لهذه الخدمة.</p>
                  ) : (
                    service.requiredDocs.map((doc, idx) => (
                      <div
                        key={idx}
                        className="flex items-center gap-2.5 p-3 rounded-lg bg-slate-50 border border-slate-200"
                      >
                        <FileText className="w-4 h-4 text-[#1B8354] shrink-0" />
                        <span>{doc}</span>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Left 4 cols: Naama Service Info Sidebar Card */}
          <aside className="lg:col-span-4 lg:-mt-28">
            <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 space-y-5">
              <div className="space-y-4">
                <InfoRow
                  icon={<Users className="w-4 h-4 text-[#1B8354]" />}
                  value={service.beneficiaryTypes.map((b) => BENEFICIARY_LABELS[b]).join(" ، ")}
                  label="العملاء المستهدفين"
                />
                <InfoRow
                  icon={<Globe className="w-4 h-4 text-[#1B8354]" />}
                  value="العربية / الإنجليزية"
                  label="لغة الخدمة"
                />
                <InfoRow
                  icon={<Clock className="w-4 h-4 text-[#1B8354]" />}
                  value={service.slaDuration}
                  label="المدة الزمنية"
                />
                <InfoRow
                  icon={<Zap className="w-4 h-4 text-[#1B8354]" />}
                  value={service.responseTime}
                  label="مدة التجاوب"
                />
                <InfoRow
                  icon={<Coins className="w-4 h-4 text-[#1B8354]" />}
                  value={service.fees}
                  label="رسوم الخدمة"
                />
                <InfoRow
                  icon={<Calendar className="w-4 h-4 text-[#1B8354]" />}
                  value={service.launchDate}
                  label="تاريخ إطلاق الخدمة"
                />
                <InfoRow
                  icon={<MonitorSmartphone className="w-4 h-4 text-[#1B8354]" />}
                  value="منصة نما"
                  label="قنوات تقديم الخدمة"
                />
                <InfoRow
                  icon={<GitBranch className="w-4 h-4 text-[#1B8354]" />}
                  value={`${service.workflowSteps.length} مراحل (${service.formSchema.length} خطوات نموذج)`}
                  label="هيكل الخدمة الديناميكي"
                />
              </div>

              <div className="border-t border-slate-100 pt-4 space-y-3 text-xs text-slate-600">
                <div className="flex items-center gap-2">
                  <Phone className="w-4 h-4 text-[#1B8354]" />
                  <span>الهاتف الموحد: 939</span>
                </div>
                <div className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-[#1B8354]" />
                  <span>E-services@mewa.gov.sa</span>
                </div>
              </div>

              <button
                onClick={handleRequestService}
                className="w-full py-2.5 rounded-md bg-[#1B8354] hover:bg-[#146C43] text-white text-sm font-bold transition cursor-pointer"
              >
                بدء تقديم الخدمة عبر نفاذ
              </button>
            </div>
          </aside>
        </div>
      </section>
    </div>
  );
}

function InfoRow({
  icon,
  value,
  label,
}: {
  icon: React.ReactNode;
  value: string;
  label: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="w-8 h-8 rounded-lg bg-[#F0F7F4] flex items-center justify-center shrink-0 mt-0.5">
        {icon}
      </div>
      <div className="leading-snug">
        <div className="text-sm font-bold text-slate-900">{value}</div>
        <div className="text-xs text-slate-500">{label}</div>
      </div>
    </div>
  );
}
