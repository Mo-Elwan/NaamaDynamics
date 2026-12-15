"use client";

import React, { useMemo, useState } from "react";
import {
  Plus,
  Trash2,
  Code2,
  SlidersHorizontal,
  Sparkles,
  Play,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  Power,
} from "lucide-react";
import type {
  BeneficiaryType,
  BusinessRule,
  BusinessRuleAction,
  BusinessRuleCondition,
  FormField,
  FormStep,
  RuleActionType,
  RuleOperator,
  RuleTargetType,
} from "@/lib/types";
import {
  evaluateBusinessRules,
  RULE_ACTION_LABELS,
  RULE_OPERATOR_LABELS,
  RULE_TARGET_LABELS,
} from "@/lib/rules-engine";

function uid(prefix: string) {
  return `${prefix}_${Math.random().toString(36).substring(2, 8)}`;
}

const FIELD_ONLY_ACTIONS: RuleActionType[] = [
  "SET_REQUIRED",
  "SET_OPTIONAL",
  "DISABLE",
  "ENABLE",
  "SET_VALUE",
  "CALCULATE",
  "CLEAR_VALUE",
];

const VALUE_NEEDED_ACTIONS: RuleActionType[] = [
  "SET_VALUE",
  "CALCULATE",
  "SHOW_ERROR",
  "SHOW_WARNING",
];

