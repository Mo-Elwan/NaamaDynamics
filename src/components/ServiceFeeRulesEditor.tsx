"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Banknote,
  Clock,
  ShieldAlert,
  SlidersHorizontal,
  Database,
  Plug,
  Plus,
  Trash2,
  Sparkles,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import type {
  FormStep,
  ServiceFeeCalculationMode,
  ServiceFeeConfig,
  ServiceFeeMappingEntry,
  ServicePaymentTiming,
} from "@/lib/types";
import {
  isPaidServiceFees,
  SERVICE_FEE_MODE_LABELS,
} from "@/lib/general-rules-helper";

interface LookupTableOption {
  code: string;
  name: string;
  parentTableCode?: string | null;
}

interface LookupItemRow {
  id: string;
  code: string;
  label: string;
  parentCode?: string | null;
}

interface ConnectorOption {
  id: string;
  name: string;
  endpointPath: string;
  httpMethod: string;
  requestTemplate: string;
}

interface ServiceFeeRulesEditorProps {
  feesText: string;
  formSchema: FormStep[];
  lookupTables: LookupTableOption[];
  connectors: ConnectorOption[];
  value?: ServiceFeeConfig;
  onChange: (next: ServiceFeeConfig) => void;
  onJumpToCardFees?: () => void;
}

const DEFAULT_FEE_CONFIG: ServiceFeeConfig = {
  enabled: true,
  mode: "FIXED",
  paymentTiming: "PAY_AFTER_SUBMIT",
  currency: "SAR",
  fixedAmount: 250,
  fieldInputMode: "MAP",
  unitRate: 50,
  fieldValueMap: [],
  defaultAmount: 0,
  lookupAmountMap: {},
  apiEndpointPath: "/api/mock-wso2/calculate-fee",
  apiHttpMethod: "POST",
  apiRequestBodyTemplate: JSON.stringify(
    {
      serviceCode: "{{request.serviceCode}}",
      nationalId: "{{applicant.nationalId}}",
      count: 1,
    },
    null,
    2
  ),
  apiResponseAmountPath: "data.feeAmount",
};

