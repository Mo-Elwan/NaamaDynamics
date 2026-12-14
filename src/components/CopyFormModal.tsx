"use client";

import React, { useEffect, useState } from "react";
import { Copy, X, Layers, CheckSquare } from "lucide-react";
import type { FormStep, ParsedService } from "@/lib/types";

const uid = (prefix: string) => `${prefix}-${Math.random().toString(36).slice(2, 8)}`;

function cloneStepsWithNewIds(steps: FormStep[]): FormStep[] {
  return steps.map((st) => ({
    ...st,
    id: uid("step"),
    sections: st.sections.map((sec) => ({
      ...sec,
      id: uid("sec"),
      fields: sec.fields.map((f) => ({
        ...f,
        id: uid("fld"),
      })),
    })),
  }));
}

export function CopyFormModal({
  open,
  currentServiceId,
  onClose,
  onApply,
}: {
  open: boolean;
  currentServiceId?: string;
  onClose: () => void;
  onApply: (copiedSteps: FormStep[], mode: "REPLACE" | "APPEND") => void;
}) {
  const [services, setServices] = useState<ParsedService[]>([]);
  const [selectedServiceId, setSelectedServiceId] = useState<string>("");
  const [copyScope, setCopyScope] = useState<"FULL" | "PARTIAL">("FULL");
  const [mergeMode, setMergeMode] = useState<"APPEND" | "REPLACE">("APPEND");
  // Map of sectionId -> boolean for partial copy
  const [selectedSections, setSelectedSections] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!open) return;
    fetch("/api/services")
      .then((r) => r.json())
      .then((list: ParsedService[]) => {
        const filtered = list.filter((s) => s.id !== currentServiceId && s.formSchema.length > 0);
        setServices(filtered);
        if (filtered.length > 0) {
          setSelectedServiceId(filtered[0].id);
          const initSel: Record<string, boolean> = {};
          filtered[0].formSchema.forEach((st) =>
            st.sections.forEach((sec) => {
              initSel[sec.id] = true;
            })
          );
          setSelectedSections(initSel);
        }
      })
      .catch(() => {});
  }, [open, currentServiceId]);

  if (!open) return null;

  const sourceService = services.find((s) => s.id === selectedServiceId);

  const handleSelectSource = (id: string) => {
    setSelectedServiceId(id);
    const found = services.find((s) => s.id === id);
    if (found) {
      const initSel: Record<string, boolean> = {};
      found.formSchema.forEach((st) =>
        st.sections.forEach((sec) => {
          initSel[sec.id] = true;
        })
      );
      setSelectedSections(initSel);
    }
  };

  const toggleStep = (step: FormStep, checked: boolean) => {
    setSelectedSections((prev) => {
      const next = { ...prev };
      step.sections.forEach((sec) => {
        next[sec.id] = checked;
      });
      return next;
    });
  };

  const handleConfirm = () => {
    if (!sourceService) return;
    let stepsToCopy: FormStep[] = [];

    if (copyScope === "FULL") {
      stepsToCopy = cloneStepsWithNewIds(sourceService.formSchema);
    } else {
      const partialSteps: FormStep[] = [];
      for (const st of sourceService.formSchema) {
        const pickedSections = st.sections.filter((sec) => selectedSections[sec.id]);
        if (pickedSections.length > 0) {
          partialSteps.push({
            ...st,
            sections: pickedSections,
          });
        }
      }
      if (partialSteps.length === 0) {
        alert("يرجى اختيار قسم واحد على الأقل للنسخ.");
        return;
      }
      stepsToCopy = cloneStepsWithNewIds(partialSteps);
    }

    onApply(stepsToCopy, mergeMode);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl overflow-hidden border border-slate-200 max-h-[88vh] flex flex-col">
        {/* Header */}
        <div className="bg-[#182A36] text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Copy className="w-5 h-5 text-[#4ADE80]" />
            <div>
              <h3 className="font-bold text-base">نسخ نموذج من خدمة أخرى</h3>
              <p className="text-[11px] text-slate-300">
                اختر نسخ النموذج بالكامل أو تحديد خطوات وأقسام معينة فقط
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 overflow-y-auto text-xs flex-1">
          {services.length === 0 ? (
            <p className="text-center text-slate-500 py-8">
              لا توجد خدمات أخرى تحتوي على نماذج للنسخ منها حالياً.
            </p>
          ) : (
            <>
              <div>
                <label className="block font-bold text-slate-700 mb-1.5">
                  اختر الخدمة المصدر للنسخ منها:
                </label>
                <select
                  value={selectedServiceId}
                  onChange={(e) => handleSelectSource(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white font-semibold"
                >
                  {services.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.formSchema.length} خطوات)
                    </option>
                  ))}
                </select>
              </div>

              {/* Scope & Merge Mode */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
                  <div className="font-bold text-slate-800">نطاق النسخ:</div>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="copyScope"
                      checked={copyScope === "FULL"}
                      onChange={() => setCopyScope("FULL")}
                      className="accent-[#1B8354]"
                    />
                    <span>نسخ النموذج بالكامل (جميع الخطوات والحقول)</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="copyScope"
                      checked={copyScope === "PARTIAL"}
                      onChange={() => setCopyScope("PARTIAL")}
                      className="accent-[#1B8354]"
                    />
                    <span>نسخ أجزاء محددة (خطوات / أقسام معينة)</span>
                  </label>
                </div>

                <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
                  <div className="font-bold text-slate-800">طريقة الدمج في النموذج الحالي:</div>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="mergeMode"
                      checked={mergeMode === "APPEND"}
                      onChange={() => setMergeMode("APPEND")}
                      className="accent-[#1B8354]"
                    />
                    <span>إضافة إلى الخطوات الحالية (Append)</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="mergeMode"
                      checked={mergeMode === "REPLACE"}
                      onChange={() => setMergeMode("REPLACE")}
                      className="accent-[#1B8354]"
                    />
                    <span>استبدال النموذج الحالي بالكامل (Replace)</span>
                  </label>
                </div>
              </div>

              {/* Partial Selector Tree */}
              {copyScope === "PARTIAL" && sourceService && (
                <div className="space-y-3">
                  <div className="font-bold text-slate-800 flex items-center gap-1.5">
                    <CheckSquare className="w-4 h-4 text-[#1B8354]" />
                    حدد الخطوات والأقسام المطلوب نسخها:
                  </div>
                  {sourceService.formSchema.map((st, stIdx) => {
                    const allChecked = st.sections.every((sec) => selectedSections[sec.id]);
                    return (
                      <div
                        key={st.id}
                        className="border border-slate-200 rounded-lg overflow-hidden"
                      >
                        <label className="flex items-center gap-2.5 px-4 py-2.5 bg-[#F0F7F4] border-b border-emerald-100 cursor-pointer font-bold text-slate-900">
                          <input
                            type="checkbox"
                            checked={allChecked}
                            onChange={(e) => toggleStep(st, e.target.checked)}
                            className="accent-[#1B8354] w-4 h-4"
                          />
                          <Layers className="w-3.5 h-3.5 text-[#1B8354]" />
                          <span>
                            خطوة {stIdx + 1}: {st.title}
                          </span>
                        </label>
                        <div className="p-3 space-y-2 bg-white">
                          {st.sections.map((sec) => (
                            <label
                              key={sec.id}
                              className="flex items-center justify-between gap-2 px-3 py-2 rounded border border-slate-100 hover:bg-slate-50 cursor-pointer"
                            >
                              <div className="flex items-center gap-2">
                                <input
                                  type="checkbox"
                                  checked={Boolean(selectedSections[sec.id])}
                                  onChange={(e) =>
                                    setSelectedSections((prev) => ({
                                      ...prev,
                                      [sec.id]: e.target.checked,
                                    }))
                                  }
                                  className="accent-[#1B8354]"
                                />
                                <span className="font-semibold text-slate-800">{sec.title}</span>
                              </div>
                              <span className="text-[11px] text-slate-500">
                                ({sec.fields.length} حقول)
                              </span>
                            </label>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold cursor-pointer"
          >
            إلغاء
          </button>
          <button
            type="button"
            disabled={!sourceService}
            onClick={handleConfirm}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#1B8354] hover:bg-[#146C43] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            <Copy className="w-3.5 h-3.5" />
            تأكيد النسخ الآن
          </button>
        </div>
      </div>
    </div>
  );
}
