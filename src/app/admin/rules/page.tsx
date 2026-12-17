"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  ShieldCheck,
  Plus,
  Building2,
  User,
  Users,
  Plug,
  Pencil,
  Trash2,
  Check,
  X,
  Lock,
  SlidersHorizontal,
} from "lucide-react";
import type { GeneralRuleItem } from "@/lib/types";

const SCOPE_META: Record<
  string,
  { label: string; cls: string; icon: React.ComponentType<{ className?: string }> }
> = {
  ALL: {
    label: "أفراد وشركات",
    cls: "bg-emerald-50 text-[#146C43] border-emerald-200",
    icon: Users,
  },
  INDIVIDUAL: {
    label: "للأفراد فقط",
    cls: "bg-sky-50 text-sky-800 border-sky-200",
    icon: User,
  },
  BUSINESS: {
    label: "للشركات فقط",
    cls: "bg-indigo-50 text-indigo-800 border-indigo-200",
    icon: Building2,
  },
};

const PARAM_META: Record<string, string> = {
  NONE: "قاعدة ثابتة (تفعيل مباشر)",
  MIN_AGE: "معامل: الحد الأدنى للعمر",
  NATIONALITIES: "معامل: الجنسيات المسموحة",
  ISIC_CODES: "معامل: أنشطة السجل التجاري (ISIC)",
};

