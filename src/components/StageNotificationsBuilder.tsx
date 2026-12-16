"use client";

import React, { useEffect, useState } from "react";
import {
  BellRing,
  Plus,
  Trash2,
  Save,
  CheckCircle2,
  Mail,
  MessageSquare,
  Bell,
  Sparkles,
} from "lucide-react";
import type {
  NotificationChannel,
  NotificationRecipientType,
  StageNotificationRule,
} from "@/lib/types";

interface StageNotificationsBuilderProps {
  stageId: string;
  stageName: string;
  initialNotificationsJson?: string | null;
  onSaved: () => Promise<void> | void;
}

const TEMPLATE_VARS = [
  { token: "{{request.requestNumber}}", label: "رقم الطلب" },
  { token: "{{service.name}}", label: "اسم الخدمة" },
  { token: "{{applicant.fullName}}", label: "اسم المستفيد" },
  { token: "{{stage.name}}", label: "اسم المرحلة" },
  { token: "{{payment.invoiceNo}}", label: "رقم الفاتورة" },
  { token: "{{payment.amount}}", label: "مبلغ الرسوم" },
  { token: "{{request.returnReason}}", label: "سبب الإرجاع" },
  { token: "{{request.finalDecisionMessage}}", label: "رسالة الاعتماد/الرفض" },
  { token: "{{request.assignedToUser}}", label: "الموظف المسند إليه" },
];

