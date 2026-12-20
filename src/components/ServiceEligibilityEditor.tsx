"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ShieldCheck,
  Building2,
  User,
  Users,
  Plus,
  X,
  FileCheck2,
  ExternalLink,
} from "lucide-react";
import {
  BENEFICIARY_LABELS,
  type BeneficiaryType,
  type FormStep,
  type GeneralRuleItem,
  type ServiceEligibilityConfig,
  type ServiceGeneralRuleBinding,
} from "@/lib/types";
import {
  COMMON_ISIC_PRESETS,
  NATIONALITY_OPTIONS,
} from "@/lib/general-rules-helper";
import { ServiceFeeRulesEditor } from "./ServiceFeeRulesEditor";

interface ServiceEligibilityEditorProps {
  currentServiceId?: string;
  beneficiaryTypes: BeneficiaryType[];
  value: ServiceEligibilityConfig;
  onChange: (next: ServiceEligibilityConfig) => void;
  feesText?: string;
  formSchema?: FormStep[];
  lookupTables?: Array<{ code: string; name: string; parentTableCode?: string | null }>;
  connectors?: Array<{
    id: string;
    name: string;
    endpointPath: string;
    httpMethod: string;
    requestTemplate: string;
  }>;
  onJumpToCardFees?: () => void;
}

