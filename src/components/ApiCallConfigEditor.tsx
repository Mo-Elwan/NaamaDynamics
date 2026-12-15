"use client";

import React, { useMemo, useState } from "react";
import {
  Plug,
  Plus,
  Trash2,
  ShieldAlert,
  ArrowLeftRight,
  Code2,
  SlidersHorizontal,
} from "lucide-react";
import type { ApiCallConfig, ApiResponseFieldMapping, FormField } from "@/lib/types";

export interface SimpleConnectorOption {
  id: string;
  name: string;
  endpointPath: string;
  httpMethod: string;
  requestTemplate: string;
}

type InputSourceType = "FORM" | "APPLICANT" | "REQUEST" | "STATIC";

interface RequestMappingRow {
  apiParam: string;
  sourceType: InputSourceType;
  sourceValue: string;
}

const APPLICANT_FIELDS = [
  { key: "nationalId", label: "رقم الهوية الوطنية (نفاذ)" },
  { key: "fullName", label: "الاسم الكامل للمستفيد" },
  { key: "crNumber", label: "رقم السجل التجاري" },
  { key: "orgName", label: "اسم المنشأة / الجهة" },
  { key: "phone", label: "رقم الجوال" },
  { key: "email", label: "البريد الإلكتروني" },
  { key: "accountType", label: "فئة الحساب (فرد/أعمال/حكومي)" },
];

const REQUEST_FIELDS = [
  { key: "requestNumber", label: "رقم الطلب المُولّد" },
  { key: "serviceCode", label: "رمز الخدمة" },
  { key: "serviceName", label: "اسم الخدمة" },
];

function parseTemplateToRows(templateStr?: string): RequestMappingRow[] {
  if (!templateStr || !templateStr.trim()) return [];
  try {
    const parsed = JSON.parse(templateStr) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return [];
    return Object.entries(parsed).map(([apiParam, rawVal]) => {
      const str = String(rawVal ?? "").trim();
      const formMatch = str.match(/^\{\{\s*form\.([a-zA-Z0-9_-]+)\s*\}\}$/);
      if (formMatch) {
        return { apiParam, sourceType: "FORM", sourceValue: formMatch[1] };
      }
      const appMatch = str.match(/^\{\{\s*applicant\.([a-zA-Z0-9_-]+)\s*\}\}$/);
      if (appMatch) {
        return { apiParam, sourceType: "APPLICANT", sourceValue: appMatch[1] };
      }
      const reqMatch = str.match(/^\{\{\s*request\.([a-zA-Z0-9_-]+)\s*\}\}$/);
      if (reqMatch) {
        return { apiParam, sourceType: "REQUEST", sourceValue: reqMatch[1] };
      }
      return { apiParam, sourceType: "STATIC", sourceValue: str };
    });
  } catch {
    return [];
  }
}

function serializeRowsToTemplate(rows: RequestMappingRow[]): string {
  const obj: Record<string, string> = {};
  for (const r of rows) {
    const key = r.apiParam.trim();
    if (!key) continue;
    if (r.sourceType === "FORM") {
      obj[key] = `{{form.${r.sourceValue}}}`;
    } else if (r.sourceType === "APPLICANT") {
      obj[key] = `{{applicant.${r.sourceValue}}}`;
    } else if (r.sourceType === "REQUEST") {
      obj[key] = `{{request.${r.sourceValue}}}`;
    } else {
      obj[key] = r.sourceValue;
    }
  }
  return JSON.stringify(obj, null, 2);
}

