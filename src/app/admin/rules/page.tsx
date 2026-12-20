"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  ShieldCheck,
  Plus,
  Building2,
  User,
  Landmark,
  Plane,
  HeartHandshake,
  Plug,
  Pencil,
  Trash2,
  Check,
  X,
  Lock,
  SlidersHorizontal,
} from "lucide-react";
import {
  ALL_BENEFICIARY_TYPES,
  BENEFICIARY_LABELS,
  type BeneficiaryType,
  type GeneralRuleItem,
  type GeneralRuleTypeConfig,
} from "@/lib/types";

const TYPE_STYLE: Record<
  BeneficiaryType,
  {
    badgeCls: string;
    boxCls: string;
    titleCls: string;
    inputCls: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  INDIVIDUAL: {
    badgeCls: "bg-sky-50 text-sky-800 border-sky-200",
    boxCls: "bg-sky-50/70 border-sky-200",
    titleCls: "text-sky-900",
    inputCls: "border-sky-200",
    Icon: User,
  },
  BUSINESS: {
    badgeCls: "bg-indigo-50 text-indigo-800 border-indigo-200",
    boxCls: "bg-indigo-50/70 border-indigo-200",
    titleCls: "text-indigo-900",
    inputCls: "border-indigo-200",
    Icon: Building2,
  },
  GOVERNMENT: {
    badgeCls: "bg-emerald-50 text-[#146C43] border-emerald-200",
    boxCls: "bg-emerald-50/70 border-emerald-200",
    titleCls: "text-[#146C43]",
    inputCls: "border-emerald-200",
    Icon: Landmark,
  },
  VISITOR: {
    badgeCls: "bg-amber-50 text-amber-800 border-amber-200",
    boxCls: "bg-amber-50/70 border-amber-200",
    titleCls: "text-amber-900",
    inputCls: "border-amber-200",
    Icon: Plane,
  },
  VOLUNTARY: {
    badgeCls: "bg-teal-50 text-teal-800 border-teal-200",
    boxCls: "bg-teal-50/70 border-teal-200",
    titleCls: "text-teal-900",
    inputCls: "border-teal-200",
    Icon: HeartHandshake,
  },
};

const PARAM_META: Record<string, string> = {
  NONE: "قاعدة ثابتة (تفعيل مباشر)",
  MIN_AGE: "معامل: الحد الأدنى للعمر",
  NATIONALITIES: "معامل: الجنسيات المسموحة",
  ISIC_CODES: "معامل: أنشطة السجل التجاري (ISIC)",
  ALLOW_BOOLEAN: "معامل: السماح / عدم السماح",
  DRAFT_EXPIRATION: "معامل: حذف المسودة بعد مدة + تنبيه مسبق",
};

