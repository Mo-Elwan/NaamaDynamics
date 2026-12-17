"use client";

import React, { useEffect, useMemo, useState } from "react";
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
  Eye,
  EyeOff,
  RotateCcw,
} from "lucide-react";
import type {
  ApiCallConfig,
  BeneficiaryType,
  BusinessRule,
  BusinessRuleAction,
  BusinessRuleCondition,
  FormField,
  FormStep,
  RuleActionType,
  RuleOperator,
  RuleTargetType,
  RuleTrigger,
} from "@/lib/types";
import {
  evaluateBusinessRules,
  RULE_ACTION_LABELS,
  RULE_OPERATOR_LABELS,
  RULE_TARGET_LABELS,
  RULE_TRIGGER_LABELS,
} from "@/lib/rules-engine";
import { ApiCallConfigEditor, SimpleConnectorOption } from "./ApiCallConfigEditor";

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
  const [activeTriggerTab, setActiveTriggerTab] = useState<RuleTrigger>("ON_FIELD_CHANGE");
  const [connectors, setConnectors] = useState<SimpleConnectorOption[]>([]);
  const [jsonText, setJsonText] = useState<string>("");
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [copiedJson, setCopiedJson] = useState(false);

  // Live simulator state
  const [showSimulator, setShowSimulator] = useState(false);
  const [simApplicantType, setSimApplicantType] = useState<BeneficiaryType>("INDIVIDUAL");
  const [simFormData, setSimFormData] = useState<Record<string, unknown>>({});

  useEffect(() => {
    fetch("/api/connectors")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) setConnectors(data as SimpleConnectorOption[]);
      })
      .catch(() => {});
  }, []);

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

  const repeatableSections = useMemo(
    () => allSections.filter((s) => s.isRepeatable),
    [allSections]
  );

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

  const defaultApiConfig = (): ApiCallConfig => ({
    endpointPath: "/api/mock-wso2/deed-verify",
    httpMethod: "POST",
    requestBodyTemplate: JSON.stringify(
      { nationalId: "{{applicant.nationalId}}" },
      null,
      2
    ),
    successPath: "data.valid",
    successValue: "true",
    errorMessagePath: "data.errorMessage",
    onFailurePolicy: "BLOCK",
    responseMappings: [],
  });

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
    const isApiLifecycle = activeTriggerTab !== "ON_FIELD_CHANGE";

    const newRule: BusinessRule = {
      id: uid("rule"),
      name: isApiLifecycle
        ? `قاعدة تكامل API (${RULE_TRIGGER_LABELS[activeTriggerTab].split(" (")[0]})`
        : `قاعدة عمل #${rules.length + 1}`,
      enabled: true,
      trigger: activeTriggerTab,
      ...(activeTriggerTab === "ON_STEP_NEXT" && allSteps[0]
        ? { triggerStepId: allSteps[0].id }
        : {}),
      logic: "AND",
      conditions: isApiLifecycle
        ? []
        : [
            {
              id: uid("cond"),
              source: "FIELD",
              fieldKey: firstField?.key || "",
              operator: "equals",
              value: firstField?.options?.[0] || "",
            },
          ],
      actions: isApiLifecycle
        ? [
            {
              id: uid("act"),
              type: "CALL_API",
              targetType: "FIELD",
              targetId: "",
              apiConfig: defaultApiConfig(),
            },
          ]
        : [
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

  const insertPresetRule = (
    preset: "DEED_ON_CHANGE" | "ELIGIBILITY_BEFORE_SUBMIT" | "SADAD_AFTER_SUBMIT" | "LIVESTOCK_ON_LOAD"
  ) => {
    const deedKey =
      allFields.find((f) => f.field.key.includes("deed"))?.field.key ||
      allFields[0]?.field.key ||
      "deed_number";
    const repSecId = repeatableSections[0]?.id || "";

    let rule: BusinessRule;
    if (preset === "DEED_ON_CHANGE") {
      setActiveTriggerTab("ON_FIELD_CHANGE");
      rule = {
        id: uid("rule"),
        name: "التحقق اللحظي من صك الملكية عبر وزارة العدل (WSO2)",
        enabled: true,
        trigger: "ON_FIELD_CHANGE",
        triggerFieldKey: deedKey,
        logic: "AND",
        conditions: [
          { id: uid("cond"), source: "FIELD", fieldKey: deedKey, operator: "is_not_empty", value: "" },
        ],
        actions: [
          {
            id: uid("act"),
            type: "CALL_API",
            targetType: "FIELD",
            targetId: "",
            apiConfig: {
              endpointPath: "/api/mock-wso2/deed-verify",
              httpMethod: "POST",
              requestBodyTemplate: JSON.stringify(
                {
                  deedNumber: `{{form.${deedKey}}}`,
                  nationalId: "{{applicant.nationalId}}",
                  applicantName: "{{applicant.fullName}}",
                },
                null,
                2
              ),
              successPath: "data.valid",
              successValue: "true",
              errorMessagePath: "data.errorMessage",
              onFailurePolicy: "BLOCK",
              responseMappings: [
                {
                  sourcePath: "data.deedStatus",
                  targetKind: "OUTPUT",
                  targetKey: "deed_verify_status",
                  label: "حالة التحقق من الصك",
                },
              ],
            },
          },
        ],
      };
    } else if (preset === "ELIGIBILITY_BEFORE_SUBMIT") {
      setActiveTriggerTab("BEFORE_SUBMIT");
      rule = {
        id: uid("rule"),
        name: "التحقق من الأهلية ومنع الحفظ عند وجود مخالفة (قبل الإرسال)",
        enabled: true,
        trigger: "BEFORE_SUBMIT",
        logic: "AND",
        conditions: [],
        actions: [
          {
            id: uid("act"),
            type: "CALL_API",
            targetType: "FIELD",
            targetId: "",
            apiConfig: {
              endpointPath: "/api/mock-wso2/pre-submit-eligibility",
              httpMethod: "POST",
              requestBodyTemplate: JSON.stringify(
                {
                  nationalId: "{{applicant.nationalId}}",
                  projectName: "{{form.project_name}}",
                  deedNumber: `{{form.${deedKey}}}`,
                },
                null,
                2
              ),
              successPath: "data.eligible",
              successValue: "true",
              errorMessagePath: "data.errorMessage",
              onFailurePolicy: "BLOCK",
              responseMappings: [
                {
                  sourcePath: "data.clearanceRef",
                  targetKind: "OUTPUT",
                  targetKey: "eligibility_ref",
                  label: "مرجع التحقق من الأهلية",
                },
              ],
            },
          },
        ],
      };
    } else if (preset === "SADAD_AFTER_SUBMIT") {
      setActiveTriggerTab("AFTER_SUBMIT");
      rule = {
        id: uid("rule"),
        name: "إصدار فاتورة سداد تلقائياً بعد حفظ الطلب (WSO2)",
        enabled: true,
        trigger: "AFTER_SUBMIT",
        logic: "AND",
        conditions: [],
        actions: [
          {
            id: uid("act"),
            type: "CALL_API",
            targetType: "FIELD",
            targetId: "",
            apiConfig: {
              endpointPath: "/api/mock-wso2/post-submit-sadad",
              httpMethod: "POST",
              requestBodyTemplate: JSON.stringify(
                {
                  requestNumber: "{{request.requestNumber}}",
                  nationalId: "{{applicant.nationalId}}",
                },
                null,
                2
              ),
              successPath: "data.issued",
              successValue: "true",
              errorMessagePath: "data.errorMessage",
              onFailurePolicy: "WARN_ONLY",
              responseMappings: [
                {
                  sourcePath: "data.invoiceNumber",
                  targetKind: "OUTPUT",
                  targetKey: "sadad_invoice",
                  label: "رقم فاتورة سداد",
                },
                {
                  sourcePath: "data.amount",
                  targetKind: "OUTPUT",
                  targetKey: "sadad_amount",
                  label: "مبلغ الفاتورة",
                },
              ],
            },
          },
        ],
      };
    } else {
      setActiveTriggerTab("ON_LOAD");
      rule = {
        id: uid("rule"),
        name: "تعبئة جدول الحيوانات تلقائياً من سجل أنعام عند فتح الشاشة",
        enabled: true,
        trigger: "ON_LOAD",
        logic: "AND",
        conditions: [],
        actions: [
          {
            id: uid("act"),
            type: "CALL_API",
            targetType: "SECTION",
            targetId: repSecId,
            apiConfig: {
              endpointPath: "/api/mock-wso2/fetch-livestock",
              httpMethod: "POST",
              requestBodyTemplate: JSON.stringify(
                { nationalId: "{{applicant.nationalId}}" },
                null,
                2
              ),
              successPath: "data.found",
              successValue: "true",
              onFailurePolicy: "WARN_ONLY",
              responseMappings: repSecId
                ? [
                    {
                      sourcePath: "data.animals",
                      targetKind: "REPEATABLE_SECTION",
                      targetKey: repSecId,
                    },
                  ]
                : [],
            },
          },
        ],
      };
    }

    onChange([...rules, rule]);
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
    const rule = rules[ruleIdx];
    const isApiLifecycle = rule.trigger && rule.trigger !== "ON_FIELD_CHANGE";
    const firstSection = allSections[0];
    const firstField = allFields[0]?.field;
    const nextAct: BusinessRuleAction = isApiLifecycle
      ? {
          id: uid("act"),
          type: "CALL_API",
          targetType: "FIELD",
          targetId: "",
          apiConfig: defaultApiConfig(),
        }
      : {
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
      if (merged.type === "CALL_API" && !merged.apiConfig) {
        merged.apiConfig = defaultApiConfig();
      }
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

  useEffect(() => {
    if (!showSimulator) return;
    const computedEntries = Object.entries(simResult.computedValues);
    const clearedKeys = Array.from(simResult.clearedFields);
    if (computedEntries.length === 0 && clearedKeys.length === 0) return;

    setSimFormData((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const [k, v] of computedEntries) {
        if (String(prev[k] ?? "") !== String(v)) {
          next[k] = v;
          changed = true;
        }
      }
      for (const k of clearedKeys) {
        if (prev[k] !== undefined && prev[k] !== "") {
          next[k] = "";
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [showSimulator, simResult.computedValues, simResult.clearedFields]);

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

      {/* Live Simulator Panel (Interactive Live Preview + Detailed Rules Breakdown) */}
      {showSimulator && (
        <div className="bg-[#F8FAF9] border-2 border-[#1B8354]/40 rounded-xl p-5 space-y-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
            <div className="space-y-0.5">
              <div className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
                <Play className="w-4 h-4 text-[#1B8354]" />
                <span>محاكي اختبار القواعد المباشر (معاينة حية للشاشة)</span>
              </div>
              <p className="text-[11px] text-slate-500">
                جرّب تغيير القيم في النموذج أدناه وشاهد الأقسام والحقول تظهر وتختفي وتتغير إلزاميتها
                لحظياً كما سيراها المستفيد.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-1.5">
                <span className="text-slate-600 font-bold">نوع المستفيد:</span>
                <select
                  value={simApplicantType}
                  onChange={(e) => setSimApplicantType(e.target.value as BeneficiaryType)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold"
                >
                  <option value="INDIVIDUAL">أفراد</option>
                  <option value="BUSINESS">قطاع أعمال</option>
                  <option value="GOVERNMENT">جهات حكومية</option>
                  <option value="VISITOR">زوار المملكة</option>
                  <option value="VOLUNTARY">الجمعيات التطوعية</option>
                </select>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSimFormData({});
                  setSimApplicantType("INDIVIDUAL");
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-bold cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                إعادة تعيين
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Right 7 cols: Live Interactive Form Preview */}
            <div className="lg:col-span-7 space-y-4">
              {/* Live Errors & Warnings */}
              {simResult.warnings.map((w, i) => (
                <div
                  key={`sim-w-${i}`}
                  className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 font-semibold flex items-center gap-2"
                >
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>{w.message}</span>
                </div>
              ))}
              {simResult.errors.map((err, i) => (
                <div
                  key={`sim-e-${i}`}
                  className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 font-bold flex items-center gap-2"
                >
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{err.message}</span>
                </div>
              ))}

              {formSchema.map((step, sIdx) => {
                const isStepHidden = simResult.hiddenSteps.has(step.id);
                if (isStepHidden) {
                  return (
                    <div
                      key={step.id}
                      className="p-3 rounded-lg border border-dashed border-slate-300 bg-slate-100/70 text-slate-400 flex items-center justify-between"
                    >
                      <span className="font-bold">
                        خطوة {sIdx + 1}: {step.title}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold">
                        <EyeOff className="w-3.5 h-3.5" />
                        مخفية بواسطة قاعدة عمل
                      </span>
                    </div>
                  );
                }

                const visibleSections = step.sections.filter(
                  (sec) => !simResult.hiddenSections.has(sec.id)
                );

                return (
                  <div
                    key={step.id}
                    className="bg-white rounded-xl border border-slate-200 overflow-hidden"
                  >
                    <div className="px-4 py-2.5 bg-[#0B4F32]/5 border-b border-slate-200 flex items-center justify-between">
                      <span className="font-extrabold text-[#0B4F32]">
                        خطوة {sIdx + 1}: {step.title}
                      </span>
                      <span className="text-[10px] font-bold text-slate-500">
                        {visibleSections.length} / {step.sections.length} أقسام ظاهرة
                      </span>
                    </div>

                    <div className="p-4 space-y-4">
                      {visibleSections.length === 0 ? (
                        <div className="text-center py-4 text-slate-400">
                          جميع أقسام هذه الخطوة مخفية حالياً حتى يتحقق شرط الإظهار.
                        </div>
                      ) : (
                        visibleSections.map((sec) => {
                          const visibleFields = sec.fields.filter(
                            (f) => !f.hidden && !simResult.hiddenFields.has(f.key)
                          );
                          return (
                            <div
                              key={sec.id}
                              className="p-3.5 rounded-lg border border-emerald-200/80 bg-[#FAFCFB] space-y-3"
                            >
                              <div className="flex items-center justify-between border-b border-slate-200/70 pb-2">
                                <span className="font-bold text-[#1B8354] flex items-center gap-1.5">
                                  <Eye className="w-3.5 h-3.5" />
                                  {sec.title}
                                </span>
                                {sec.isRepeatable && (
                                  <span className="px-2 py-0.5 rounded-full bg-[#E6F4EC] text-[#1B8354] text-[10px] font-bold">
                                    قسم متعدد
                                  </span>
                                )}
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                {visibleFields.map((field) => {
                                  const isReq =
                                    simResult.requiredOverrides[field.key] ?? field.required;
                                  const isDis = simResult.disabledFields.has(field.key);
                                  const val = simFormData[field.key] ?? "";

                                  return (
                                    <div key={field.id} className="space-y-1">
                                      <label className="block text-[11px] font-bold text-slate-700">
                                        {isReq && <span className="text-rose-500 ml-1">*</span>}
                                        {field.label}
                                        {isDis && (
                                          <span className="mr-1.5 px-1.5 py-0.5 rounded bg-slate-200 text-slate-600 text-[9px]">
                                            معطّل
                                          </span>
                                        )}
                                      </label>

                                      {field.type === "select" &&
                                      field.options &&
                                      field.options.length > 0 ? (
                                        <select
                                          disabled={isDis}
                                          value={String(val)}
                                          onChange={(e) =>
                                            setSimFormData((p) => ({
                                              ...p,
                                              [field.key]: e.target.value,
                                            }))
                                          }
                                          className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 bg-white font-semibold disabled:bg-slate-100 disabled:text-slate-500"
                                        >
                                          <option value="">— اختر —</option>
                                          {field.options.map((opt) => (
                                            <option key={opt} value={opt}>
                                              {opt}
                                            </option>
                                          ))}
                                        </select>
                                      ) : field.type === "checkbox" ? (
                                        <label className="inline-flex items-center gap-2 pt-1 cursor-pointer">
                                          <input
                                            type="checkbox"
                                            disabled={isDis}
                                            checked={Boolean(val)}
                                            onChange={(e) =>
                                              setSimFormData((p) => ({
                                                ...p,
                                                [field.key]: e.target.checked,
                                              }))
                                            }
                                            className="w-4 h-4 accent-[#1B8354]"
                                          />
                                          <span className="text-[11px] text-slate-600">نعم</span>
                                        </label>
                                      ) : (
                                        <input
                                          type={
                                            field.type === "number"
                                              ? "number"
                                              : field.type === "date"
                                                ? "date"
                                                : "text"
                                          }
                                          disabled={isDis}
                                          value={String(val)}
                                          onChange={(e) =>
                                            setSimFormData((p) => ({
                                              ...p,
                                              [field.key]: e.target.value,
                                            }))
                                          }
                                          placeholder={`أدخل ${field.label}...`}
                                          className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 bg-white disabled:bg-slate-100 disabled:text-slate-500"
                                        />
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Left 5 cols: Detailed Live Evaluation Report */}
            <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-4 space-y-4">
              <div className="font-extrabold text-slate-900 border-b border-slate-100 pb-2 flex items-center justify-between">
                <span>تقرير تقييم القواعد لحظياً</span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#E6F4EC] text-[#1B8354] text-[11px] font-bold">
                  {simResult.matchedRuleIds.length} / {rules.filter((r) => r.enabled).length} متحققة
                </span>
              </div>

              {/* Rule-by-rule status */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold text-slate-500">حالة كل قاعدة:</div>
                {rules.length === 0 ? (
                  <div className="text-slate-400 text-[11px]">لا توجد قواعد مضافة بعد.</div>
                ) : (
                  rules.map((r) => {
                    const matched = simResult.matchedRuleIds.includes(r.id);
                    return (
                      <div
                        key={r.id}
                        className={`px-3 py-2 rounded-lg border flex items-center justify-between gap-2 ${
                          !r.enabled
                            ? "bg-slate-50 border-slate-200 text-slate-400"
                            : matched
                              ? "bg-[#E6F4EC] border-[#1B8354]/40 text-[#0B4F32]"
                              : "bg-slate-50 border-slate-200 text-slate-600"
                        }`}
                      >
                        <span className="font-bold truncate">{r.name}</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                            !r.enabled
                              ? "bg-slate-200 text-slate-500"
                              : matched
                                ? "bg-[#1B8354] text-white"
                                : "bg-slate-200 text-slate-600"
                          }`}
                        >
                          {!r.enabled ? "معطّلة" : matched ? "✓ متحققة" : "غير متحققة"}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Visible vs Hidden Sections */}
              {allSections.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-slate-100">
                  <div className="text-[11px] font-bold text-slate-500">حالة الأقسام حالياً:</div>
                  <div className="flex flex-wrap gap-1.5">
                    {allSections.map((sec) => {
                      const hidden = simResult.hiddenSections.has(sec.id);
                      return (
                        <span
                          key={sec.id}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold border ${
                            hidden
                              ? "bg-slate-100 border-slate-200 text-slate-400 line-through"
                              : "bg-emerald-50 border-emerald-200 text-[#0B4F32]"
                          }`}
                        >
                          {hidden ? (
                            <EyeOff className="w-3 h-3" />
                          ) : (
                            <Eye className="w-3 h-3" />
                          )}
                          {sec.label.split(" (")[0]}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Computed Values */}
              {Object.keys(simResult.computedValues).length > 0 && (
                <div className="p-2.5 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-800 space-y-1">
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
      ) : (
        <div className="space-y-4">
          {/* 5 Lifecycle Event Tabs */}
          <div className="bg-white rounded-xl border border-slate-200 p-2 flex flex-wrap items-center gap-1.5">
            {(
              [
                "ON_LOAD",
                "ON_FIELD_CHANGE",
                "ON_STEP_NEXT",
                "BEFORE_SUBMIT",
                "AFTER_SUBMIT",
              ] as RuleTrigger[]
            ).map((trig) => {
              const count = rules.filter((r) => (r.trigger || "ON_FIELD_CHANGE") === trig).length;
              const active = activeTriggerTab === trig;
              return (
                <button
                  key={trig}
                  type="button"
                  onClick={() => setActiveTriggerTab(trig)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-[11.5px] font-bold transition cursor-pointer ${
                    active
                      ? "bg-[#0B4F32] text-white shadow-xs"
                      : "bg-slate-50 text-slate-700 hover:bg-emerald-50 hover:text-[#0B4F32]"
                  }`}
                >
                  <span>{RULE_TRIGGER_LABELS[trig].split(" (")[0]}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                      active ? "bg-white/20 text-white" : "bg-slate-200 text-slate-600"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Ready-Made API Examples Quick-Insert Bar */}
          <div className="bg-indigo-50/70 border border-indigo-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-2.5">
            <div className="text-[11px] font-bold text-indigo-900">
              أمثلة تكامل API جاهزة للإدراج الفوري (بدون كود):
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => insertPresetRule("DEED_ON_CHANGE")}
                className="px-2.5 py-1 rounded-md bg-white border border-indigo-200 hover:bg-indigo-100 text-indigo-800 text-[11px] font-bold cursor-pointer"
              >
                + التحقق من الصك (عند التغيير)
              </button>
              <button
                type="button"
                onClick={() => insertPresetRule("ELIGIBILITY_BEFORE_SUBMIT")}
                className="px-2.5 py-1 rounded-md bg-white border border-rose-200 hover:bg-rose-50 text-rose-800 text-[11px] font-bold cursor-pointer"
              >
                + بوابة الأهلية (قبل الحفظ - يمنع الخطأ)
              </button>
              <button
                type="button"
                onClick={() => insertPresetRule("SADAD_AFTER_SUBMIT")}
                className="px-2.5 py-1 rounded-md bg-white border border-emerald-200 hover:bg-emerald-50 text-[#0B4F32] text-[11px] font-bold cursor-pointer"
              >
                + فاتورة سداد (بعد الإرسال)
              </button>
              <button
                type="button"
                onClick={() => insertPresetRule("LIVESTOCK_ON_LOAD")}
                className="px-2.5 py-1 rounded-md bg-white border border-amber-200 hover:bg-amber-50 text-amber-900 text-[11px] font-bold cursor-pointer"
              >
                + تعبئة جدول متعدد من API (عند الفتح)
              </button>
            </div>
          </div>

          {(() => {
            const indexedRules = rules
              .map((rule, ruleIdx) => ({ rule, ruleIdx }))
              .filter(({ rule }) => (rule.trigger || "ON_FIELD_CHANGE") === activeTriggerTab);

            if (indexedRules.length === 0) {
              return (
                <div className="bg-white rounded-xl border border-dashed border-slate-300 p-10 text-center space-y-3">
                  <Sparkles className="w-9 h-9 text-[#1B8354] mx-auto" />
                  <div className="font-extrabold text-slate-800 text-sm">
                    لا توجد قواعد مضافة في تبويب «{RULE_TRIGGER_LABELS[activeTriggerTab]}» بعد
                  </div>
                  <p className="text-slate-500 max-w-lg mx-auto leading-relaxed">
                    يمكنك إضافة قاعدة جديدة لهذا الحدث أو استخدام أحد أمثلة الـ API الجاهزة أعلاه
                    بضغطة زر.
                  </p>
                  <button
                    type="button"
                    onClick={addRule}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#1B8354] hover:bg-[#146C43] text-white font-bold cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    إضافة قاعدة لهذا الحدث
                  </button>
                </div>
              );
            }

            return (
              <div className="space-y-4">
                {indexedRules.map(({ rule, ruleIdx }, displayIdx) => {
                  const hasApiAction = rule.actions.some((a) => a.type === "CALL_API");
                  return (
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
                        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[220px]">
                          <span className="w-6 h-6 rounded-full bg-[#0B4F32] text-white font-bold flex items-center justify-center text-[11px] shrink-0">
                            {displayIdx + 1}
                          </span>
                          <input
                            value={rule.name}
                            onChange={(e) => updateRule(ruleIdx, { name: e.target.value })}
                            placeholder="اسم القاعدة (مثال: التحقق من الصك عبر WSO2)"
                            className="flex-1 min-w-[200px] max-w-md px-3 py-1.5 rounded-md border border-slate-300 bg-white font-bold text-slate-900"
                          />
                          {activeTriggerTab === "ON_STEP_NEXT" && (
                            <select
                              value={rule.triggerStepId || ""}
                              onChange={(e) =>
                                updateRule(ruleIdx, { triggerStepId: e.target.value || undefined })
                              }
                              className="px-2.5 py-1.5 rounded-md border border-indigo-300 bg-indigo-50 text-indigo-900 font-bold text-[11px]"
                            >
                              <option value="">كل خطوات الـ Wizard</option>
                              {allSteps.map((st) => (
                                <option key={st.id} value={st.id}>
                                  عند مغادرة: {st.label}
                                </option>
                              ))}
                            </select>
                          )}
                          {activeTriggerTab === "ON_FIELD_CHANGE" && hasApiAction && (
                            <select
                              value={rule.triggerFieldKey || ""}
                              onChange={(e) =>
                                updateRule(ruleIdx, {
                                  triggerFieldKey: e.target.value || undefined,
                                })
                              }
                              className="px-2.5 py-1.5 rounded-md border border-indigo-300 bg-indigo-50 text-indigo-900 font-bold text-[11px]"
                            >
                              <option value="">— اختر الحقل المُشغِّل للـ API —</option>
                              {allFields.map(({ field }) => (
                                <option key={field.id} value={field.key}>
                                  عند تغيير: {field.label}
                                </option>
                              ))}
                            </select>
                          )}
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
                                  <option value="BUSINESS">قطاع أعمال</option>
                                  <option value="GOVERNMENT">جهات حكومية</option>
                                  <option value="VISITOR">زوار المملكة</option>
                                  <option value="VOLUNTARY">الجمعيات التطوعية</option>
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
                      const isApiCall = act.type === "CALL_API";
                      const isFieldOnly = FIELD_ONLY_ACTIONS.includes(act.type);
                      const needsActionValue = VALUE_NEEDED_ACTIONS.includes(act.type);
                      const isMessageAction =
                        act.type === "SHOW_ERROR" || act.type === "SHOW_WARNING";

                      return (
                        <div
                          key={act.id}
                          className="bg-[#F0F7F4]/60 p-2.5 rounded-lg border border-emerald-200/70 space-y-2"
                        >
                          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                            <div className={isApiCall ? "sm:col-span-5" : "sm:col-span-3"}>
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

                            {!isMessageAction && !isApiCall && (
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

                            {!isMessageAction && !isApiCall && (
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

                            {isApiCall && (
                              <div className="sm:col-span-6 text-[11px] text-indigo-700 font-semibold">
                                يُنفّذ هذا الـ API تلقائياً عند حدث «{RULE_TRIGGER_LABELS[activeTriggerTab].split(" (")[0]}»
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

                          {isApiCall && (
                            <ApiCallConfigEditor
                              config={act.apiConfig || defaultApiConfig()}
                              connectors={connectors}
                              allFields={allFields}
                              repeatableSections={repeatableSections}
                              onChange={(nextCfg) =>
                                updateAction(ruleIdx, actIdx, { apiConfig: nextCfg })
                              }
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
                  );
                })}
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
}