export function ServiceEligibilityEditor({
  currentServiceId,
  beneficiaryTypes,
  value,
  onChange,
  feesText = "مجاناً",
  formSchema = [],
  lookupTables = [],
  connectors = [],
  onJumpToCardFees,
}: ServiceEligibilityEditorProps) {
  const [rules, setRules] = useState<GeneralRuleItem[]>([]);
  const [allServices, setAllServices] = useState<
    Array<{ id: string; code: string; name: string }>
  >([]);
  const [isicInput, setIsicInput] = useState("");
  const [serviceSearch, setServiceSearch] = useState("");

  useEffect(() => {
    fetch("/api/general-rules")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) setRules(data);
      })
      .catch(() => {});

    fetch("/api/services")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setAllServices(
            data
              .filter((s: { id: string }) => s.id !== currentServiceId)
              .map((s: { id: string; code: string; name: string }) => ({
                id: s.id,
                code: s.code,
                name: s.name,
              }))
          );
        }
      })
      .catch(() => {});
  }, [currentServiceId]);

  const bindings = value.generalRules || [];
  const prereq = value.prerequisiteService || {
    enabled: false,
    requiredServiceIds: [],
    matchMode: "ANY" as const,
  };

  const getBinding = (ruleCode: string): ServiceGeneralRuleBinding | undefined =>
    bindings.find((b) => b.ruleCode === ruleCode);

  const upsertBinding = (
    rule: GeneralRuleItem,
    patch: Partial<ServiceGeneralRuleBinding>
  ) => {
    const existing = getBinding(rule.code);
    const base: ServiceGeneralRuleBinding = existing || {
      ruleCode: rule.code,
      enabled: false,
      minAge:
        typeof rule.defaultParams?.minAge === "number"
          ? rule.defaultParams.minAge
          : 18,
      nationalityMode: "ALL",
      allowedNationalities: ["SA"],
      requireCrActivity: true,
      allowedIsicCodes: [],
    };
    const updated = { ...base, ...patch };
    const nextList = existing
      ? bindings.map((b) => (b.ruleCode === rule.code ? updated : b))
      : [...bindings, updated];
    onChange({ ...value, generalRules: nextList });
  };

  const addIsicCode = (rule: GeneralRuleItem, codeToAdd: string) => {
    const clean = codeToAdd.trim();
    if (!clean) return;
    const b = getBinding(rule.code);
    const current = b?.allowedIsicCodes || [];
    if (!current.includes(clean)) {
      upsertBinding(rule, {
        enabled: true,
        requireCrActivity: true,
        allowedIsicCodes: [...current, clean],
      });
    }
    setIsicInput("");
  };

  const removeIsicCode = (rule: GeneralRuleItem, codeToRemove: string) => {
    const b = getBinding(rule.code);
    const current = b?.allowedIsicCodes || [];
    upsertBinding(rule, {
      allowedIsicCodes: current.filter((c) => c !== codeToRemove),
    });
  };

  const toggleNationality = (rule: GeneralRuleItem, natCode: string) => {
    const b = getBinding(rule.code);
    const current = b?.allowedNationalities || ["SA"];
    const next = current.includes(natCode)
      ? current.filter((c) => c !== natCode)
      : [...current, natCode];
    upsertBinding(rule, {
      nationalityMode: "SPECIFIC",
      allowedNationalities: next,
    });
  };

  const togglePrereqService = (srvId: string) => {
    const current = prereq.requiredServiceIds || [];
    const next = current.includes(srvId)
      ? current.filter((id) => id !== srvId)
      : [...current, srvId];
    onChange({
      ...value,
      prerequisiteService: {
        ...prereq,
        enabled: true,
        requiredServiceIds: next,
      },
    });
  };

  const hasBusiness = beneficiaryTypes.includes("BUSINESS");
  const hasIndividual = beneficiaryTypes.includes("INDIVIDUAL");

  const filteredServices = allServices.filter(
    (s) =>
      !serviceSearch.trim() ||
      s.name.toLowerCase().includes(serviceSearch.trim().toLowerCase()) ||
      s.code.toLowerCase().includes(serviceSearch.trim().toLowerCase())
  );

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#F0F7F4] border border-emerald-200 flex items-center justify-center text-[#1B8354]">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-extrabold text-sm text-slate-900">
              القواعد العامة وشروط الأهلية المسبقة للخدمة
            </h3>
            <p className="text-[11px] text-slate-500">
              اختر القواعد العامة المطلوبة وحدد معاملاتها (العمر، الجنسية، نشاط السجل التجاري ISIC، أو اشتراط ترخيص سابق من خدمة أخرى).
            </p>
          </div>
        </div>
        <Link
          href="/admin/rules"
          target="_blank"
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-[#1B8354] hover:border-emerald-300 font-bold"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          إدارة مكتبة القواعد العامة
        </Link>
      </div>

      {/* 1. General Rules Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {rules
          .filter((r) => r.isActive)
          .map((rule) => {
            const b = getBinding(rule.code);
            const checked = Boolean(b?.enabled);
            const allowedList = rule.allowedBeneficiaries || [];
            const scopeInactive =
              allowedList.length > 0 &&
              !allowedList.some((bt) => beneficiaryTypes.includes(bt));

            return (
              <div
                key={rule.id}
                className={`rounded-xl border p-3.5 space-y-3 transition ${
                  checked
                    ? "bg-[#F0F7F4]/60 border-[#1B8354]/50"
                    : "bg-slate-50/50 border-slate-200"
                } ${scopeInactive ? "opacity-60" : ""}`}
              >
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) =>
                      upsertBinding(rule, { enabled: e.target.checked })
                    }
                    className="accent-[#1B8354] w-4 h-4 mt-0.5 shrink-0"
                  />
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-extrabold text-slate-900">
                        {rule.nameAr}
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {allowedList.length >= 5 ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-[#146C43] border border-emerald-200 text-[10px] font-bold">
                            <Users className="w-3 h-3" />
                            جميع الفئات (5)
                          </span>
                        ) : (
                          allowedList.map((bt) => (
                            <span
                              key={bt}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-50 text-sky-800 border border-sky-200 text-[10px] font-bold"
                            >
                              {bt === "BUSINESS" ? (
                                <Building2 className="w-3 h-3" />
                              ) : (
                                <User className="w-3 h-3" />
                              )}
                              {BENEFICIARY_LABELS[bt] || bt}
                            </span>
                          ))
                        )}
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {rule.description}
                    </p>
                  </div>
                </label>

                {/* Rule-specific parameters when enabled */}
                {checked && rule.paramType === "MIN_AGE" && (
                  <div className="pr-6 pt-2 border-t border-emerald-200/60 flex flex-wrap items-center gap-3">
                    <label className="font-bold text-slate-700">
                      الحد الأدنى للعمر المطلوب:
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={b?.minAge ?? 18}
                      onChange={(e) =>
                        upsertBinding(rule, {
                          minAge: Number(e.target.value) || 18,
                        })
                      }
                      className="w-20 px-2.5 py-1 rounded-lg border border-slate-300 bg-white font-bold text-center"
                    />
                    <span className="text-slate-500">سنة فأكثر</span>
                    <div className="flex items-center gap-1">
                      {[18, 21, 25].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => upsertBinding(rule, { minAge: preset })}
                          className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                            (b?.minAge ?? 18) === preset
                              ? "bg-[#1B8354] text-white"
                              : "bg-white border border-slate-200 text-slate-600"
                          }`}
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {checked && rule.paramType === "NATIONALITIES" && (
                  <div className="pr-6 pt-2 border-t border-emerald-200/60 space-y-2">
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer font-bold">
                        <input
                          type="radio"
                          name={`nat-mode-${rule.code}`}
                          checked={(b?.nationalityMode || "ALL") === "ALL"}
                          onChange={() =>
                            upsertBinding(rule, { nationalityMode: "ALL" })
                          }
                          className="accent-[#1B8354]"
                        />
                        <span>لا يشترط جنسية محددة (متاح للجميع)</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer font-bold">
                        <input
                          type="radio"
                          name={`nat-mode-${rule.code}`}
                          checked={b?.nationalityMode === "SPECIFIC"}
                          onChange={() =>
                            upsertBinding(rule, {
                              nationalityMode: "SPECIFIC",
                              allowedNationalities:
                                b?.allowedNationalities?.length
                                  ? b.allowedNationalities
                                  : ["SA"],
                            })
                          }
                          className="accent-[#1B8354]"
                        />
                        <span>تحديد جنسيات معينة</span>
                      </label>
                    </div>

                    {b?.nationalityMode === "SPECIFIC" && (
                      <div className="flex flex-wrap gap-2">
                        {NATIONALITY_OPTIONS.map((nat) => {
                          const selected = (
                            b.allowedNationalities || []
                          ).includes(nat.code);
                          return (
                            <button
                              key={nat.code}
                              type="button"
                              onClick={() => toggleNationality(rule, nat.code)}
                              className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer ${
                                selected
                                  ? "bg-[#1B8354] text-white border-[#1B8354]"
                                  : "bg-white text-slate-600 border-slate-200"
                              }`}
                            >
                              {nat.label}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {checked && rule.paramType === "ISIC_CODES" && (
                  <div className="pr-6 pt-2 border-t border-emerald-200/60 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="font-bold text-slate-700">
                        هل تتطلب الخدمة نشاطاً تجارياً محدداً؟
                      </span>
                      <label className="inline-flex items-center gap-1 cursor-pointer font-bold">
                        <input
                          type="radio"
                          name={`isic-req-${rule.code}`}
                          checked={b?.requireCrActivity !== false}
                          onChange={() =>
                            upsertBinding(rule, { requireCrActivity: true })
                          }
                          className="accent-[#1B8354]"
                        />
                        <span>نعم</span>
                      </label>
                      <label className="inline-flex items-center gap-1 cursor-pointer font-bold">
                        <input
                          type="radio"
                          name={`isic-req-${rule.code}`}
                          checked={b?.requireCrActivity === false}
                          onChange={() =>
                            upsertBinding(rule, { requireCrActivity: false })
                          }
                          className="accent-[#1B8354]"
                        />
                        <span>لا</span>
                      </label>
                    </div>

                    {b?.requireCrActivity !== false && (
                      <div className="space-y-2">
                        <div className="flex gap-1.5">
                          <input
                            value={isicInput}
                            onChange={(e) => setIsicInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                addIsicCode(rule, isicInput);
                              }
                            }}
                            placeholder="أدخل رمز النشاط ISIC (مثال: 0146)"
                            dir="ltr"
                            className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-mono"
                          />
                          <button
                            type="button"
                            onClick={() => addIsicCode(rule, isicInput)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#182A36] text-white font-bold cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            إضافة
                          </button>
                        </div>

                        {/* Selected ISIC chips */}
                        {(b?.allowedIsicCodes || []).length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {(b?.allowedIsicCodes || []).map((c) => (
                              <span
                                key={c}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-indigo-600 text-white font-mono text-[10px] font-bold"
                              >
                                {c}
                                <button
                                  type="button"
                                  onClick={() => removeIsicCode(rule, c)}
                                  className="hover:text-rose-200 cursor-pointer"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </span>
                            ))}
                          </div>
                        )}

                        {/* Quick Presets */}
                        <div className="flex flex-wrap items-center gap-1">
                          <span className="text-[10px] text-slate-400 ml-1">
                            أنشطة شائعة:
                          </span>
                          {COMMON_ISIC_PRESETS.map((p) => (
                            <button
                              key={p.code}
                              type="button"
                              onClick={() => addIsicCode(rule, p.code)}
                              className="px-2 py-0.5 rounded bg-white border border-slate-200 hover:border-indigo-300 text-[10px] text-slate-600 cursor-pointer"
                            >
                              + {p.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {checked && rule.paramType === "ALLOW_BOOLEAN" && (() => {
                  const isDraftRule = rule.code === "MULTIPLE_DRAFTS_POLICY";
                  const currentVal = isDraftRule
                    ? Boolean(b?.allowMultipleDrafts)
                    : Boolean(b?.allowConcurrentInProgress);
                  const setVal = (allow: boolean) => {
                    if (isDraftRule) {
                      upsertBinding(rule, { allowMultipleDrafts: allow });
                    } else {
                      upsertBinding(rule, { allowConcurrentInProgress: allow });
                    }
                  };
                  return (
                    <div className="pr-6 pt-2 border-t border-emerald-200/60 flex flex-wrap items-center gap-4">
                      <span className="font-bold text-slate-700">سياسة الخدمة:</span>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer font-bold text-rose-800">
                        <input
                          type="radio"
                          name={`allow-bool-${rule.code}`}
                          checked={!currentVal}
                          onChange={() => setVal(false)}
                          className="accent-[#1B8354]"
                        />
                        <span>
                          {isDraftRule
                            ? "عدم السماح (مسودة واحدة فقط)"
                            : "عدم السماح (منع التكرار قيد المعالجة)"}
                        </span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer font-bold text-[#146C43]">
                        <input
                          type="radio"
                          name={`allow-bool-${rule.code}`}
                          checked={currentVal}
                          onChange={() => setVal(true)}
                          className="accent-[#1B8354]"
                        />
                        <span>
                          {isDraftRule
                            ? "السماح بأكثر من مسودة"
                            : "السماح بتكرار الطلب قيد المعالجة"}
                        </span>
                      </label>
                    </div>
                  );
                })()}

                {checked && rule.paramType === "DRAFT_EXPIRATION" && (() => {
                  const expireDays = Math.max(
                    1,
                    Number(b?.draftExpireDays ?? rule.defaultParams?.draftExpireDays ?? 30) || 30
                  );
                  const notifyBefore =
                    b?.notifyBeforeDraftDelete !== undefined
                      ? Boolean(b.notifyBeforeDraftDelete)
                      : Boolean(rule.defaultParams?.notifyBeforeDraftDelete ?? true);
                  const maxNotifyDays = Math.max(1, expireDays - 1);
                  const notifyDays = Math.max(
                    1,
                    Math.min(
                      maxNotifyDays,
                      Number(
                        b?.notifyBeforeDraftDeleteDays ??
                          rule.defaultParams?.notifyBeforeDraftDeleteDays ??
                          3
                      ) || 3
                    )
                  );
                  return (
                    <div className="pr-6 pt-2.5 border-t border-emerald-200/60 space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="font-bold text-slate-700">
                          حذف المسودة تلقائياً إذا تجاوزت:
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={365}
                          value={expireDays}
                          onChange={(e) => {
                            const nextExpire = Math.max(
                              1,
                              Math.min(365, Number(e.target.value) || 1)
                            );
                            upsertBinding(rule, {
                              draftExpireDays: nextExpire,
                              notifyBeforeDraftDeleteDays: Math.min(
                                notifyDays,
                                Math.max(1, nextExpire - 1)
                              ),
                            });
                          }}
                          className="w-20 px-2.5 py-1 rounded-lg border border-slate-300 bg-white font-bold text-center"
                        />
                        <span className="text-slate-600 font-bold">يوم</span>
                        <div className="flex items-center gap-1">
                          {[7, 14, 30, 60, 90].map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() =>
                                upsertBinding(rule, {
                                  draftExpireDays: preset,
                                  notifyBeforeDraftDeleteDays: Math.min(
                                    notifyDays,
                                    Math.max(1, preset - 1)
                                  ),
                                })
                              }
                              className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                                expireDays === preset
                                  ? "bg-[#1B8354] text-white"
                                  : "bg-white border border-slate-200 text-slate-600"
                              }`}
                            >
                              {preset}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <label className="inline-flex items-center gap-1.5 cursor-pointer font-bold text-slate-800">
                          <input
                            type="checkbox"
                            checked={notifyBefore}
                            onChange={(e) =>
                              upsertBinding(rule, {
                                notifyBeforeDraftDelete: e.target.checked,
                                draftExpireDays: expireDays,
                                notifyBeforeDraftDeleteDays: notifyDays,
                              })
                            }
                            className="accent-[#1B8354] w-4 h-4"
                          />
                          <span>إرسال تنبيه للمستفيد قبل الحذف</span>
                        </label>

                        {notifyBefore && expireDays > 1 && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-slate-600">قبل الحذف بـ</span>
                            <input
                              type="number"
                              min={1}
                              max={maxNotifyDays}
                              value={notifyDays}
                              onChange={(e) => {
                                const nextNotify = Math.max(
                                  1,
                                  Math.min(maxNotifyDays, Number(e.target.value) || 1)
                                );
                                upsertBinding(rule, {
                                  notifyBeforeDraftDelete: true,
                                  draftExpireDays: expireDays,
                                  notifyBeforeDraftDeleteDays: nextNotify,
                                });
                              }}
                              className="w-16 px-2 py-1 rounded-lg border border-slate-300 bg-white font-bold text-center"
                            />
                            <span className="text-slate-600 font-bold">يوم</span>
                            <div className="flex items-center gap-1">
                              {[1, 3, 5, 7]
                                .filter((p) => p <= maxNotifyDays)
                                .map((preset) => (
                                  <button
                                    key={preset}
                                    type="button"
                                    onClick={() =>
                                      upsertBinding(rule, {
                                        notifyBeforeDraftDelete: true,
                                        draftExpireDays: expireDays,
                                        notifyBeforeDraftDeleteDays: preset,
                                      })
                                    }
                                    className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                                      notifyDays === preset
                                        ? "bg-amber-600 text-white"
                                        : "bg-white border border-slate-200 text-slate-600"
                                    }`}
                                  >
                                    {preset}
                                  </button>
                                ))}
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="text-[11px] rounded-lg px-2.5 py-1.5 bg-white/80 border border-emerald-200 text-slate-600">
                        {notifyBefore && expireDays > 1 ? (
                          <span>
                            سيتم إرسال تنبيه للمستفيد بعد{" "}
                            <strong className="text-amber-700">
                              {expireDays - notifyDays} يوم
                            </strong>{" "}
                            من آخر تعديل (قبل الحذف بـ{" "}
                            <strong className="text-amber-700">{notifyDays} يوم</strong>
                            )، ثم تُحذف المسودة نهائياً بعد{" "}
                            <strong className="text-rose-700">{expireDays} يوم</strong>.
                          </span>
                        ) : (
                          <span>
                            سيتم حذف المسودة نهائياً بعد{" "}
                            <strong className="text-rose-700">{expireDays} يوم</strong>{" "}
                            من آخر تعديل{" "}
                            <strong className="text-slate-800">
                              دون إرسال تنبيه مسبق
                            </strong>
                            .
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>
            );
          })}
      </div>

      {/* 2. Service-Specific Prerequisite License Rule */}
      <div
        className={`rounded-xl border p-4 space-y-3 transition ${
          prereq.enabled
            ? "bg-amber-50/50 border-amber-300"
            : "bg-slate-50/60 border-slate-200"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={prereq.enabled}
              onChange={(e) =>
                onChange({
                  ...value,
                  prerequisiteService: {
                    ...prereq,
                    enabled: e.target.checked,
                  },
                })
              }
              className="accent-[#1B8354] w-4 h-4"
            />
            <FileCheck2 className="w-4 h-4 text-amber-700" />
            <div>
              <div className="font-extrabold text-slate-900">
                التحقق من وجود ترخيص سابق ساري (مرتبط بخدمة أخرى)
              </div>
              <div className="text-[11px] text-slate-500">
                تُحدد مع كل خدمة: يشترط حصول المستفيد مسبقاً على ترخيص/شهادة سارية من الخدمة المختارة أدناه.
              </div>
            </div>
          </label>

          {prereq.enabled && (
            <select
              value={prereq.matchMode || "ANY"}
              onChange={(e) =>
                onChange({
                  ...value,
                  prerequisiteService: {
                    ...prereq,
                    matchMode: e.target.value as "ANY" | "ALL",
                  },
                })
              }
              className="px-3 py-1.5 rounded-lg border border-amber-300 bg-white font-bold text-slate-700"
            >
              <option value="ANY">يكفي وجود رخصة واحدة من الخدمات المحددة</option>
              <option value="ALL">يشترط وجود رخص سارية لجميع الخدمات المحددة</option>
            </select>
          )}
        </div>

        {prereq.enabled && (
          <div className="space-y-2.5 pt-2 border-t border-amber-200/70">
            <input
              value={serviceSearch}
              onChange={(e) => setServiceSearch(e.target.value)}
              placeholder="ابحث باسم الخدمة المطلوبة أو رمزها..."
              className="w-full sm:w-80 px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-48 overflow-y-auto p-1">
              {filteredServices.map((srv) => {
                const selected = prereq.requiredServiceIds.includes(srv.id);
                return (
                  <button
                    key={srv.id}
                    type="button"
                    onClick={() => togglePrereqService(srv.id)}
                    className={`p-2.5 rounded-lg border text-right transition cursor-pointer flex items-center justify-between gap-2 ${
                      selected
                        ? "bg-[#1B8354] text-white border-[#1B8354]"
                        : "bg-white text-slate-700 border-slate-200 hover:border-emerald-300"
                    }`}
                  >
                    <span className="font-bold line-clamp-1">{srv.name}</span>
                    <span
                      className={`text-[10px] font-mono shrink-0 ${
                        selected ? "text-emerald-100" : "text-slate-400"
                      }`}
                    >
                      {srv.code}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* 3. Service Fee & Payment Timing Rules (shown when service is paid / non-free) */}
      <ServiceFeeRulesEditor
        feesText={feesText}
        formSchema={formSchema}
        lookupTables={lookupTables}
        connectors={connectors}
        value={value.serviceFee}
        onChange={(nextFee) => onChange({ ...value, serviceFee: nextFee })}
        onJumpToCardFees={onJumpToCardFees}
      />
    </div>
  );
}