export function ApiCallConfigEditor({
  config,
  connectors,
  allFields,
  repeatableSections,
  onChange,
}: {
  config: ApiCallConfig;
  connectors: SimpleConnectorOption[];
  allFields: Array<{ field: FormField; sectionTitle: string }>;
  repeatableSections: Array<{ id: string; label: string }>;
  onChange: (next: ApiCallConfig) => void;
}) {
  const [reqMode, setReqMode] = useState<"VISUAL" | "JSON">("VISUAL");
  const update = (patch: Partial<ApiCallConfig>) => onChange({ ...config, ...patch });

  const requestRows = useMemo(
    () => parseTemplateToRows(config.requestBodyTemplate),
    [config.requestBodyTemplate]
  );

  const commitRows = (nextRows: RequestMappingRow[]) => {
    update({ requestBodyTemplate: serializeRowsToTemplate(nextRows) });
  };

  const addRequestRow = () => {
    const firstFieldKey = allFields[0]?.field.key || "";
    commitRows([
      ...requestRows,
      {
        apiParam: firstFieldKey || "param_1",
        sourceType: firstFieldKey ? "FORM" : "APPLICANT",
        sourceValue: firstFieldKey || "nationalId",
      },
    ]);
  };

  const updateRequestRow = (idx: number, patch: Partial<RequestMappingRow>) => {
    const next = requestRows.map((r, i) => (i === idx ? { ...r, ...patch } : r));
    commitRows(next);
  };

  const removeRequestRow = (idx: number) => {
    commitRows(requestRows.filter((_, i) => i !== idx));
  };

  const addMapping = () => {
    const next: ApiResponseFieldMapping = {
      sourcePath: "data.",
      targetKind: "FIELD",
      targetKey: allFields[0]?.field.key || "",
      label: "",
    };
    update({ responseMappings: [...(config.responseMappings || []), next] });
  };

  const updateMapping = (idx: number, patch: Partial<ApiResponseFieldMapping>) => {
    const next = (config.responseMappings || []).map((m, i) =>
      i === idx ? { ...m, ...patch } : m
    );
    update({ responseMappings: next });
  };

  const removeMapping = (idx: number) => {
    update({
      responseMappings: (config.responseMappings || []).filter((_, i) => i !== idx),
    });
  };

  return (
    <div className="mt-2 p-3.5 rounded-lg bg-indigo-50/70 border border-indigo-200 space-y-3.5 text-xs">
      <div className="flex items-center justify-between gap-2 border-b border-indigo-200/70 pb-2">
        <div className="font-extrabold text-indigo-900 flex items-center gap-1.5">
          <Plug className="w-3.5 h-3.5 text-indigo-600" />
          <span>إعدادات استدعاء الـ API الخارجي (WSO2 / REST)</span>
        </div>
        <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-700 text-[10px] font-bold">
          بدون كود (No-Code API)
        </span>
      </div>

      {/* Connector + Endpoint + Method */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
        <div className="sm:col-span-5">
          <label className="block text-[10px] font-bold text-indigo-900 mb-1">
            موصل WSO2 المعرّف (اختياري)
          </label>
          <select
            value={config.connectorId || ""}
            onChange={(e) => {
              const cid = e.target.value;
              const conn = connectors.find((c) => c.id === cid);
              update({
                connectorId: cid || undefined,
                ...(conn
                  ? {
                      endpointPath: conn.endpointPath,
                      httpMethod: (conn.httpMethod as "POST" | "GET") || "POST",
                      requestBodyTemplate: conn.requestTemplate || config.requestBodyTemplate,
                    }
                  : {}),
              });
            }}
            className="w-full px-2.5 py-1.5 rounded border border-indigo-300 bg-white font-semibold"
          >
            <option value="">— مسار Endpoint مخصص —</option>
            {connectors.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-5">
          <label className="block text-[10px] font-bold text-indigo-900 mb-1">
            مسار الـ API (Endpoint Path)
          </label>
          <input
            dir="ltr"
            value={config.endpointPath || ""}
            onChange={(e) => update({ endpointPath: e.target.value })}
            placeholder="/api/mock-wso2/deed-verify"
            className="w-full px-2.5 py-1.5 rounded border border-indigo-300 bg-white font-mono text-[11px]"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="block text-[10px] font-bold text-indigo-900 mb-1">HTTP Method</label>
          <select
            value={config.httpMethod || "POST"}
            onChange={(e) => update({ httpMethod: e.target.value as "POST" | "GET" })}
            className="w-full px-2.5 py-1.5 rounded border border-indigo-300 bg-white font-mono font-bold"
          >
            <option value="POST">POST</option>
            <option value="GET">GET</option>
          </select>
        </div>
      </div>

      {/* Request Inputs Mapping (Visual Table OR Advanced JSON) */}
      <div className="p-3 rounded-lg bg-white border border-indigo-200/80 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-bold text-slate-800 flex items-center gap-1.5 text-[11px]">
            <ArrowLeftRight className="w-3.5 h-3.5 text-indigo-600" />
            <span>مدخلات الـ API (ربط حقول الشاشة وبيانات نفاذ بالـ API)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="inline-flex rounded-md bg-slate-100 p-0.5 text-[10px] font-bold">
              <button
                type="button"
                onClick={() => setReqMode("VISUAL")}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded cursor-pointer transition ${
                  reqMode === "VISUAL"
                    ? "bg-white text-[#0B4F32] shadow-2xs"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <SlidersHorizontal className="w-3 h-3" />
                ربط مرئي
              </button>
              <button
                type="button"
                onClick={() => setReqMode("JSON")}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded cursor-pointer transition ${
                  reqMode === "JSON"
                    ? "bg-white text-[#0B4F32] shadow-2xs"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <Code2 className="w-3 h-3" />
                JSON متقدم
              </button>
            </div>
            {reqMode === "VISUAL" && (
              <button
                type="button"
                onClick={addRequestRow}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-indigo-50 border border-indigo-200 text-indigo-700 hover:bg-indigo-100 font-bold text-[11px] cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                إضافة مدخل
              </button>
            )}
          </div>
        </div>

        {reqMode === "VISUAL" ? (
          requestRows.length === 0 ? (
            <div className="text-[11px] text-slate-400">
              لا توجد مدخلات مربوطة بعد. اضغط «إضافة مدخل» لربط أي حقل من الشاشة أو رقم الهوية من
              نفاذ بالـ API بدون كتابة JSON.
            </div>
          ) : (
            <div className="space-y-2">
              <div className="hidden sm:grid sm:grid-cols-12 gap-2 px-2 text-[10px] font-bold text-slate-500">
                <div className="sm:col-span-3">اسم المعامل في الـ API</div>
                <div className="sm:col-span-3">مصدر القيمة</div>
                <div className="sm:col-span-5">الحقل / القيمة المرتبطة</div>
                <div className="sm:col-span-1 text-left">حذف</div>
              </div>
              {requestRows.map((row, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-slate-50 p-2 rounded border border-slate-200"
                >
                  <div className="sm:col-span-3">
                    <input
                      dir="ltr"
                      value={row.apiParam}
                      onChange={(e) => updateRequestRow(idx, { apiParam: e.target.value })}
                      placeholder="deedNumber"
                      className="w-full px-2 py-1 rounded border border-slate-300 bg-white font-mono text-[11px] font-bold"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <select
                      value={row.sourceType}
                      onChange={(e) => {
                        const nextSrc = e.target.value as InputSourceType;
                        const defaultVal =
                          nextSrc === "FORM"
                            ? allFields[0]?.field.key || ""
                            : nextSrc === "APPLICANT"
                              ? "nationalId"
                              : nextSrc === "REQUEST"
                                ? "requestNumber"
                                : "";
                        updateRequestRow(idx, { sourceType: nextSrc, sourceValue: defaultVal });
                      }}
                      className="w-full px-2 py-1 rounded border border-slate-300 bg-white font-semibold"
                    >
                      <option value="FORM">حقل من الشاشة</option>
                      <option value="APPLICANT">بيانات المستفيد (نفاذ)</option>
                      <option value="REQUEST">بيانات الطلب</option>
                      <option value="STATIC">قيمة ثابتة</option>
                    </select>
                  </div>
                  <div className="sm:col-span-5">
                    {row.sourceType === "FORM" ? (
                      <select
                        value={row.sourceValue}
                        onChange={(e) => updateRequestRow(idx, { sourceValue: e.target.value })}
                        className="w-full px-2 py-1 rounded border border-emerald-300 bg-white font-semibold text-[#0B4F32]"
                      >
                        <option value="">— اختر حقل من الشاشة —</option>
                        {allFields.map(({ field, sectionTitle }) => (
                          <option key={field.id} value={field.key}>
                            {field.label} ({sectionTitle})
                          </option>
                        ))}
                      </select>
                    ) : row.sourceType === "APPLICANT" ? (
                      <select
                        value={row.sourceValue}
                        onChange={(e) => updateRequestRow(idx, { sourceValue: e.target.value })}
                        className="w-full px-2 py-1 rounded border border-indigo-300 bg-white font-semibold text-indigo-900"
                      >
                        {APPLICANT_FIELDS.map((af) => (
                          <option key={af.key} value={af.key}>
                            {af.label}
                          </option>
                        ))}
                      </select>
                    ) : row.sourceType === "REQUEST" ? (
                      <select
                        value={row.sourceValue}
                        onChange={(e) => updateRequestRow(idx, { sourceValue: e.target.value })}
                        className="w-full px-2 py-1 rounded border border-slate-300 bg-white font-semibold"
                      >
                        {REQUEST_FIELDS.map((rf) => (
                          <option key={rf.key} value={rf.key}>
                            {rf.label}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        value={row.sourceValue}
                        onChange={(e) => updateRequestRow(idx, { sourceValue: e.target.value })}
                        placeholder="أدخل قيمة ثابتة..."
                        className="w-full px-2 py-1 rounded border border-slate-300 bg-white text-[11px]"
                      />
                    )}
                  </div>
                  <div className="sm:col-span-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => removeRequestRow(idx)}
                      className="p-1 text-rose-500 hover:bg-rose-50 rounded cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : (
          <textarea
            dir="ltr"
            rows={4}
            value={config.requestBodyTemplate || ""}
            onChange={(e) => update({ requestBodyTemplate: e.target.value })}
            placeholder={
              '{\n  "deedNumber": "{{form.deed_number}}",\n  "nationalId": "{{applicant.nationalId}}"\n}'
            }
            className="w-full p-2.5 rounded-lg bg-[#182A36] text-emerald-200 font-mono text-[11px] border border-slate-700"
          />
        )}
      </div>

      {/* Response Validation & Failure Policy */}
      <div className="p-3 rounded-lg bg-white border border-indigo-200/80 space-y-2.5">
        <div className="font-bold text-slate-800 flex items-center gap-1.5 text-[11px]">
          <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
          <span>التحقق من استجابة الـ API وسياسة التعامل مع الأخطاء</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <div className="sm:col-span-3">
            <label className="block text-[10px] text-slate-500 mb-0.5">
              مسار حقل النجاح (Success Path)
            </label>
            <input
              dir="ltr"
              value={config.successPath || ""}
              onChange={(e) => update({ successPath: e.target.value })}
              placeholder="data.valid"
              className="w-full px-2 py-1.5 rounded border border-slate-300 font-mono text-[11px]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[10px] text-slate-500 mb-0.5">قيمة النجاح</label>
            <input
              dir="ltr"
              value={config.successValue ?? "true"}
              onChange={(e) => update({ successValue: e.target.value })}
              placeholder="true"
              className="w-full px-2 py-1.5 rounded border border-slate-300 font-mono text-[11px]"
            />
          </div>
          <div className="sm:col-span-3">
            <label className="block text-[10px] text-slate-500 mb-0.5">
              مسار رسالة الخطأ من API
            </label>
            <input
              dir="ltr"
              value={config.errorMessagePath || ""}
              onChange={(e) => update({ errorMessagePath: e.target.value })}
              placeholder="data.errorMessage"
              className="w-full px-2 py-1.5 rounded border border-slate-300 font-mono text-[11px]"
            />
          </div>
          <div className="sm:col-span-4">
            <label className="block text-[10px] text-slate-500 mb-0.5">
              الإجراء عند فشل الـ API أو رجوع خطأ
            </label>
            <select
              value={config.onFailurePolicy || "BLOCK"}
              onChange={(e) =>
                update({ onFailurePolicy: e.target.value as "BLOCK" | "WARN_ONLY" })
              }
              className="w-full px-2 py-1.5 rounded border border-rose-300 bg-rose-50/50 font-bold text-rose-800"
            >
              <option value="BLOCK">منع الحفظ / المتابعة وعرض رسالة الخطأ</option>
              <option value="WARN_ONLY">تجاوز مع عرض تحذير وتسجيله في السجل</option>
            </select>
          </div>
        </div>
      </div>

      {/* Response Mappings (Field, Repeatable Section Array, or Request Output) */}
      <div className="p-3 rounded-lg bg-white border border-indigo-200/80 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="font-bold text-slate-800 flex items-center gap-1.5 text-[11px]">
            <ArrowLeftRight className="w-3.5 h-3.5 text-[#1B8354]" />
            <span>ربط مخرجات الـ API (تعبئة حقول / تعبئة جدول متعدد / حفظ بمخرجات الطلب)</span>
          </div>
          <button
            type="button"
            onClick={addMapping}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-indigo-50 border border-indigo-200 text-indigo-700 hover:bg-indigo-100 font-bold text-[11px] cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            إضافة ربط مخرج
          </button>
        </div>

        {(config.responseMappings || []).length === 0 ? (
          <div className="text-[11px] text-slate-400">
            لا يوجد ربط مخرجات (سيُستخدم الـ API للتحقق فقط). اضغط «إضافة ربط مخرج» لتعبئة حقول أو
            جداول تلقائياً من الاستجابة.
          </div>
        ) : (
          <div className="space-y-2">
            {(config.responseMappings || []).map((m, idx) => (
              <div
                key={idx}
                className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-slate-50 p-2 rounded border border-slate-200"
              >
                <div className="sm:col-span-3">
                  <input
                    dir="ltr"
                    value={m.sourcePath}
                    onChange={(e) => updateMapping(idx, { sourcePath: e.target.value })}
                    placeholder="data.ownerName"
                    className="w-full px-2 py-1 rounded border border-slate-300 bg-white font-mono text-[11px]"
                  />
                </div>
                <div className="sm:col-span-3">
                  <select
                    value={m.targetKind || "FIELD"}
                    onChange={(e) =>
                      updateMapping(idx, {
                        targetKind: e.target.value as "FIELD" | "REPEATABLE_SECTION" | "OUTPUT",
                        targetKey: "",
                      })
                    }
                    className="w-full px-2 py-1 rounded border border-slate-300 bg-white font-semibold"
                  >
                    <option value="FIELD">تعبئة حقل في النموذج</option>
                    <option value="REPEATABLE_SECTION">تعبئة جدول قسم متعدد (Array)</option>
                    <option value="OUTPUT">حفظ في مخرجات الطلب</option>
                  </select>
                </div>
                <div className="sm:col-span-5">
                  {m.targetKind === "REPEATABLE_SECTION" ? (
                    <select
                      value={m.targetKey}
                      onChange={(e) => updateMapping(idx, { targetKey: e.target.value })}
                      className="w-full px-2 py-1 rounded border border-slate-300 bg-white font-semibold"
                    >
                      <option value="">— اختر القسم المتعدد —</option>
                      {repeatableSections.map((sec) => (
                        <option key={sec.id} value={sec.id}>
                          {sec.label}
                        </option>
                      ))}
                    </select>
                  ) : m.targetKind === "OUTPUT" ? (
                    <div className="grid grid-cols-2 gap-1.5">
                      <input
                        dir="ltr"
                        value={m.targetKey}
                        onChange={(e) => updateMapping(idx, { targetKey: e.target.value })}
                        placeholder="invoice_no"
                        className="px-2 py-1 rounded border border-slate-300 bg-white font-mono text-[11px]"
                      />
                      <input
                        value={m.label || ""}
                        onChange={(e) => updateMapping(idx, { label: e.target.value })}
                        placeholder="رقم فاتورة سداد"
                        className="px-2 py-1 rounded border border-slate-300 bg-white text-[11px]"
                      />
                    </div>
                  ) : (
                    <select
                      value={m.targetKey}
                      onChange={(e) => updateMapping(idx, { targetKey: e.target.value })}
                      className="w-full px-2 py-1 rounded border border-slate-300 bg-white font-semibold"
                    >
                      <option value="">— اختر الحقل المستهدف —</option>
                      {allFields.map(({ field, sectionTitle }) => (
                        <option key={field.id} value={field.key}>
                          {field.label} ({sectionTitle})
                        </option>
                      ))}
                    </select>
                  )}
                </div>
                <div className="sm:col-span-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() => removeMapping(idx)}
                    className="p-1 text-rose-500 hover:bg-rose-50 rounded cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