export default function AdminGeneralRulesPage() {
  const [rules, setRules] = useState<GeneralRuleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState<"ALL_ITEMS" | BeneficiaryType>("ALL_ITEMS");
  const [showNew, setShowNew] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [form, setForm] = useState<{
    nameAr: string;
    code: string;
    description: string;
    allowedBeneficiaries: BeneficiaryType[];
    typeConfigs: Partial<Record<BeneficiaryType, GeneralRuleTypeConfig>>;
    paramType:
      | "NONE"
      | "MIN_AGE"
      | "NATIONALITIES"
      | "ISIC_CODES"
      | "ALLOW_BOOLEAN"
      | "DRAFT_EXPIRATION";
  }>({
    nameAr: "",
    code: "",
    description: "",
    allowedBeneficiaries: [...ALL_BENEFICIARY_TYPES],
    typeConfigs: {},
    paramType: "NONE",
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
      allowedBeneficiaries: [...ALL_BENEFICIARY_TYPES],
      typeConfigs: {},
      paramType: "NONE",
    });
  };

  const toggleAllowedType = (t: BeneficiaryType) => {
    setForm((prev) => {
      const exists = prev.allowedBeneficiaries.includes(t);
      const next = exists
        ? prev.allowedBeneficiaries.filter((x) => x !== t)
        : [...prev.allowedBeneficiaries, t];
      return {
        ...prev,
        allowedBeneficiaries: next.length > 0 ? next : [t],
      };
    });
  };

  const updateTypeConfig = (
    t: BeneficiaryType,
    patch: Partial<GeneralRuleTypeConfig>
  ) => {
    setForm((prev) => ({
      ...prev,
      typeConfigs: {
        ...prev.typeConfigs,
        [t]: {
          conditionAr: prev.typeConfigs[t]?.conditionAr || "",
          wso2Endpoint: prev.typeConfigs[t]?.wso2Endpoint || "",
          ...patch,
        },
      },
    }));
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
      allowedBeneficiaries:
        r.allowedBeneficiaries?.length > 0
          ? r.allowedBeneficiaries
          : [...ALL_BENEFICIARY_TYPES],
      typeConfigs: r.typeConfigs || {},
      paramType: r.paramType,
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
        allowedBeneficiaries: form.allowedBeneficiaries,
        typeConfigs: form.typeConfigs,
        paramType: form.paramType,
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
    typeFilter === "ALL_ITEMS"
      ? true
      : (r.allowedBeneficiaries || []).includes(typeFilter)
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
              إدارة القواعد المشتركة وتخصيص شروط وتكاملات كل فئة مستفيد بشكل ديناميكي (أفراد، قطاع أعمال، جهات حكومية، زوار المملكة، الجمعيات التطوعية).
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

      {/* Dynamic Filter Pills across all 5 Beneficiary Types */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setTypeFilter("ALL_ITEMS")}
          className={`px-3.5 py-1.5 rounded-lg font-bold transition cursor-pointer ${
            typeFilter === "ALL_ITEMS"
              ? "bg-[#0B4F32] text-white"
              : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
          }`}
        >
          الكل ({rules.length})
        </button>
        {ALL_BENEFICIARY_TYPES.map((t) => {
          const cnt = rules.filter((r) => (r.allowedBeneficiaries || []).includes(t)).length;
          return (
            <button
              key={t}
              type="button"
              onClick={() => setTypeFilter(t)}
              className={`px-3.5 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                typeFilter === t
                  ? "bg-[#0B4F32] text-white"
                  : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              {BENEFICIARY_LABELS[t]} ({cnt})
            </button>
          );
        })}
      </div>

      {/* Create / Edit Dynamic Form */}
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
                placeholder="مثال: التحقق من تصريح الجمعية التطوعية"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
              />
            </div>

            {!editingId && (
              <div className="sm:col-span-3">
                <label className="block font-bold text-slate-700 mb-1">
                  الرمز البرمجي (اختياري)
                </label>
                <input
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value })}
                  placeholder="VOLUNTARY_PERMIT"
                  dir="ltr"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono"
                />
              </div>
            )}

            <div className={editingId ? "sm:col-span-4" : "sm:col-span-4"}>
              <label className="block font-bold text-slate-700 mb-1">
                نوع المعاملات في الخدمة
              </label>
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
                <option value="ALLOW_BOOLEAN">معامل: السماح / عدم السماح</option>
                <option value="DRAFT_EXPIRATION">معامل: حذف المسودة بعد مدة + تنبيه مسبق</option>
              </select>
            </div>

            <div className={editingId ? "sm:col-span-3" : "sm:col-span-12"}>
              <label className="block font-bold text-slate-700 mb-1">وصف مختصر</label>
              <input
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="شرح دور القاعدة ومتى تُستخدم"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
              />
            </div>
          </div>

          {/* Dynamic Beneficiary Type Multi-Selector */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-extrabold text-slate-800">
                فئات المستفيدين المشمولة بهذه القاعدة (اختر فئة أو أكثر):
              </span>
              <button
                type="button"
                onClick={() =>
                  setForm((prev) => ({
                    ...prev,
                    allowedBeneficiaries: [...ALL_BENEFICIARY_TYPES],
                  }))
                }
                className="text-[11px] font-bold text-[#1B8354] hover:underline cursor-pointer"
              >
                تحديد جميع الفئات الخمس
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {ALL_BENEFICIARY_TYPES.map((t) => {
                const selected = form.allowedBeneficiaries.includes(t);
                const st = TYPE_STYLE[t];
                const Icon = st.Icon;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => toggleAllowedType(t)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-bold transition cursor-pointer ${
                      selected
                        ? "bg-[#1B8354] text-white border-[#1B8354]"
                        : "bg-white text-slate-600 border-slate-300 hover:border-[#1B8354]"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{BENEFICIARY_LABELS[t]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dynamic Per-Type Condition & WSO2 Endpoint Inputs */}
          <div className="space-y-2.5">
            <div className="font-bold text-slate-700">
              تخصيص صياغة الشرط ورابط التكامل لكل فئة مختارة:
            </div>
            <div className="space-y-2.5">
              {form.allowedBeneficiaries.map((t) => {
                const st = TYPE_STYLE[t];
                const Icon = st.Icon;
                const cfg = form.typeConfigs[t] || { conditionAr: "", wso2Endpoint: "" };
                return (
                  <div
                    key={t}
                    className={`p-3 rounded-xl border grid grid-cols-1 sm:grid-cols-12 gap-3 ${st.boxCls}`}
                  >
                    <div className="sm:col-span-7">
                      <label className={`flex items-center gap-1.5 font-bold mb-1 ${st.titleCls}`}>
                        <Icon className="w-3.5 h-3.5" />
                        صياغة الشرط ({BENEFICIARY_LABELS[t]})
                      </label>
                      <input
                        value={cfg.conditionAr || ""}
                        onChange={(e) =>
                          updateTypeConfig(t, { conditionAr: e.target.value })
                        }
                        placeholder={`اكتب نص الشرط الظاهر لفئة ${BENEFICIARY_LABELS[t]}...`}
                        className={`w-full px-3 py-2 rounded-lg border bg-white ${st.inputCls}`}
                      />
                    </div>
                    <div className="sm:col-span-5">
                      <label className={`block font-bold mb-1 ${st.titleCls}`}>
                        رابط التكامل WSO2 ({BENEFICIARY_LABELS[t]}) - اختياري
                      </label>
                      <input
                        value={cfg.wso2Endpoint || ""}
                        onChange={(e) =>
                          updateTypeConfig(t, { wso2Endpoint: e.target.value })
                        }
                        placeholder="/api/mock-wso2/..."
                        dir="ltr"
                        className={`w-full px-3 py-2 rounded-lg border bg-white font-mono ${st.inputCls}`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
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
            const allowed = rule.allowedBeneficiaries || [];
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

                {/* Dynamic Badges for Supported Beneficiary Types */}
                <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                  {allowed.map((t) => {
                    const st = TYPE_STYLE[t];
                    const Icon = st.Icon;
                    return (
                      <span
                        key={t}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border font-bold ${st.badgeCls}`}
                      >
                        <Icon className="w-3 h-3" />
                        {BENEFICIARY_LABELS[t]}
                      </span>
                    );
                  })}
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 font-bold">
                    <SlidersHorizontal className="w-3 h-3" />
                    {PARAM_META[rule.paramType] || rule.paramType}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleToggleActive(rule)}
                    className={`mr-auto px-2.5 py-0.5 rounded-full font-bold cursor-pointer ${
                      rule.isActive
                        ? "bg-emerald-50 text-[#1B8354]"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {rule.isActive ? "مفعلة" : "معطلة"}
                  </button>
                </div>

                {/* Dynamic Per-Type Conditions Preview */}
                <div className="space-y-2 pt-2 border-t border-slate-100 text-[11px]">
                  {allowed.map((t) => {
                    const st = TYPE_STYLE[t];
                    const Icon = st.Icon;
                    const cfg = rule.typeConfigs?.[t];
                    const condText =
                      cfg?.conditionAr ||
                      (t === "BUSINESS"
                        ? rule.businessConditionAr
                        : rule.individualConditionAr) ||
                      "—";
                    const endpoint =
                      cfg?.wso2Endpoint ||
                      (t === "BUSINESS"
                        ? rule.businessWso2Endpoint
                        : rule.individualWso2Endpoint);
                    return (
                      <div key={t} className={`p-2.5 rounded-xl border space-y-1 ${st.boxCls}`}>
                        <div className={`font-bold flex items-center justify-between ${st.titleCls}`}>
                          <span className="inline-flex items-center gap-1">
                            <Icon className="w-3 h-3" />
                            شرط {BENEFICIARY_LABELS[t]}:
                          </span>
                          {endpoint && (
                            <span className="inline-flex items-center gap-1 font-mono text-[10px] opacity-80">
                              <Plug className="w-3 h-3" />
                              {endpoint}
                            </span>
                          )}
                        </div>
                        <div className="text-slate-700">{condText}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
