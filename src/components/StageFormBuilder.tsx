"use client";

import React, { useEffect, useState } from "react";
import {
  ClipboardList,
  Plus,
  Trash2,
  Save,
  CheckCircle2,
  ArrowUp,
  ArrowDown,
  Eye,
  UserCheck,
  Sparkles,
} from "lucide-react";
import type { StageFieldType, StageFormField } from "@/lib/types";

interface GroupOption {
  id: string;
  code: string;
  nameAr: string;
}

interface StageFormBuilderProps {
  stageId: string;
  stageName: string;
  initialSchemaJson?: string | null;
  groups: GroupOption[];
  onSaved: () => Promise<void> | void;
}

const STAGE_FIELD_TYPES: Array<{ value: StageFieldType; label: string }> = [
  { value: "text", label: "نص قصير" },
  { value: "textarea", label: "نص طويل / ملاحظات" },
  { value: "number", label: "رقم" },
  { value: "select", label: "قائمة اختيار" },
  { value: "date", label: "تاريخ" },
  { value: "time", label: "وقت" },
  { value: "datetime", label: "تاريخ ووقت (موعد)" },
  { value: "group_user", label: "اختيار موظف من مجموعة" },
  { value: "map", label: "موقع على الخريطة (إحداثيات)" },
  { value: "file", label: "مرفق / صور ميدانية" },
  { value: "checkbox", label: "مربع اختيار (نعم/لا)" },
];