function parseRules(raw?: string | null): StageNotificationRule[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function StageNotificationsBuilder({
  stageId,
  stageName,
  initialNotificationsJson,
  onSaved,
}: StageNotificationsBuilderProps) {
  const [rules, setRules] = useState<StageNotificationRule[]>(() =>
    parseRules(initialNotificationsJson)
  );
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    setRules(parseRules(initialNotificationsJson));
    setDirty(false);
    setSavedMsg(null);
  }, [stageId, initialNotificationsJson]);

  const updateRule = (idx: number, patch: Partial<StageNotificationRule>) => {
    setRules((prev) =>
      prev.map((r, i) => (i === idx ? { ...r, ...patch } : r))
    );
    setDirty(true);
    setSavedMsg(null);
  };

  const toggleChannel = (idx: number, ch: NotificationChannel) => {
    const current = rules[idx]?.channels || [];
    const next = current.includes(ch)
      ? current.filter((c) => c !== ch)
      : [...current, ch];
    updateRule(idx, { channels: next });
  };

  const addTemplate = (kind: "beneficiary" | "employee" | "payment") => {
    const ts = Date.now();
    let rule: StageNotificationRule;
    if (kind === "payment") {
      rule = {
        id: `notif_${ts}`,
        enabled: true,
        recipientType: "BENEFICIARY",
        channels: ["IN_APP", "SMS", "EMAIL"],
        titleTemplate: "فاتورة سداد جديدة للطلب #{{request.requestNumber}}",
        bodyTemplate:
          "عزيزي {{applicant.fullName}}، تم إصدار فاتورة سداد رقم {{payment.invoiceNo}} بمبلغ {{payment.amount}} ريال لخدمة {{service.name}}. يرجى الدخول لبوابة نما لإتمام السداد.",
      };
    } else if (kind === "employee") {
      rule = {
        id: `notif_${ts}`,
        enabled: true,
        recipientType: "STAGE_GROUP",
        channels: ["IN_APP", "EMAIL"],
        titleTemplate: "مهمة جديدة في الوارد: طلب #{{request.requestNumber}}",
        bodyTemplate:
          "وصل طلب جديد لخدمة {{service.name}} إلى مرحلة «{{stage.name}}» من المستفيد {{applicant.fullName}}.",
      };
    } else {
      rule = {
        id: `notif_${ts}`,
        enabled: true,
        recipientType: "BENEFICIARY",
        channels: ["IN_APP", "SMS"],
        titleTemplate: "تحديث على طلبك #{{request.requestNumber}}",
        bodyTemplate:
          "عزيزي {{applicant.fullName}}، تم تحديث حالة طلبك رقم #{{request.requestNumber}} في خدمة {{service.name}}.",
      };
    }
    setRules((prev) => [...prev, rule]);
    setDirty(true);
    setSavedMsg(null);
  };

  const removeRule = (idx: number) => {
    setRules((prev) => prev.filter((_, i) => i !== idx));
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
          notifications: rules,
        }),
      });
      if (res.ok) {
        setDirty(false);
        setSavedMsg("تم حفظ قواعد الإشعارات بنجاح");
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
            <BellRing className="w-4 h-4 text-[#1B8354]" />
            4. الإشعارات التلقائية عند الوصول لهذه المرحلة (SMS / Email / داخل المنصة)
          </h3>
          <p className="text-[11px] text-slate-500 mt-0.5">
            إرسال تنبيهات ديناميكية تلقائياً للمستفيد أو الموظف فور دخول الطلب مرحلة «{stageName}».
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => addTemplate("beneficiary")}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#182A36] hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            إضافة إشعار
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || !dirty}
            className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-[#1B8354] hover:bg-[#146C43] text-white text-xs font-bold cursor-pointer disabled:opacity-40"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? "جاري الحفظ..." : "حفظ الإشعارات"}
          </button>
        </div>
      </div>

      {/* Quick Templates */}
      <div className="px-4 py-2.5 bg-sky-50/50 border-b border-sky-100 flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-sky-900">
          <Sparkles className="w-3.5 h-3.5 text-sky-600" />
          قوالب إشعارات جاهزة:
        </span>
        <button
          type="button"
          onClick={() => addTemplate("beneficiary")}
          className="px-2.5 py-1 rounded-md bg-white border border-sky-200 hover:bg-sky-50 text-[11px] font-bold text-sky-900 cursor-pointer"
        >
          + إشعار للمستفيد
        </button>
        <button
          type="button"
          onClick={() => addTemplate("employee")}
          className="px-2.5 py-1 rounded-md bg-white border border-sky-200 hover:bg-sky-50 text-[11px] font-bold text-sky-900 cursor-pointer"
        >
          + إشعار لمجموعة الموظفين
        </button>
        <button
          type="button"
          onClick={() => addTemplate("payment")}
          className="px-2.5 py-1 rounded-md bg-white border border-sky-200 hover:bg-sky-50 text-[11px] font-bold text-sky-900 cursor-pointer"
        >
          + إشعار فاتورة دفع
        </button>
      </div>

      {savedMsg && (
        <div className="mx-4 mt-3 px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4 text-[#1B8354]" />
          {savedMsg}
        </div>
      )}

      <div className="p-4 space-y-3">
        {rules.length === 0 ? (
          <div className="p-5 rounded-lg border border-dashed border-slate-300 text-center text-slate-400 text-xs">
            لا توجد إشعارات مبرمجة لهذه المرحلة. استخدم «إضافة إشعار» أو القوالب الجاهزة بالأعلى.
          </div>
        ) : (
          rules.map((rule, idx) => (
            <div
              key={rule.id}
              className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer text-xs font-bold text-slate-800">
                    <input
                      type="checkbox"
                      checked={rule.enabled}
                      onChange={(e) =>
                        updateRule(idx, { enabled: e.target.checked })
                      }
                      className="accent-[#1B8354] w-4 h-4"
                    />
                    <span>مفعّل</span>
                  </label>

                  <select
                    value={rule.recipientType}
                    onChange={(e) =>
                      updateRule(idx, {
                        recipientType: e.target.value as NotificationRecipientType,
                      })
                    }
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold"
                  >
                    <option value="BENEFICIARY">المستفيد الخارجي</option>
                    <option value="STAGE_GROUP">مجموعة الموظفين المخوّلة بالمرحلة</option>
                    <option value="ASSIGNED_USER">الموظف المسند إليه الطلب</option>
                    <option value="CUSTOM">مستلم مخصص (بريد / جوال)</option>
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => removeRule(idx)}
                  className="p-1.5 rounded border border-rose-200 bg-white text-rose-500 hover:bg-rose-50 cursor-pointer"
                  title="حذف الإشعار"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              {rule.recipientType === "CUSTOM" && (
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    البريد الإلكتروني أو رقم الجوال المستهدف
                  </label>
                  <input
                    value={rule.customTarget || ""}
                    onChange={(e) =>
                      updateRule(idx, { customTarget: e.target.value })
                    }
                    placeholder="مثال: alerts@mewa.gov.sa أو 0500000000"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                  />
                </div>
              )}

              {/* Channels */}
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-[11px] font-bold text-slate-600">قنوات الإرسال:</span>
                {(
                  [
                    { key: "IN_APP", label: "داخل المنصة", icon: Bell },
                    { key: "SMS", label: "رسالة نصية (SMS)", icon: MessageSquare },
                    { key: "EMAIL", label: "بريد إلكتروني", icon: Mail },
                  ] as const
                ).map((ch) => {
                  const Icon = ch.icon;
                  const active = rule.channels.includes(ch.key);
                  return (
                    <button
                      key={ch.key}
                      type="button"
                      onClick={() => toggleChannel(idx, ch.key)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border text-xs font-bold transition cursor-pointer ${
                        active
                          ? "bg-[#F0F7F4] border-[#1B8354] text-[#146C43]"
                          : "bg-white border-slate-200 text-slate-500"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{ch.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    عنوان الإشعار *
                  </label>
                  <input
                    value={rule.titleTemplate}
                    onChange={(e) =>
                      updateRule(idx, { titleTemplate: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    نص الرسالة *
                  </label>
                  <textarea
                    rows={2}
                    value={rule.bodyTemplate}
                    onChange={(e) =>
                      updateRule(idx, { bodyTemplate: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                  />
                  <div className="flex flex-wrap gap-1 mt-1.5">
                    {TEMPLATE_VARS.map((v) => (
                      <button
                        key={v.token}
                        type="button"
                        onClick={() =>
                          updateRule(idx, {
                            bodyTemplate: `${rule.bodyTemplate} ${v.token}`.trim(),
                          })
                        }
                        className="px-2 py-0.5 rounded bg-white border border-slate-200 hover:border-[#1B8354] text-[10px] font-semibold text-slate-600 cursor-pointer"
                        title={`إدراج ${v.token}`}
                      >
                        + {v.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