export default function AdminGeneralRulesPage() {
  const [rules, setRules] = useState<GeneralRuleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [scopeFilter, setScopeFilter] = useState<"ALL_ITEMS" | "ALL" | "INDIVIDUAL" | "BUSINESS">("ALL_ITEMS");
  const [showNew, setShowNew] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [form, setForm] = useState({
    nameAr: "",
    code: "",
    description: "",
    beneficiaryScope: "ALL" as "ALL" | "INDIVIDUAL" | "BUSINESS",
    paramType: "NONE" as "NONE" | "MIN_AGE" | "NATIONALITIES" | "ISIC_CODES",
    individualConditionAr: "",
    businessConditionAr: "",
    individualWso2Endpoint: "",
    businessWso2Endpoint: "",
  });

  const loadRules = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/general-rules", { cache: "no-store" });
      if (res.ok) {
        setRules((await res.json()) as GeneralRuleItem[]);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRules();
  }, [loadRules]);

  const resetForm = () => {
    setForm({
      nameAr: "",
      code: "",
      description: "",
      beneficiaryScope: "ALL",
      paramType: "NONE",
      individualConditionAr: "",
      businessConditionAr: "",
      individualWso2Endpoint: "",
      businessWso2Endpoint: "",
    });
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nameAr.trim()) return;
    const res = await fetch("/api/general-rules", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (res.ok) {
      setShowNew(false);
      resetForm();
      await loadRules();
    }
  };

  const startEdit = (r: GeneralRuleItem) => {
    setShowNew(false);
    setEditingId(r.id);
    setForm({
      nameAr: r.nameAr,
      code: r.code,
      description: r.description || "",
      beneficiaryScope: r.beneficiaryScope,
      paramType: r.paramType,
      individualConditionAr: r.individualConditionAr || "",
      businessConditionAr: r.businessConditionAr || "",
      individualWso2Endpoint: r.individualWso2Endpoint || "",
      businessWso2Endpoint: r.businessWso2Endpoint || "",
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId) return;
    const res = await fetch("/api/general-rules", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: editingId,
        nameAr: form.nameAr,
        description: form.description,
        beneficiaryScope: form.beneficiaryScope,
        paramType: form.paramType,
        individualConditionAr: form.individualConditionAr,
        businessConditionAr: form.businessConditionAr,
        individualWso2Endpoint: form.individualWso2Endpoint || null,
        businessWso2Endpoint: form.businessWso2Endpoint || null,
      }),
    });
    if (res.ok) {
      setEditingId(null);
      resetForm();
      await loadRules();
    }
  };

  const handleToggleActive = async (r: GeneralRuleItem) => {
    await fetch("/api/general-rules", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: r.id, isActive: !r.isActive }),
    });
    await loadRules();
  };

  const handleDelete = async (r: GeneralRuleItem) => {
    if (!confirm(`هل أنت متأكد من حذف القاعدة "${r.nameAr}"؟`)) return;
    const res = await fetch(`/api/general-rules?id=${r.id}`, { method: "DELETE" });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      alert(err.error || "تعذر حذف القاعدة");
      return;
    }
    await loadRules();
  };

  const filtered = rules.filter((r) =>
    scopeFilter === "ALL_ITEMS" ? true : r.beneficiaryScope === scopeFilter
  );

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-5 text-xs">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#F0F7F4] border border-emerald-200 flex items-center justify-center text-[#1B8354]">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-lg font-extrabold text-slate-900">
              القواعد العامة والشروط المسبقة
            </h1>
            <p className="text-[11px] text-slate-500 mt-0.5">
              تعريف القواعد المشتركة بين الخدمات مرة واحدة مع فصل شروط وتكاملات الأفراد عن الشركات وقطاع الأعمال.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingId(null);
            resetForm();
            setShowNew((v) => !v);
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1B8354] hover:bg-[#146C43] text-white font-bold cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          إضافة قاعدة عامة
        </button>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { key: "ALL_ITEMS", label: `الكل (${rules.length})` },
          {
            key: "ALL",
            label: `مشتركة: أفراد وشركات (${rules.filter((r) => r.beneficiaryScope === "ALL").length})`,
          },
          {
            key: "INDIVIDUAL",
            label: `للأفراد فقط (${rules.filter((r) => r.beneficiaryScope === "INDIVIDUAL").length})`,
          },
          {
            key: "BUSINESS",
            label: `للشركات فقط (${rules.filter((r) => r.beneficiaryScope === "BUSINESS").length})`,
          },
        ].map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setScopeFilter(f.key as typeof scopeFilter)}
            className={`px-3.5 py-1.5 rounded-lg font-bold transition cursor-pointer ${
              scopeFilter === f.key
                ? "bg-[#0B4F32] text-white"
                : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Create / Edit Form */}
      {(showNew || editingId) && (
        <form
          onSubmit={editingId ? handleSaveEdit : handleCreate}
          className="bg-white rounded-2xl border-2 border-[#1B8354]/40 p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="font-extrabold text-sm text-slate-900">
              {editingId ? "تعديل القاعدة العامة" : "إضافة قاعدة عامة جديدة"}
            </h2>
            <button
              type="button"
              onClick={() => {
                setShowNew(false);
                setEditingId(null);
              }}
              className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
            <div className="sm:col-span-5">
              <label className="block font-bold text-slate-700 mb-1">اسم القاعدة *</label>
              <input
                required
                value={form.nameAr}
                onChange={(e) => setForm({ ...form, nameAr: e.target.value })}
                placeholder="مثال: التحقق من شهادة الزكاة والدخل"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
              />
            </div>

            {!editingId && (
              <div className="sm:col-span-3">
                <label className="block font-bold text-slate-700 mb-1">الرمز البرمجي (اختياري)</label>
                <input
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value })}
                  placeholder="ZATCA_CERT"
                  dir="ltr"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono"
                />
              </div>
            )}

            <div className={editingId ? "sm:col-span-4" : "sm:col-span-4"}>
              <label className="block font-bold text-slate-700 mb-1">نطاق المستفيد</label>
              <select
                value={form.beneficiaryScope}
                onChange={(e) =>
                  setForm({
                    ...form,
                    beneficiaryScope: e.target.value as typeof form.beneficiaryScope,
                  })
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-semibold"
              >
                <option value="ALL">أفراد وشركات (الجميع)</option>
                <option value="INDIVIDUAL">أفراد فقط</option>
                <option value="BUSINESS">شركات / قطاع أعمال فقط</option>
              </select>
            </div>

            <div className={editingId ? "sm:col-span-3" : "sm:col-span-4"}>
              <label className="block font-bold text-slate-700 mb-1">نوع المعاملات في الخدمة</label>
              <select
                value={form.paramType}
                onChange={(e) =>
                  setForm({
                    ...form,
                    paramType: e.target.value as typeof form.paramType,
                  })
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-semibold"
              >
                <option value="NONE">بدون معاملات (تفعيل مباشر)</option>
                <option value="MIN_AGE">معامل: الحد الأدنى للعمر</option>
                <option value="NATIONALITIES">معامل: الجنسيات المسموحة</option>
                <option value="ISIC_CODES">معامل: أنشطة السجل التجاري ISIC</option>
              </select>
            </div>

            <div className={editingId ? "sm:col-span-12" : "sm:col-span-8"}>
              <label className="block font-bold text-slate-700 mb-1">وصف مختصر</label>
              <input
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="شرح دور القاعدة ومتى تُستخدم"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
              />
            </div>

            {(form.beneficiaryScope === "ALL" || form.beneficiaryScope === "INDIVIDUAL") && (
              <>
                <div className="sm:col-span-7 bg-sky-50/70 border border-sky-200 rounded-xl p-3">
                  <label className="block font-bold text-sky-900 mb-1">
                    صياغة الشرط للأفراد
                  </label>
                  <input
                    value={form.individualConditionAr}
                    onChange={(e) =>
                      setForm({ ...form, individualConditionAr: e.target.value })
                    }
                    placeholder="مثال: ألا يقل عمر المتقدم عن {{minAge}} سنة"
                    className="w-full px-3 py-2 rounded-lg border border-sky-200 bg-white"
                  />
                </div>
                <div className="sm:col-span-5 bg-sky-50/70 border border-sky-200 rounded-xl p-3">
                  <label className="block font-bold text-sky-900 mb-1">
                    رابط التكامل للأفراد (WSO2)
                  </label>
                  <input
                    value={form.individualWso2Endpoint}
                    onChange={(e) =>
                      setForm({ ...form, individualWso2Endpoint: e.target.value })
                    }
                    placeholder="/api/mock-wso2/nafath-profile"
                    dir="ltr"
                    className="w-full px-3 py-2 rounded-lg border border-sky-200 bg-white font-mono"
                  />
                </div>
              </>
            )}

            {(form.beneficiaryScope === "ALL" || form.beneficiaryScope === "BUSINESS") && (
              <>
                <div className="sm:col-span-7 bg-indigo-50/70 border border-indigo-200 rounded-xl p-3">
                  <label className="block font-bold text-indigo-900 mb-1">
                    صياغة الشرط للشركات وقطاع الأعمال
                  </label>
                  <input
                    value={form.businessConditionAr}
                    onChange={(e) =>
                      setForm({ ...form, businessConditionAr: e.target.value })
                    }
                    placeholder="مثال: وجود سجل تجاري ساري المفعول للمنشأة"
                    className="w-full px-3 py-2 rounded-lg border border-indigo-200 bg-white"
                  />
                </div>
                <div className="sm:col-span-5 bg-indigo-50/70 border border-indigo-200 rounded-xl p-3">
                  <label className="block font-bold text-indigo-900 mb-1">
                    رابط التكامل للشركات (WSO2)
                  </label>
                  <input
                    value={form.businessWso2Endpoint}
                    onChange={(e) =>
                      setForm({ ...form, businessWso2Endpoint: e.target.value })
                    }
                    placeholder="/api/mock-wso2/cr-verify"
                    dir="ltr"
                    className="w-full px-3 py-2 rounded-lg border border-indigo-200 bg-white font-mono"
                  />
                </div>
              </>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => {
                setShowNew(false);
                setEditingId(null);
              }}
              className="px-4 py-2 rounded-lg border border-slate-300 bg-white font-semibold cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#1B8354] hover:bg-[#146C43] text-white font-bold cursor-pointer"
            >
              <Check className="w-4 h-4" />
              {editingId ? "حفظ التعديلات" : "إضافة القاعدة"}
            </button>
          </div>
        </form>
      )}

      {/* Rules Grid */}
      {loading ? (
        <div className="h-48 bg-white rounded-2xl border border-slate-200 animate-pulse" />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((rule) => {
            const scope = SCOPE_META[rule.beneficiaryScope] || SCOPE_META.ALL;
            const ScopeIcon = scope.icon;
            return (
              <div
                key={rule.id}
                className={`bg-white rounded-2xl border p-4 space-y-3 transition ${
                  rule.isActive ? "border-slate-200" : "border-slate-200 opacity-60"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-extrabold text-sm text-slate-900">{rule.nameAr}</h3>
                      {rule.isBuiltIn && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-bold">
                          <Lock className="w-2.5 h-2.5" />
                          قاعدة أساسية
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1">{rule.description}</p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEdit(rule)}
                      className="p-1.5 text-slate-400 hover:text-[#1B8354] hover:bg-emerald-50 rounded-lg cursor-pointer"
                      title="تعديل"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    {!rule.isBuiltIn && (
                      <button
                        type="button"
                        onClick={() => handleDelete(rule)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                        title="حذف"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-[10px]">
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border font-bold ${scope.cls}`}
                  >
                    <ScopeIcon className="w-3 h-3" />
                    {scope.label}
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 font-bold">
                    <SlidersHorizontal className="w-3 h-3" />
                    {PARAM_META[rule.paramType] || rule.paramType}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleToggleActive(rule)}
                    className={`mr-auto px-2.5 py-1 rounded-full font-bold cursor-pointer ${
                      rule.isActive
                        ? "bg-emerald-50 text-[#1B8354]"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {rule.isActive ? "مفعلة" : "معطلة"}
                  </button>
                </div>

                <div className="space-y-2 pt-2 border-t border-slate-100 text-[11px]">
                  {(rule.beneficiaryScope === "ALL" || rule.beneficiaryScope === "INDIVIDUAL") && (
                    <div className="p-2.5 rounded-xl bg-sky-50/70 border border-sky-100 space-y-1">
                      <div className="font-bold text-sky-900 flex items-center justify-between">
                        <span className="inline-flex items-center gap-1">
                          <User className="w-3 h-3" />
                          شرط الأفراد:
                        </span>
                        {rule.individualWso2Endpoint && (
                          <span className="inline-flex items-center gap-1 font-mono text-[10px] text-sky-700">
                            <Plug className="w-3 h-3" />
                            {rule.individualWso2Endpoint}
                          </span>
                        )}
                      </div>
                      <div className="text-slate-700">{rule.individualConditionAr || "—"}</div>
                    </div>
                  )}

                  {(rule.beneficiaryScope === "ALL" || rule.beneficiaryScope === "BUSINESS") && (
                    <div className="p-2.5 rounded-xl bg-indigo-50/70 border border-indigo-100 space-y-1">
                      <div className="font-bold text-indigo-900 flex items-center justify-between">
                        <span className="inline-flex items-center gap-1">
                          <Building2 className="w-3 h-3" />
                          شرط الشركات:
                        </span>
                        {rule.businessWso2Endpoint && (
                          <span className="inline-flex items-center gap-1 font-mono text-[10px] text-indigo-700">
                            <Plug className="w-3 h-3" />
                            {rule.businessWso2Endpoint}
                          </span>
                        )}
                      </div>
                      <div className="text-slate-700">{rule.businessConditionAr || "—"}</div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