export function AdvancedRulesEditor({
  formSchema,
  rules,
  onChange,
}: {
  formSchema: FormStep[];
  rules: BusinessRule[];
  onChange: (nextRules: BusinessRule[]) => void;
}) {
  const [editorMode, setEditorMode] = useState<"VISUAL" | "JSON">("VISUAL");
  const [jsonText, setJsonText] = useState<string>("");
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [copiedJson, setCopiedJson] = useState(false);

  // Live simulator state
  const [showSimulator, setShowSimulator] = useState(false);
  const [simApplicantType, setSimApplicantType] = useState<BeneficiaryType>("INDIVIDUAL");
  const [simFormData, setSimFormData] = useState<Record<string, unknown>>({});

  // Flatten all steps, sections, and fields for smart dropdowns
  const allSteps = useMemo(
    () => formSchema.map((st, idx) => ({ id: st.id, label: `خطوة ${idx + 1}: ${st.title}` })),
    [formSchema]
  );

  const allSections = useMemo(() => {
    const list: Array<{ id: string; label: string; isRepeatable?: boolean }> = [];
    formSchema.forEach((st) => {
      st.sections.forEach((sec) => {
        list.push({
          id: sec.id,
          label: `${sec.title} (${st.title})`,
          isRepeatable: sec.isRepeatable,
        });
      });
    });
    return list;
  }, [formSchema]);

  const allFields = useMemo(() => {
    const list: Array<{ field: FormField; sectionTitle: string }> = [];
    formSchema.forEach((st) => {
      st.sections.forEach((sec) => {
        sec.fields.forEach((f) => {
          list.push({ field: f, sectionTitle: sec.title });
        });
      });
    });
    return list;
  }, [formSchema]);

  const fieldByKey = useMemo(() => {
    const map: Record<string, FormField> = {};
    allFields.forEach(({ field }) => {
      map[field.key] = field;
    });
    return map;
  }, [allFields]);

  const switchToJson = () => {
    setJsonText(JSON.stringify(rules, null, 2));
    setJsonError(null);
    setEditorMode("JSON");
  };

  const applyJson = () => {
    try {
      const parsed = JSON.parse(jsonText);
      if (!Array.isArray(parsed)) {
        setJsonError("يجب أن يكون الكود عبارة عن مصفوفة قواعد [ ... ].");
        return;
      }
      onChange(parsed as BusinessRule[]);
      setJsonError(null);
      setEditorMode("VISUAL");
    } catch (e) {
      setJsonError(`خطأ في صيغة JSON: ${(e as Error).message}`);
    }
  };

  const addRule = () => {
    const firstField = allFields[0]?.field;
    const firstSection = allSections[0];
    const newRule: BusinessRule = {
      id: uid("rule"),
      name: `قاعدة عمل #${rules.length + 1}`,
      enabled: true,
      logic: "AND",
      conditions: [
        {
          id: uid("cond"),
          source: "FIELD",
          fieldKey: firstField?.key || "",
          operator: "equals",
          value: firstField?.options?.[0] || "",
        },
      ],
      actions: [
        {
          id: uid("act"),
          type: "SHOW",
          targetType: firstSection ? "SECTION" : "FIELD",
          targetId: firstSection ? firstSection.id : firstField?.key || "",
          value: "",
        },
      ],
    };
    onChange([...rules, newRule]);
  };

  const updateRule = (idx: number, patch: Partial<BusinessRule>) => {
    onChange(rules.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };

  const removeRule = (idx: number) => {
    onChange(rules.filter((_, i) => i !== idx));
  };

  const addCondition = (ruleIdx: number) => {
    const firstField = allFields[0]?.field;
    const nextCond: BusinessRuleCondition = {
      id: uid("cond"),
      source: "FIELD",
      fieldKey: firstField?.key || "",
      operator: "equals",
      value: "",
    };
    updateRule(ruleIdx, { conditions: [...rules[ruleIdx].conditions, nextCond] });
  };

  const updateCondition = (
    ruleIdx: number,
    condIdx: number,
    patch: Partial<BusinessRuleCondition>
  ) => {
    const next = rules[ruleIdx].conditions.map((c, j) =>
      j === condIdx ? { ...c, ...patch } : c
    );
    updateRule(ruleIdx, { conditions: next });
  };

  const removeCondition = (ruleIdx: number, condIdx: number) => {
    const next = rules[ruleIdx].conditions.filter((_, j) => j !== condIdx);
    updateRule(ruleIdx, { conditions: next });
  };

  const addAction = (ruleIdx: number) => {
    const firstSection = allSections[0];
    const firstField = allFields[0]?.field;
    const nextAct: BusinessRuleAction = {
      id: uid("act"),
      type: "SHOW",
      targetType: firstSection ? "SECTION" : "FIELD",
      targetId: firstSection ? firstSection.id : firstField?.key || "",
      value: "",
    };
    updateRule(ruleIdx, { actions: [...rules[ruleIdx].actions, nextAct] });
  };

  const updateAction = (
    ruleIdx: number,
    actIdx: number,
    patch: Partial<BusinessRuleAction>
  ) => {
    const next = rules[ruleIdx].actions.map((a, j) => {
      if (j !== actIdx) return a;
      const merged = { ...a, ...patch };
      // If action is field-only, enforce targetType === "FIELD"
      if (FIELD_ONLY_ACTIONS.includes(merged.type) && merged.targetType !== "FIELD") {
        merged.targetType = "FIELD";
        merged.targetId = allFields[0]?.field.key || "";
      }
      return merged;
    });
    updateRule(ruleIdx, { actions: next });
  };

  const removeAction = (ruleIdx: number, actIdx: number) => {
    const next = rules[ruleIdx].actions.filter((_, j) => j !== actIdx);
    updateRule(ruleIdx, { actions: next });
  };

  const simResult = useMemo(
    () => evaluateBusinessRules(rules, simFormData, simApplicantType),
    [rules, simFormData, simApplicantType]
  );

  return (
    <div className="space-y-5 text-xs">
      {/* Header Banner */}
      <div className="bg-[#0B4F32] text-white rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 text-emerald-100 text-[10px] font-bold">
            <Sparkles className="w-3 h-3 text-[#6EE7B7]" />
            <span>Advanced Editor • محرك قواعد الأعمال الديناميكي</span>
          </div>
          <h2 className="text-base font-extrabold">
            التحكم الذكي في منطق الشاشة (إظهار/إخفاء، إلزامية، حسابات، وتحقق مخصص)
          </h2>
          <p className="text-emerald-100/85 text-[11.5px] max-w-2xl">
            تحكم بالكامل في سلوك الأقسام والحقول بناءً على اختيارات المستفيد أو نوع الحساب في نفاذ.
            عند ربط أي قسم/حقل بإجراء «إظهار»، يصبح مخفياً تلقائياً ولا يظهر إلا عند تحقق الشرط.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg bg-white/10 p-1">
            <button
              type="button"
              onClick={() => setEditorMode("VISUAL")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-bold transition cursor-pointer ${
                editorMode === "VISUAL"
                  ? "bg-white text-[#0B4F32]"
                  : "text-emerald-100 hover:text-white"
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              الوضع المرئي
            </button>
            <button
              type="button"
              onClick={switchToJson}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-bold transition cursor-pointer ${
                editorMode === "JSON"
                  ? "bg-white text-[#0B4F32]"
                  : "text-emerald-100 hover:text-white"
              }`}
            >
              <Code2 className="w-3.5 h-3.5" />
              كود متقدم (JSON)
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowSimulator((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/15 hover:bg-white/25 text-white font-bold transition cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            {showSimulator ? "إخفاء المحاكي" : "اختبار القواعد Live"}
          </button>

          {editorMode === "VISUAL" && (
            <button
              type="button"
              onClick={addRule}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#22A06B] hover:bg-[#1B8354] text-white font-bold shadow-xs transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              إضافة قاعدة عمل
            </button>
          )}
        </div>
      </div>

      {/* Live Simulator Panel */}
      {showSimulator && (
        <div className="bg-[#F8FAF9] border-2 border-[#1B8354]/30 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
            <div className="font-extrabold text-slate-900 flex items-center gap-2">
              <Play className="w-4 h-4 text-[#1B8354]" />
              <span>محاكي اختبار القواعد المباشر (Live Rule Simulator)</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-slate-500 font-semibold">نوع المستفيد:</span>
              <select
                value={simApplicantType}
                onChange={(e) => setSimApplicantType(e.target.value as BeneficiaryType)}
                className="px-2.5 py-1 rounded border border-slate-300 bg-white font-semibold"
              >
                <option value="INDIVIDUAL">أفراد</option>
                <option value="BUSINESS">قطاع أعمال / شركات</option>
                <option value="GOVERNMENT">جهات حكومية</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Test inputs */}
            <div className="lg:col-span-6 space-y-2.5">
              <div className="font-bold text-slate-700">أدخل قيماً تجريبية لحقول النموذج:</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-60 overflow-y-auto pl-1">
                {allFields.map(({ field }) => (
                  <div key={field.id} className="bg-white p-2.5 rounded-lg border border-slate-200">
                    <label className="block text-[11px] font-bold text-slate-700 mb-1 truncate">
                      {field.label}{" "}
                      <span className="font-mono text-[10px] text-slate-400">({field.key})</span>
                    </label>
                    {field.type === "select" && field.options && field.options.length > 0 ? (
                      <select
                        value={String(simFormData[field.key] ?? "")}
                        onChange={(e) =>
                          setSimFormData((p) => ({ ...p, [field.key]: e.target.value }))
                        }
                        className="w-full px-2 py-1 rounded border border-slate-300 bg-white"
                      >
                        <option value="">— اختر —</option>
                        {field.options.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        value={String(simFormData[field.key] ?? "")}
                        onChange={(e) =>
                          setSimFormData((p) => ({ ...p, [field.key]: e.target.value }))
                        }
                        placeholder="قيمة تجريبية..."
                        className="w-full px-2 py-1 rounded border border-slate-300"
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Live evaluation output */}
            <div className="lg:col-span-6 bg-white rounded-lg border border-slate-200 p-4 space-y-3">
              <div className="font-bold text-slate-800">نتيجة تقييم المحرك لحظياً:</div>
              <div className="flex flex-wrap gap-2">
                <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-[#1B8354] font-bold">
                  قواعد متحققة: {simResult.matchedRuleIds.length} / {rules.filter((r) => r.enabled).length}
                </span>
                <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-bold">
                  أقسام مخفية: {simResult.hiddenSections.size}
                </span>
                <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-bold">
                  حقول مخفية: {simResult.hiddenFields.size}
                </span>
              </div>

              {simResult.errors.length > 0 && (
                <div className="p-2.5 rounded bg-rose-50 border border-rose-200 text-rose-700 space-y-1">
                  <div className="font-bold">أخطاء منع المتابعة:</div>
                  {simResult.errors.map((err, i) => (
                    <div key={i}>• {err.message}</div>
                  ))}
                </div>
              )}

              {simResult.warnings.length > 0 && (
                <div className="p-2.5 rounded bg-amber-50 border border-amber-200 text-amber-800 space-y-1">
                  <div className="font-bold">تنبيهات إرشادية:</div>
                  {simResult.warnings.map((w, i) => (
                    <div key={i}>• {w.message}</div>
                  ))}
                </div>
              )}

              {Object.keys(simResult.computedValues).length > 0 && (
                <div className="p-2.5 rounded bg-indigo-50 border border-indigo-200 text-indigo-800 space-y-1">
                  <div className="font-bold">قيم محسوبة تلقائياً:</div>
                  {Object.entries(simResult.computedValues).map(([k, v]) => (
                    <div key={k} className="font-mono">
                      {k} = {v}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* JSON ADVANCED CODE MODE */}
      {editorMode === "JSON" ? (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">
                محرر القواعد المتقدم (JSON Rules Schema)
              </h3>
              <p className="text-slate-500 mt-0.5">
                يمكنك تعديل القواعد مباشرةً أو نسخها ولصقها بين الخدمات. يتم التحقق من صحة الصيغة
                قبل التطبيق.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(jsonText);
                  setCopiedJson(true);
                  setTimeout(() => setCopiedJson(false), 1800);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 font-bold text-slate-700 cursor-pointer"
              >
                {copiedJson ? (
                  <Check className="w-3.5 h-3.5 text-[#1B8354]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copiedJson ? "تم النسخ" : "نسخ JSON"}
              </button>
              <button
                type="button"
                onClick={applyJson}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#1B8354] hover:bg-[#146C43] text-white font-bold cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                تطبيق التعديلات والعودة للمرئي
              </button>
            </div>
          </div>

          {jsonError && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 flex items-center gap-2 font-semibold">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{jsonError}</span>
            </div>
          )}

          <textarea
            dir="ltr"
            rows={18}
            value={jsonText}
            onChange={(e) => {
              setJsonText(e.target.value);
              setJsonError(null);
            }}
            spellCheck={false}
            className="w-full p-4 rounded-xl bg-[#182A36] text-emerald-200 font-mono text-xs leading-relaxed border border-slate-700 focus:outline-none focus:border-[#4ADE80]"
          />
        </div>
      ) : rules.length === 0 ? (
        /* EMPTY STATE */
        <div className="bg-white rounded-xl border border-dashed border-slate-300 p-10 text-center space-y-3">
          <Sparkles className="w-9 h-9 text-[#1B8354] mx-auto" />
          <div className="font-extrabold text-slate-800 text-sm">
            لا توجد قواعد أعمال مضافة لهذه الخدمة بعد
          </div>
          <p className="text-slate-500 max-w-lg mx-auto leading-relaxed">
            مثال عملي: أضف حقل «نوع صك الملكية» (صك ملكية / عقد إيجار / حصر ورثة / وكيل ورثة)، ثم
            أنشئ قاعدة لكل خيار لإظهار القسم الخاص به تلقائياً وإلزام المرفقات المرتبطة به.
          </p>
          <button
            type="button"
            onClick={addRule}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#1B8354] hover:bg-[#146C43] text-white font-bold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            إنشاء أول قاعدة عمل
          </button>
        </div>
      ) : (
        /* VISUAL RULE CARDS */
        <div className="space-y-4">
          {rules.map((rule, ruleIdx) => (
            <div
              key={rule.id}
              className={`bg-white rounded-xl border transition overflow-hidden ${
                rule.enabled
                  ? "border-slate-200 shadow-2xs"
                  : "border-slate-200/70 opacity-65"
              }`}
            >
              {/* Rule Top Header */}
              <div className="px-4 py-3 bg-[#F8FAF9] border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 flex-1 min-w-[220px]">
                  <span className="w-6 h-6 rounded-full bg-[#0B4F32] text-white font-bold flex items-center justify-center text-[11px] shrink-0">
                    {ruleIdx + 1}
                  </span>
                  <input
                    value={rule.name}
                    onChange={(e) => updateRule(ruleIdx, { name: e.target.value })}
                    placeholder="اسم القاعدة (مثال: إظهار قسم عقد الإيجار)"
                    className="flex-1 max-w-md px-3 py-1.5 rounded-md border border-slate-300 bg-white font-bold text-slate-900"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => updateRule(ruleIdx, { enabled: !rule.enabled })}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-bold cursor-pointer transition ${
                      rule.enabled
                        ? "bg-[#E6F4EC] text-[#1B8354]"
                        : "bg-slate-200 text-slate-600"
                    }`}
                  >
                    <Power className="w-3.5 h-3.5" />
                    {rule.enabled ? "مفعّلة" : "معطّلة"}
                  </button>
                  <button
                    type="button"
                    onClick={() => removeRule(ruleIdx)}
                    className="p-1.5 text-rose-500 hover:bg-rose-50 rounded cursor-pointer"
                    title="حذف القاعدة"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="p-4 space-y-4">
                {/* WHEN: CONDITIONS */}
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded bg-indigo-50 text-indigo-700 font-extrabold text-[11px]">
                        عندما (WHEN)
                      </span>
                      <select
                        value={rule.logic}
                        onChange={(e) =>
                          updateRule(ruleIdx, { logic: e.target.value as "AND" | "OR" })
                        }
                        className="px-2.5 py-1 rounded border border-slate-300 bg-white font-bold text-[11px]"
                      >
                        <option value="AND">تتحقق جميع الشروط معاً (AND)</option>
                        <option value="OR">يتحقق أي شرط واحد على الأقل (OR)</option>
                      </select>
                    </div>
                    <button
                      type="button"
                      onClick={() => addCondition(ruleIdx)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-indigo-200 bg-indigo-50/50 text-indigo-700 hover:bg-indigo-100 font-bold cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      إضافة شرط
                    </button>
                  </div>

                  {rule.conditions.length === 0 ? (
                    <div className="text-[11px] text-slate-500 bg-slate-50 px-3 py-2 rounded border border-dashed border-slate-200">
                      بدون شروط — ستُنفّذ هذه القاعدة دائماً (مفيد للمعادلات الحسابية التلقائية).
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {rule.conditions.map((cond, condIdx) => {
                        const selectedField =
                          cond.source === "FIELD" ? fieldByKey[cond.fieldKey] : undefined;
                        const needsValue =
                          cond.operator !== "is_empty" && cond.operator !== "is_not_empty";
                        const hasStaticOptions =
                          selectedField?.type === "select" &&
                          Array.isArray(selectedField.options) &&
                          selectedField.options.length > 0 &&
                          (cond.operator === "equals" || cond.operator === "not_equals");

                        return (
                          <div
                            key={cond.id}
                            className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-slate-50 p-2.5 rounded-lg border border-slate-200"
                          >
                            <div className="sm:col-span-2">
                              <select
                                value={cond.source}
                                onChange={(e) =>
                                  updateCondition(ruleIdx, condIdx, {
                                    source: e.target.value as "FIELD" | "APPLICANT_TYPE",
                                    value: e.target.value === "APPLICANT_TYPE" ? "INDIVIDUAL" : "",
                                  })
                                }
                                className="w-full px-2 py-1.5 rounded border border-slate-300 bg-white font-semibold"
                              >
                                <option value="FIELD">حقل في النموذج</option>
                                <option value="APPLICANT_TYPE">نوع المستفيد (نفاذ)</option>
                              </select>
                            </div>

                            <div className="sm:col-span-3">
                              {cond.source === "APPLICANT_TYPE" ? (
                                <div className="px-2.5 py-1.5 rounded bg-emerald-50 border border-emerald-200 text-[#0B4F32] font-bold">
                                  نوع حساب المستفيد
                                </div>
                              ) : (
                                <select
                                  value={cond.fieldKey}
                                  onChange={(e) =>
                                    updateCondition(ruleIdx, condIdx, {
                                      fieldKey: e.target.value,
                                      value: "",
                                    })
                                  }
                                  className="w-full px-2 py-1.5 rounded border border-slate-300 bg-white font-semibold"
                                >
                                  <option value="">— اختر الحقل المؤثر —</option>
                                  {allFields.map(({ field, sectionTitle }) => (
                                    <option key={field.id} value={field.key}>
                                      {field.label} ({sectionTitle})
                                    </option>
                                  ))}
                                </select>
                              )}
                            </div>

                            <div className="sm:col-span-3">
                              <select
                                value={cond.operator}
                                onChange={(e) =>
                                  updateCondition(ruleIdx, condIdx, {
                                    operator: e.target.value as RuleOperator,
                                  })
                                }
                                className="w-full px-2 py-1.5 rounded border border-slate-300 bg-white font-semibold"
                              >
                                {(Object.keys(RULE_OPERATOR_LABELS) as RuleOperator[]).map((op) => (
                                  <option key={op} value={op}>
                                    {RULE_OPERATOR_LABELS[op]}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div className="sm:col-span-3">
                              {!needsValue ? (
                                <div className="px-2.5 py-1.5 text-slate-400 text-[11px]">
                                  لا يتطلب قيمة
                                </div>
                              ) : cond.source === "APPLICANT_TYPE" ? (
                                <select
                                  value={cond.value}
                                  onChange={(e) =>
                                    updateCondition(ruleIdx, condIdx, { value: e.target.value })
                                  }
                                  className="w-full px-2 py-1.5 rounded border border-slate-300 bg-white font-semibold"
                                >
                                  <option value="INDIVIDUAL">أفراد</option>
                                  <option value="COMPANY">شركات</option>
                                  <option value="GOVERNMENT">جهات حكومية</option>
                                </select>
                              ) : hasStaticOptions ? (
                                <select
                                  value={cond.value}
                                  onChange={(e) =>
                                    updateCondition(ruleIdx, condIdx, { value: e.target.value })
                                  }
                                  className="w-full px-2 py-1.5 rounded border border-[#1B8354]/40 bg-white font-bold text-[#0B4F32]"
                                >
                                  <option value="">— اختر القيمة —</option>
                                  {selectedField!.options!.map((opt) => (
                                    <option key={opt} value={opt}>
                                      {opt}
                                    </option>
                                  ))}
                                </select>
                              ) : selectedField?.type === "checkbox" ? (
                                <select
                                  value={cond.value}
                                  onChange={(e) =>
                                    updateCondition(ruleIdx, condIdx, { value: e.target.value })
                                  }
                                  className="w-full px-2 py-1.5 rounded border border-slate-300 bg-white font-semibold"
                                >
                                  <option value="true">نعم (محدد)</option>
                                  <option value="false">لا (غير محدد)</option>
                                </select>
                              ) : (
                                <input
                                  value={cond.value}
                                  onChange={(e) =>
                                    updateCondition(ruleIdx, condIdx, { value: e.target.value })
                                  }
                                  placeholder={
                                    cond.operator === "in"
                                      ? "قيمة 1, قيمة 2"
                                      : "أدخل القيمة المطلوبة..."
                                  }
                                  className="w-full px-2.5 py-1.5 rounded border border-slate-300 bg-white"
                                />
                              )}
                            </div>

                            <div className="sm:col-span-1 flex justify-end">
                              <button
                                type="button"
                                onClick={() => removeCondition(ruleIdx, condIdx)}
                                className="p-1.5 text-rose-500 hover:bg-rose-50 rounded cursor-pointer"
                                title="حذف الشرط"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* THEN: ACTIONS */}
                <div className="space-y-2.5 pt-2 border-t border-slate-100">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded bg-[#E6F4EC] text-[#0B4F32] font-extrabold text-[11px]">
                      نفّذ الإجراءات التالية (THEN)
                    </span>
                    <button
                      type="button"
                      onClick={() => addAction(ruleIdx)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-emerald-200 bg-emerald-50/50 text-[#1B8354] hover:bg-emerald-100 font-bold cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      إضافة إجراء
                    </button>
                  </div>

                  <div className="space-y-2">
                    {rule.actions.map((act, actIdx) => {
                      const isFieldOnly = FIELD_ONLY_ACTIONS.includes(act.type);
                      const needsActionValue = VALUE_NEEDED_ACTIONS.includes(act.type);
                      const isMessageAction =
                        act.type === "SHOW_ERROR" || act.type === "SHOW_WARNING";

                      return (
                        <div
                          key={act.id}
                          className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-[#F0F7F4]/60 p-2.5 rounded-lg border border-emerald-200/70"
                        >
                          <div className="sm:col-span-3">
                            <select
                              value={act.type}
                              onChange={(e) =>
                                updateAction(ruleIdx, actIdx, {
                                  type: e.target.value as RuleActionType,
                                })
                              }
                              className="w-full px-2 py-1.5 rounded border border-slate-300 bg-white font-bold text-[#0B4F32]"
                            >
                              {(Object.keys(RULE_ACTION_LABELS) as RuleActionType[]).map((at) => (
                                <option key={at} value={at}>
                                  {RULE_ACTION_LABELS[at]}
                                </option>
                              ))}
                            </select>
                          </div>

                          {!isMessageAction && (
                            <div className="sm:col-span-2">
                              <select
                                value={isFieldOnly ? "FIELD" : act.targetType}
                                disabled={isFieldOnly}
                                onChange={(e) => {
                                  const nextTargetType = e.target.value as RuleTargetType;
                                  const defaultId =
                                    nextTargetType === "SECTION"
                                      ? allSections[0]?.id || ""
                                      : nextTargetType === "STEP"
                                        ? allSteps[0]?.id || ""
                                        : allFields[0]?.field.key || "";
                                  updateAction(ruleIdx, actIdx, {
                                    targetType: nextTargetType,
                                    targetId: defaultId,
                                  });
                                }}
                                className="w-full px-2 py-1.5 rounded border border-slate-300 bg-white font-semibold disabled:bg-slate-100"
                              >
                                {(Object.keys(RULE_TARGET_LABELS) as RuleTargetType[]).map((tt) => (
                                  <option key={tt} value={tt}>
                                    {RULE_TARGET_LABELS[tt]}
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}

                          {!isMessageAction && (
                            <div className={needsActionValue ? "sm:col-span-3" : "sm:col-span-6"}>
                              <select
                                value={act.targetId}
                                onChange={(e) =>
                                  updateAction(ruleIdx, actIdx, { targetId: e.target.value })
                                }
                                className="w-full px-2 py-1.5 rounded border border-slate-300 bg-white font-semibold"
                              >
                                <option value="">— اختر الهدف —</option>
                                {act.targetType === "SECTION" &&
                                  allSections.map((sec) => (
                                    <option key={sec.id} value={sec.id}>
                                      {sec.label} {sec.isRepeatable ? "(متعدد)" : ""}
                                    </option>
                                  ))}
                                {act.targetType === "STEP" &&
                                  allSteps.map((st) => (
                                    <option key={st.id} value={st.id}>
                                      {st.label}
                                    </option>
                                  ))}
                                {act.targetType === "FIELD" &&
                                  allFields.map(({ field, sectionTitle }) => (
                                    <option key={field.id} value={field.key}>
                                      {field.label} ({sectionTitle})
                                    </option>
                                  ))}
                              </select>
                            </div>
                          )}

                          {needsActionValue && (
                            <div className={isMessageAction ? "sm:col-span-8" : "sm:col-span-3"}>
                              <input
                                dir={act.type === "CALCULATE" ? "ltr" : "rtl"}
                                value={act.value || ""}
                                onChange={(e) =>
                                  updateAction(ruleIdx, actIdx, { value: e.target.value })
                                }
                                placeholder={
                                  act.type === "CALCULATE"
                                    ? "مثال: {{count}} * 50 أو SUM(sec_id.count)"
                                    : act.type === "SET_VALUE"
                                      ? "القيمة الثابتة..."
                                      : act.type === "SHOW_ERROR"
                                        ? "رسالة الخطأ التي تمنع المتابعة..."
                                        : "رسالة التنبيه الإرشادي للمستفيد..."
                                }
                                className="w-full px-2.5 py-1.5 rounded border border-slate-300 bg-white font-medium"
                              />
                            </div>
                          )}

                          <div className="sm:col-span-1 flex justify-end">
                            <button
                              type="button"
                              onClick={() => removeAction(ruleIdx, actIdx)}
                              className="p-1.5 text-rose-500 hover:bg-rose-50 rounded cursor-pointer"
                              title="حذف الإجراء"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