function parseSchema(raw?: string | null): StageFormField[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function StageFormBuilder({
  stageId,
  stageName,
  initialSchemaJson,
  groups,
  onSaved,
}: StageFormBuilderProps) {
  const [fields, setFields] = useState<StageFormField[]>(() =>
    parseSchema(initialSchemaJson)
  );
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    setFields(parseSchema(initialSchemaJson));
    setDirty(false);
    setSavedMsg(null);
  }, [stageId, initialSchemaJson]);

  const updateField = (idx: number, patch: Partial<StageFormField>) => {
    setFields((prev) =>
      prev.map((f, i) => (i === idx ? { ...f, ...patch } : f))
    );
    setDirty(true);
    setSavedMsg(null);
  };

  const addField = () => {
    const idx = fields.length + 1;
    setFields((prev) => [
      ...prev,
      {
        id: `sf_${Date.now()}_${idx}`,
        key: `stage_field_${idx}`,
        label: `حقل داخلي ${idx}`,
        type: "text",
        required: true,
        visibleToBeneficiary: false,
      },
    ]);
    setDirty(true);
    setSavedMsg(null);
  };

  const removeField = (idx: number) => {
    setFields((prev) => prev.filter((_, i) => i !== idx));
    setDirty(true);
    setSavedMsg(null);
  };

  const moveField = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= fields.length) return;
    setFields((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return copy;
    });
    setDirty(true);
  };

  const applyTemplate = (templateKey: "schedule_visit" | "field_report" | "final_close") => {
    const defaultGroupId = groups[0]?.id || "";
    const ts = Date.now();
    let tpl: StageFormField[] = [];
    if (templateKey === "schedule_visit") {
      tpl = [
        {
          id: `sf_${ts}_1`,
          key: "visit_datetime",
          label: "تاريخ ووقت الزيارة الميدانية",
          type: "datetime",
          required: true,
          visibleToBeneficiary: true,
        },
        {
          id: `sf_${ts}_2`,
          key: "assigned_inspector",
          label: "الموظف / المفتش القائم بالزيارة",
          type: "group_user",
          required: true,
          groupId: defaultGroupId,
          assignNextStage: true,
          visibleToBeneficiary: false,
        },
        {
          id: `sf_${ts}_3`,
          key: "visit_instructions",
          label: "تعليمات وتوجيهات للمفتش الميداني",
          type: "textarea",
          required: false,
          visibleToBeneficiary: false,
          placeholder: "أدخل أي ملاحظات أو نقاط فحص مهمة قبل الخروج للموقع...",
        },
      ];
    } else if (templateKey === "field_report") {
      tpl = [
        {
          id: `sf_${ts}_1`,
          key: "inspection_result",
          label: "نتيجة المعاينة الميدانية",
          type: "select",
          required: true,
          options: [
            "ثبوت المخالفة - يتطلب إجراء نظامي",
            "بلاغ غير صحيح / لا توجد مخالفة",
            "يتطلب زيارة إضافية أو فحص مخبري",
          ],
          visibleToBeneficiary: false,
        },
        {
          id: `sf_${ts}_2`,
          key: "field_observations",
          label: "وصف المعاينة والمشاهدات في الموقع",
          type: "textarea",
          required: true,
          visibleToBeneficiary: false,
          placeholder: "وثّق تفاصيل ما تم رصده ميدانياً بدقة...",
        },
        {
          id: `sf_${ts}_3`,
          key: "verified_location",
          label: "إحداثيات موقع المعاينة الفعلية",
          type: "map",
          required: false,
          visibleToBeneficiary: false,
        },
        {
          id: `sf_${ts}_4`,
          key: "inspection_photos",
          label: "إرفاق صور الموقع / محضر المعاينة",
          type: "file",
          required: false,
          visibleToBeneficiary: false,
        },
      ];
    } else {
      tpl = [
        {
          id: `sf_${ts}_1`,
          key: "final_decision",
          label: "الإجراء النظامي المتخذ",
          type: "select",
          required: true,
          options: [
            "تمت المعالجة وإزالة المخالفة",
            "تم إصدار مخالفة وإحالتها للجهة المختصة",
            "تم حفظ البلاغ لعدم ثبوت المخالفة",
          ],
          visibleToBeneficiary: true,
        },
        {
          id: `sf_${ts}_2`,
          key: "beneficiary_summary",
          label: "ملخص الإجراء المرسل للمستفيد",
          type: "textarea",
          required: true,
          visibleToBeneficiary: true,
          placeholder: "اكتب ملخص الإجراء المتخذ ليظهر للمستفيد في شاشة متابعة البلاغ...",
        },
      ];
    }

    setFields((prev) => [...prev, ...tpl]);
    setDirty(true);
    setSavedMsg(null);
  };

  const handleSave = async () => {
    setSaving(true);
    setSavedMsg(null);
    try {
      const res = await fetch("/api/workflows/stages", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: stageId,
          stageFormSchema: fields,
        }),
      });
      if (res.ok) {
        setDirty(false);
        setSavedMsg("تم حفظ نموذج المرحلة بنجاح");
        await onSaved();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      <div className="px-5 py-3.5 bg-[#F8FAF9] border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-extrabold text-slate-900 text-sm flex items-center gap-1.5">
            <ClipboardList className="w-4 h-4 text-[#1B8354]" />
            3. نموذج بيانات المرحلة (اختياري للموظف)
          </h3>
          <p className="text-[11px] text-slate-500 mt-0.5">
            حقول إضافية يعبّئها الموظف داخل مرحلة «{stageName}» مثل: تحديد موعد زيارة، اختيار مفتش، أو تعبئة تقرير معاينة.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={addField}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#182A36] hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            إضافة حقل
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || !dirty}
            className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-[#1B8354] hover:bg-[#146C43] text-white text-xs font-bold cursor-pointer disabled:opacity-40"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? "جاري الحفظ..." : "حفظ النموذج"}
          </button>
        </div>
      </div>

      {/* Quick Templates Bar */}
      <div className="px-4 py-2.5 bg-emerald-50/50 border-b border-emerald-100 flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#146C43]">
          <Sparkles className="w-3.5 h-3.5" />
          قوالب جاهزة سريعة:
        </span>
        <button
          type="button"
          onClick={() => applyTemplate("schedule_visit")}
          className="px-2.5 py-1 rounded-md bg-white border border-emerald-200 hover:bg-emerald-50 text-[11px] font-bold text-[#146C43] cursor-pointer"
        >
          + جدولة زيارة وتعيين مفتش
        </button>
        <button
          type="button"
          onClick={() => applyTemplate("field_report")}
          className="px-2.5 py-1 rounded-md bg-white border border-emerald-200 hover:bg-emerald-50 text-[11px] font-bold text-[#146C43] cursor-pointer"
        >
          + نموذج معاينة ميدانية
        </button>
        <button
          type="button"
          onClick={() => applyTemplate("final_close")}
          className="px-2.5 py-1 rounded-md bg-white border border-emerald-200 hover:bg-emerald-50 text-[11px] font-bold text-[#146C43] cursor-pointer"
        >
          + قرار وإغلاق بلاغ
        </button>
      </div>

      {savedMsg && (
        <div className="mx-4 mt-3 px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4 text-[#1B8354]" />
          {savedMsg}
        </div>
      )}

      <div className="p-4 space-y-3">
        {fields.length === 0 ? (
          <div className="p-5 rounded-lg border border-dashed border-slate-300 text-center text-slate-400 text-xs">
            لا توجد حقول إضافية لهذه المرحلة حالياً (ستظهر للموظف أزرار الإجراءات وحقل التعليق فقط). يمكنك إضافة حقل أو استخدام قالب جاهز بالأعلى.
          </div>
        ) : (
          fields.map((fld, idx) => (
            <div
              key={fld.id}
              className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/60 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                <div className="sm:col-span-4">
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    اسم الحقل *
                  </label>
                  <input
                    value={fld.label}
                    onChange={(e) => updateField(idx, { label: e.target.value })}
                    placeholder="مثال: تاريخ الزيارة الميدانية"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    المفتاح البرمجي (Key)
                  </label>
                  <input
                    value={fld.key}
                    onChange={(e) =>
                      updateField(idx, {
                        key: e.target.value.replace(/[^a-zA-Z0-9_]/g, "_"),
                      })
                    }
                    dir="ltr"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    نوع الحقل
                  </label>
                  <select
                    value={fld.type}
                    onChange={(e) =>
                      updateField(idx, {
                        type: e.target.value as StageFieldType,
                        options:
                          e.target.value === "select" && !fld.options?.length
                            ? ["خيار 1", "خيار 2"]
                            : fld.options,
                      })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                  >
                    {STAGE_FIELD_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2 flex items-center justify-end gap-1">
                  <button
                    type="button"
                    onClick={() => moveField(idx, -1)}
                    disabled={idx === 0}
                    className="p-1.5 rounded border border-slate-200 bg-white text-slate-500 hover:text-slate-800 disabled:opacity-30 cursor-pointer"
                    title="تحريك لأعلى"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveField(idx, 1)}
                    disabled={idx === fields.length - 1}
                    className="p-1.5 rounded border border-slate-200 bg-white text-slate-500 hover:text-slate-800 disabled:opacity-30 cursor-pointer"
                    title="تحريك لأسفل"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeField(idx)}
                    className="p-1.5 rounded border border-rose-200 bg-white text-rose-500 hover:bg-rose-50 cursor-pointer"
                    title="حذف الحقل"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Extra options for select */}
              {fld.type === "select" && (
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    خيارات القائمة (افصل بينها بفاصلة أو سطر جديد)
                  </label>
                  <input
                    value={(fld.options || []).join("، ")}
                    onChange={(e) =>
                      updateField(idx, {
                        options: e.target.value
                          .split(/[،,\n]/)
                          .map((s) => s.trim())
                          .filter(Boolean),
                      })
                    }
                    placeholder="مثال: مقبول، يحتاج فحص إضافي، غير مطابق"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                  />
                </div>
              )}

              {/* Extra options for group_user (with OPTIONAL dynamic assignment) */}
              {fld.type === "group_user" && (
                <div className="p-3 rounded-lg bg-indigo-50/60 border border-indigo-200 grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                  <div className="sm:col-span-5">
                    <label className="block text-[11px] font-bold text-indigo-900 mb-1">
                      مجموعة الموظفين المصدر
                    </label>
                    <select
                      value={fld.groupId || ""}
                      onChange={(e) =>
                        updateField(idx, { groupId: e.target.value })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-indigo-200 bg-white text-xs"
                    >
                      <option value="">كل الموظفين (جميع المجموعات)</option>
                      {groups.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.nameAr}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-7">
                    <label className="inline-flex items-start gap-2 cursor-pointer text-xs text-indigo-950 font-bold">
                      <input
                        type="checkbox"
                        checked={Boolean(fld.assignNextStage)}
                        onChange={(e) =>
                          updateField(idx, {
                            assignNextStage: e.target.checked,
                          })
                        }
                        className="accent-indigo-600 w-4 h-4 mt-0.5"
                      />
                      <span>
                        <span className="inline-flex items-center gap-1">
                          <UserCheck className="w-3.5 h-3.5 text-indigo-600" />
                          إسناد المرحلة التالية تلقائياً للموظف المختار (اختياري)
                        </span>
                        <span className="block text-[10px] font-normal text-indigo-700 mt-0.5">
                          عند التفعيل: تُسند المهمة التالية مباشرة للموظف المختار. عند إلغاء التفعيل: تبقى متاحة يدوياً لجميع أعضاء المجموعة.
                        </span>
                      </span>
                    </label>
                  </div>
                </div>
              )}

              {/* Bottom toggles */}
              <div className="flex flex-wrap items-center gap-5 pt-1 border-t border-slate-200/70">
                <label className="inline-flex items-center gap-1.5 cursor-pointer text-xs font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={fld.required}
                    onChange={(e) =>
                      updateField(idx, { required: e.target.checked })
                    }
                    className="accent-[#1B8354] w-3.5 h-3.5"
                  />
                  <span>حقل إلزامي في هذه المرحلة</span>
                </label>

                <label className="inline-flex items-center gap-1.5 cursor-pointer text-xs font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={Boolean(fld.visibleToBeneficiary)}
                    onChange={(e) =>
                      updateField(idx, {
                        visibleToBeneficiary: e.target.checked,
                      })
                    }
                    className="accent-[#1B8354] w-3.5 h-3.5"
                  />
                  <Eye className="w-3.5 h-3.5 text-slate-400" />
                  <span>إظهار القيمة للمستفيد الخارجي (مثل موعد الزيارة أو قرار الإغلاق)</span>
                </label>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