export function ServiceFeeRulesEditor({
  feesText,
  formSchema,
  lookupTables,
  connectors,
  value,
  onChange,
  onJumpToCardFees,
}: ServiceFeeRulesEditorProps) {
  const isPaid = isPaidServiceFees(feesText);
  const cfg: ServiceFeeConfig = useMemo(
    () => ({ ...DEFAULT_FEE_CONFIG, ...(value || {}) }),
    [value]
  );

  const [lookupItems, setLookupItems] = useState<LookupItemRow[]>([]);
  const [loadingLookup, setLoadingLookup] = useState(false);
  const [testingApi, setTestingApi] = useState(false);
  const [apiTestResult, setApiTestResult] = useState<string | null>(null);

  const allFields = useMemo(
    () =>
      formSchema.flatMap((step) =>
        step.sections.flatMap((sec) =>
          sec.fields.map((f) => ({
            key: f.key,
            label: f.label,
            type: f.type,
            options: f.options || [],
            answerOptions: f.answerOptions || [],
            lookupCategory: f.lookupCategory,
          }))
        )
      ),
    [formSchema]
  );

  const selectedField = allFields.find((f) => f.key === cfg.sourceFieldKey);

  useEffect(() => {
    if (cfg.mode !== "LOOKUP_TABLE" || !cfg.lookupTableCode) {
      setLookupItems([]);
      return;
    }
    setLoadingLookup(true);
    fetch(`/api/lookups?category=${encodeURIComponent(cfg.lookupTableCode)}`)
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setLookupItems(data as LookupItemRow[]);
        } else {
          setLookupItems([]);
        }
      })
      .catch(() => setLookupItems([]))
      .finally(() => setLoadingLookup(false));
  }, [cfg.mode, cfg.lookupTableCode]);

  const patch = (next: Partial<ServiceFeeConfig>) => {
    onChange({ ...cfg, ...next });
  };

  // If service is still marked "مجاناً" and fee rule isn't enabled, show clean notice
  if (!isPaid && !value?.enabled) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2.5 text-slate-600">
          <Banknote className="w-4 h-4 text-slate-400 shrink-0" />
          <div>
            <span className="font-bold text-slate-800">
              قواعد مبلغ رسوم الخدمة:
            </span>{" "}
            هذه الخدمة حالياً <span className="font-bold">مجانية</span> (
            {feesText || "مجاناً"}). عند تغيير الرسوم في بطاقة الخدمة إلى قيمة غير مجانية ستظهر هنا خيارات احتساب المبلغ وتوقيت السداد.
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onChange({ ...DEFAULT_FEE_CONFIG, enabled: true })}
            className="px-3 py-1.5 rounded-lg bg-[#1B8354] hover:bg-[#146C43] text-white font-bold cursor-pointer"
          >
            تفعيل رسوم الخدمة هنا
          </button>
          {onJumpToCardFees && (
            <button
              type="button"
              onClick={onJumpToCardFees}
              className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 font-bold cursor-pointer"
            >
              تعديل الرسوم في البطاقة
            </button>
          )}
        </div>
      </div>
    );
  }

  const updateMapRow = (idx: number, next: Partial<ServiceFeeMappingEntry>) => {
    const list = [...(cfg.fieldValueMap || [])];
    list[idx] = { ...list[idx], ...next };
    patch({ fieldValueMap: list });
  };

  const addMapRow = () => {
    patch({
      fieldValueMap: [
        ...(cfg.fieldValueMap || []),
        { value: "", label: "", amount: 100 },
      ],
    });
  };

  const removeMapRow = (idx: number) => {
    patch({
      fieldValueMap: (cfg.fieldValueMap || []).filter((_, i) => i !== idx),
    });
  };

  const populateFromFieldOptions = () => {
    if (!selectedField) return;
    const opts =
      selectedField.answerOptions.length > 0
        ? selectedField.answerOptions.map((o) => ({
            value: o.code || o.labelAr,
            label: o.labelAr,
          }))
        : selectedField.options.map((o) => ({ value: o, label: o }));
    const existing = cfg.fieldValueMap || [];
    const merged: ServiceFeeMappingEntry[] = opts.map((opt) => {
      const found = existing.find((e) => e.value === opt.value);
      return found || { value: opt.value, label: opt.label, amount: 0 };
    });
    patch({ fieldValueMap: merged });
  };

  const handleTestFeeApi = async () => {
    setTestingApi(true);
    setApiTestResult(null);
    try {
      const res = await fetch("/api/integrations/resolve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          connectorId: cfg.apiConnectorId || undefined,
          endpointPath: cfg.apiEndpointPath || "/api/mock-wso2/calculate-fee",
          httpMethod: cfg.apiHttpMethod || "POST",
          requestTemplate: cfg.apiRequestBodyTemplate || "{}",
          responsePath: cfg.apiResponseAmountPath || "data.feeAmount",
          formData: {},
          applicant: { nationalId: "1016391953", fullName: "مستفيد تجريبي" },
        }),
      });
      const data = await res.json();
      if (res.ok && data?.resolved !== undefined) {
        setApiTestResult(`تم الاتصال بنجاح — القيمة المُعادة: ${String(data.resolved)} ر.س`);
      } else {
        setApiTestResult(data?.error || "تم الاتصال ولكن لم تُستخرج قيمة رقمية من المسار المحدد.");
      }
    } catch {
      setApiTestResult("تعذر اختبار نقطة الاتصال.");
    } finally {
      setTestingApi(false);
    }
  };

  const modes: Array<{
    key: ServiceFeeCalculationMode;
    title: string;
    desc: string;
    icon: React.ReactNode;
  }> = [
    {
      key: "FIXED",
      title: "مبلغ ثابت",
      desc: "قيمة واحدة محددة للخدمة",
      icon: <Banknote className="w-4 h-4" />,
    },
    {
      key: "FIELD_VALUE",
      title: "معتمد على حقل بالشاشة",
      desc: "حسب اختيار أو رقم يدخله المستفيد",
      icon: <SlidersHorizontal className="w-4 h-4" />,
    },
    {
      key: "LOOKUP_TABLE",
      title: "معتمد على جدول ترميز",
      desc: "اختيار النوع والمبلغ من جدول القيم",
      icon: <Database className="w-4 h-4" />,
    },
    {
      key: "API",
      title: "من خلال API خارجي",
      desc: "احتساب آلي عبر WSO2",
      icon: <Plug className="w-4 h-4" />,
    },
  ];

  const timings: Array<{
    key: ServicePaymentTiming;
    title: string;
    desc: string;
    icon: React.ReactNode;
  }> = [
    {
      key: "PAY_AFTER_SUBMIT",
      title: "يرسل الطلب ثم يسدد",
      desc: "يُرسل الطلب وتُصدر فاتورة سداد لتسديدها بعد الإرسال.",
      icon: <Clock className="w-4 h-4" />,
    },
    {
      key: "PAY_BEFORE_SUBMIT",
      title: "لا يرسل الطلب إلا بعد السداد",
      desc: "يُمنع الإرسال النهائي حتى يتم سداد المبلغ داخل معالج التقديم.",
      icon: <ShieldAlert className="w-4 h-4" />,
    },
  ];

  return (
    <div
      className={`rounded-xl border p-4 space-y-4 transition ${
        cfg.enabled
          ? "bg-violet-50/40 border-violet-300"
          : "bg-slate-50/60 border-slate-200"
      }`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-violet-200/70 pb-3">
        <label className="flex items-center gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            checked={cfg.enabled}
            onChange={(e) => patch({ enabled: e.target.checked })}
            className="accent-[#1B8354] w-4 h-4"
          />
          <div className="w-8 h-8 rounded-lg bg-violet-100 border border-violet-200 flex items-center justify-center text-violet-700">
            <Banknote className="w-4 h-4" />
          </div>
          <div>
            <div className="font-extrabold text-sm text-slate-900">
              التحكم في مبلغ رسوم الخدمة وتوقيت السداد
            </div>
            <div className="text-[11px] text-slate-500">
              لأن الخدمة غير مجانية ({feesText || "برسوم"}) — حدد مصدر احتساب المبلغ وما إذا كان السداد قبل أم بعد إرسال الطلب.
            </div>
          </div>
        </label>

        {cfg.enabled && (
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-full bg-violet-100 text-violet-800 border border-violet-200 text-[10px] font-bold">
              {SERVICE_FEE_MODE_LABELS[cfg.mode]}
            </span>
            <span
              className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                cfg.paymentTiming === "PAY_BEFORE_SUBMIT"
                  ? "bg-amber-50 text-amber-800 border-amber-200"
                  : "bg-emerald-50 text-[#146C43] border-emerald-200"
              }`}
            >
              {cfg.paymentTiming === "PAY_BEFORE_SUBMIT"
                ? "السداد قبل الإرسال"
                : "السداد بعد الإرسال"}
            </span>
          </div>
        )}
      </div>

      {cfg.enabled && (
        <div className="space-y-4">
          {/* 1. Payment Timing */}
          <div className="space-y-2">
            <label className="block font-extrabold text-slate-800">
              1. خيار توقيت السداد
            </label>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {timings.map((t) => {
                const active = cfg.paymentTiming === t.key;
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => patch({ paymentTiming: t.key })}
                    className={`p-3 rounded-xl border text-right transition cursor-pointer flex items-start gap-2.5 ${
                      active
                        ? "bg-white border-[#1B8354] ring-1 ring-[#1B8354]/30"
                        : "bg-white/70 border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                        active
                          ? "bg-[#1B8354] text-white"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {t.icon}
                    </div>
                    <div>
                      <div className="font-bold text-slate-900">{t.title}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {t.desc}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Calculation Mode Selector */}
          <div className="space-y-2">
            <label className="block font-extrabold text-slate-800">
              2. طريقة احتساب مبلغ الرسوم
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {modes.map((m) => {
                const active = cfg.mode === m.key;
                return (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => patch({ mode: m.key })}
                    className={`p-3 rounded-xl border text-right transition cursor-pointer space-y-1 ${
                      active
                        ? "bg-[#182A36] text-white border-[#182A36]"
                        : "bg-white text-slate-700 border-slate-200 hover:border-violet-300"
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-bold">
                      {m.icon}
                      <span>{m.title}</span>
                    </div>
                    <div
                      className={`text-[10px] ${
                        active ? "text-slate-300" : "text-slate-500"
                      }`}
                    >
                      {m.desc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Mode-specific configuration panel */}
          <div className="rounded-xl bg-white border border-slate-200 p-4 space-y-3">
            {/* FIXED */}
            {cfg.mode === "FIXED" && (
              <div className="flex flex-wrap items-center gap-3">
                <label className="font-bold text-slate-700">
                  المبلغ الثابت (ر.س):
                </label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={cfg.fixedAmount ?? 0}
                  onChange={(e) =>
                    patch({ fixedAmount: Math.max(0, Number(e.target.value) || 0) })
                  }
                  className="w-32 px-3 py-1.5 rounded-lg border border-slate-300 font-bold text-center"
                />
                <div className="flex flex-wrap items-center gap-1.5">
                  {[100, 250, 500, 1000, 2500].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => patch({ fixedAmount: preset })}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer border ${
                        (cfg.fixedAmount ?? 0) === preset
                          ? "bg-[#1B8354] text-white border-[#1B8354]"
                          : "bg-slate-50 text-slate-600 border-slate-200 hover:border-emerald-300"
                      }`}
                    >
                      {preset} ر.س
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* FIELD_VALUE */}
            {cfg.mode === "FIELD_VALUE" && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      الحقل المعتمد عليه في الشاشة
                    </label>
                    <select
                      value={cfg.sourceFieldKey || ""}
                      onChange={(e) =>
                        patch({ sourceFieldKey: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                    >
                      <option value="">-- اختر حقلاً من النموذج --</option>
                      {allFields.map((f) => (
                        <option key={f.key} value={f.key}>
                          {f.label} ({f.key})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      طريقة قراءة المبلغ من الحقل
                    </label>
                    <select
                      value={cfg.fieldInputMode || "MAP"}
                      onChange={(e) =>
                        patch({
                          fieldInputMode: e.target.value as
                            | "MAP"
                            | "DIRECT_NUMBER"
                            | "UNIT_RATE",
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                    >
                      <option value="MAP">جدول ربط القيم المختارة بمبالغ</option>
                      <option value="DIRECT_NUMBER">أخذ الرقم مباشرة كمبلغ</option>
                      <option value="UNIT_RATE">قيمة الحقل × سعر الوحدة</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      {cfg.fieldInputMode === "UNIT_RATE"
                        ? "سعر الوحدة (ر.س)"
                        : "المبلغ الافتراضي (ر.س)"}
                    </label>
                    {cfg.fieldInputMode === "UNIT_RATE" ? (
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={cfg.unitRate ?? 0}
                        onChange={(e) =>
                          patch({ unitRate: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 font-bold"
                      />
                    ) : (
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={cfg.defaultAmount ?? 0}
                        onChange={(e) =>
                          patch({
                            defaultAmount: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 font-bold"
                      />
                    )}
                  </div>
                </div>

                {(cfg.fieldInputMode || "MAP") === "MAP" && (
                  <div className="space-y-2 pt-2 border-t border-slate-100">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-slate-700">
                        ربط القيمة المختارة بمبلغ الرسوم
                      </span>
                      <div className="flex items-center gap-2">
                        {selectedField &&
                          (selectedField.options.length > 0 ||
                            selectedField.answerOptions.length > 0) && (
                            <button
                              type="button"
                              onClick={populateFromFieldOptions}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F0F7F4] text-[#1B8354] border border-emerald-200 font-bold cursor-pointer"
                            >
                              <Sparkles className="w-3.5 h-3.5" />
                              جلب خيارات الحقل تلقائياً
                            </button>
                          )}
                        <button
                          type="button"
                          onClick={addMapRow}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#182A36] text-white font-bold cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          إضافة قيمة
                        </button>
                      </div>
                    </div>

                    {(cfg.fieldValueMap || []).length === 0 ? (
                      <p className="text-[11px] text-slate-400">
                        لا توجد قيم مربوطة بعد. اضغط «إضافة قيمة» أو «جلب خيارات الحقل تلقائياً».
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {(cfg.fieldValueMap || []).map((row, idx) => (
                          <div
                            key={idx}
                            className="grid grid-cols-12 gap-2 items-center"
                          >
                            <input
                              value={row.value}
                              onChange={(e) =>
                                updateMapRow(idx, { value: e.target.value })
                              }
                              placeholder="قيمة الحقل / الرمز"
                              className="col-span-5 px-2.5 py-1.5 rounded-lg border border-slate-300"
                            />
                            <input
                              value={row.label || ""}
                              onChange={(e) =>
                                updateMapRow(idx, { label: e.target.value })
                              }
                              placeholder="وصف اختياري"
                              className="col-span-3 px-2.5 py-1.5 rounded-lg border border-slate-300"
                            />
                            <div className="col-span-3 flex items-center gap-1">
                              <input
                                type="number"
                                min={0}
                                step="any"
                                value={row.amount}
                                onChange={(e) =>
                                  updateMapRow(idx, {
                                    amount: Math.max(0, Number(e.target.value) || 0),
                                  })
                                }
                                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold text-center"
                              />
                              <span className="text-[10px] text-slate-500 shrink-0">
                                ر.س
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => removeMapRow(idx)}
                              className="col-span-1 p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 flex justify-center cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* LOOKUP_TABLE */}
            {cfg.mode === "LOOKUP_TABLE" && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      جدول الترميز (Lookup Table)
                    </label>
                    <select
                      value={cfg.lookupTableCode || ""}
                      onChange={(e) =>
                        patch({
                          lookupTableCode: e.target.value,
                          lookupAmountMap: {},
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                    >
                      <option value="">-- اختر جدول ترميز --</option>
                      {lookupTables.map((t) => (
                        <option key={t.code} value={t.code}>
                          {t.name} ({t.code})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      الحقل الذي يختار منه المستفيد النوع
                    </label>
                    <select
                      value={cfg.lookupFieldKey || ""}
                      onChange={(e) =>
                        patch({ lookupFieldKey: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                    >
                      <option value="">-- اختر حقلاً من النموذج --</option>
                      {allFields.map((f) => (
                        <option key={f.key} value={f.key}>
                          {f.label} ({f.key})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      المبلغ الافتراضي (ر.س)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={cfg.defaultAmount ?? 0}
                      onChange={(e) =>
                        patch({
                          defaultAmount: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 font-bold"
                    />
                  </div>
                </div>

                {cfg.lookupTableCode && (
                  <div className="pt-2 border-t border-slate-100 space-y-2">
                    <div className="font-bold text-slate-700">
                      مبالغ بنود جدول الترميز ({cfg.lookupTableCode}):
                    </div>
                    {loadingLookup ? (
                      <div className="flex items-center gap-2 text-slate-500 py-2">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        جاري تحميل عناصر الجدول...
                      </div>
                    ) : lookupItems.length === 0 ? (
                      <p className="text-[11px] text-slate-400">
                        لا توجد عناصر في هذا الجدول حالياً.
                      </p>
                    ) : (
                      <div className="max-h-60 overflow-y-auto rounded-lg border border-slate-200 divide-y divide-slate-100">
                        {lookupItems.map((item) => {
                          const currentAmt = cfg.lookupAmountMap?.[item.code] ?? "";
                          return (
                            <div
                              key={item.id}
                              className="px-3 py-2 flex items-center justify-between gap-3 bg-white"
                            >
                              <div>
                                <div className="font-bold text-slate-800">
                                  {item.label}
                                </div>
                                <div className="text-[10px] font-mono text-slate-400">
                                  {item.code}
                                </div>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="number"
                                  min={0}
                                  step="any"
                                  placeholder="0"
                                  value={currentAmt}
                                  onChange={(e) => {
                                    const raw = e.target.value;
                                    const nextMap = { ...(cfg.lookupAmountMap || {}) };
                                    if (raw === "") {
                                      delete nextMap[item.code];
                                    } else {
                                      nextMap[item.code] = Math.max(0, Number(raw) || 0);
                                    }
                                    patch({ lookupAmountMap: nextMap });
                                  }}
                                  className="w-28 px-2.5 py-1 rounded-lg border border-slate-300 font-bold text-center"
                                />
                                <span className="text-[10px] text-slate-500">
                                  ر.س
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* API */}
            {cfg.mode === "API" && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      موصل WSO2 (اختياري)
                    </label>
                    <select
                      value={cfg.apiConnectorId || ""}
                      onChange={(e) => {
                        const cid = e.target.value;
                        const found = connectors.find((c) => c.id === cid);
                        patch({
                          apiConnectorId: cid || undefined,
                          ...(found
                            ? {
                                apiEndpointPath: found.endpointPath,
                                apiHttpMethod:
                                  found.httpMethod === "GET" ? "GET" : "POST",
                                apiRequestBodyTemplate: found.requestTemplate,
                              }
                            : {}),
                        });
                      }}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                    >
                      <option value="">-- بدون موصل (مسار مخصص) --</option>
                      {connectors.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      مسار نقطة النهاية (Endpoint)
                    </label>
                    <input
                      value={cfg.apiEndpointPath || ""}
                      onChange={(e) =>
                        patch({ apiEndpointPath: e.target.value })
                      }
                      placeholder="/api/mock-wso2/calculate-fee"
                      dir="ltr"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-[11px]"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      مسار المبلغ في الاستجابة
                    </label>
                    <input
                      value={cfg.apiResponseAmountPath || ""}
                      onChange={(e) =>
                        patch({ apiResponseAmountPath: e.target.value })
                      }
                      placeholder="data.feeAmount"
                      dir="ltr"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-[11px]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    قالب بيانات الطلب المرسلة (JSON) — يدعم متغيرات الشاشة مثل{" "}
                    <code className="text-[#1B8354]">{"{{form.field_key}}"}</code>
                  </label>
                  <textarea
                    rows={4}
                    dir="ltr"
                    value={cfg.apiRequestBodyTemplate || ""}
                    onChange={(e) =>
                      patch({ apiRequestBodyTemplate: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-[11px]"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={testingApi}
                    onClick={handleTestFeeApi}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#182A36] hover:bg-slate-800 text-white font-bold cursor-pointer disabled:opacity-60"
                  >
                    {testingApi ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Plug className="w-3.5 h-3.5" />
                    )}
                    اختبار احتساب API
                  </button>

                  {apiTestResult && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-[#146C43] font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {apiTestResult}
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
