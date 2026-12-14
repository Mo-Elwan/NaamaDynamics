"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import {
  Layers,
  Folder,
  Database,
  ShieldCheck,
  Settings,
  PlusCircle,
  Trash2,
  Edit3,
  ExternalLink,
  Save,
} from "lucide-react";
import type { ParsedService } from "@/lib/types";
import { BENEFICIARY_LABELS } from "@/lib/types";

interface SystemDetail {
  id: string;
  code: string;
  nameAr: string;
  nameEn: string;
  description: string;
  settings: { defaultSla?: string; requestPrefix?: string; emailNotifications?: boolean };
  subGroups: Array<{ id: string; code: string; nameAr: string; nameEn: string }>;
}

interface LookupTableRow {
  id: string;
  code: string;
  name: string;
  itemCount: number;
  system?: { code: string; nameAr: string } | null;
}

interface GroupRow {
  id: string;
  code: string;
  nameAr: string;
  scope: string;
  members: Array<{ id: string; username: string }>;
}

export default function SystemWorkspacePage() {
  const params = useParams<{ code: string }>();
  const searchParams = useSearchParams();
  const subGroupFilter = searchParams.get("subGroup");

  const [system, setSystem] = useState<SystemDetail | null>(null);
  const [services, setServices] = useState<ParsedService[]>([]);
  const [lookups, setLookups] = useState<LookupTableRow[]>([]);
  const [groups, setGroups] = useState<GroupRow[]>([]);
  const [tab, setTab] = useState<"services" | "subgroups" | "lookups" | "permissions" | "settings">(
    "services"
  );
  const [loading, setLoading] = useState(true);

  const [newSubName, setNewSubName] = useState("");
  const [newSubEn, setNewSubEn] = useState("");
  const [settingsDraft, setSettingsDraft] = useState({
    defaultSla: "3-5 أيام",
    requestPrefix: "",
    emailNotifications: true,
  });

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    try {
      const sysRes = await fetch("/api/systems");
      const allSys = (await sysRes.json()) as SystemDetail[];
      const found = allSys.find(
        (s) => s.code.toLowerCase() === String(params.code).toLowerCase()
      );
      if (!found) {
        setSystem(null);
        return;
      }
      setSystem(found);
      setSettingsDraft({
        defaultSla: found.settings?.defaultSla || "3-5 أيام",
        requestPrefix: found.settings?.requestPrefix || found.code.slice(0, 3),
        emailNotifications: found.settings?.emailNotifications ?? true,
      });

      const [srvRes, lkRes, grpRes] = await Promise.all([
        fetch(`/api/services?systemId=${found.id}`),
        fetch(`/api/lookups?systemId=${found.id}&includeGeneral=true`),
        fetch(`/api/groups?systemId=${found.id}`),
      ]);
      setServices((await srvRes.json()) as ParsedService[]);
      const lkData = (await lkRes.json()) as { tables?: LookupTableRow[] };
      setLookups(lkData.tables || []);
      setGroups((await grpRes.json()) as GroupRow[]);
    } finally {
      setLoading(false);
    }
  }, [params.code]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const handleAddSubGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!system || !newSubName.trim()) return;
    await fetch(`/api/systems/${system.id}/subgroups`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nameAr: newSubName, nameEn: newSubEn }),
    });
    setNewSubName("");
    setNewSubEn("");
    loadWorkspace();
  };

  const handleDeleteSubGroup = async (subGroupId: string) => {
    if (!system || !confirm("حذف المجموعة الفرعية؟")) return;
    await fetch(`/api/systems/${system.id}/subgroups?subGroupId=${subGroupId}`, {
      method: "DELETE",
    });
    loadWorkspace();
  };

  const handleSaveSettings = async () => {
    if (!system) return;
    await fetch(`/api/systems/${system.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nameAr: system.nameAr,
        nameEn: system.nameEn,
        description: system.description,
        settings: settingsDraft,
      }),
    });
    alert("تم حفظ إعدادات النظام بنجاح");
  };

  if (loading) {
    return <div className="h-56 bg-white rounded-xl border border-slate-200 animate-pulse" />;
  }

  if (!system) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-600">
        النظام غير موجود.
      </div>
    );
  }

  const displayedServices = subGroupFilter
    ? services.filter((s) => s.subGroupId === subGroupFilter)
    : services;
  const activeSubGroup = system.subGroups.find((sg) => sg.id === subGroupFilter);

  return (
    <div className="space-y-5 text-xs">
      {/* System Header Card */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded bg-[#E6F4EC] text-[#1B8354] font-mono font-bold">
              {system.code}
            </span>
            <h1 className="text-xl font-extrabold text-slate-900">
              نظام {system.nameAr}
              {activeSubGroup ? ` — ${activeSubGroup.nameAr}` : ""}
            </h1>
          </div>
          <p className="text-slate-500 mt-1">{system.description}</p>
        </div>

        <Link
          href={`/admin/services/new?systemId=${system.id}${subGroupFilter ? `&subGroupId=${subGroupFilter}` : ""}`}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#1B8354] hover:bg-[#146C43] text-white font-bold"
        >
          <PlusCircle className="w-4 h-4" />
          إنشاء خدمة جديدة في نظام {system.nameAr}
        </Link>
      </div>

      {/* System Workspace Tabs */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 pt-3 border-b border-slate-200 flex items-center gap-5 overflow-x-auto">
          {[
            { key: "services", label: `الخدمات والنماذج (${displayedServices.length})`, icon: Layers },
            { key: "subgroups", label: `المجموعات الفرعية (${system.subGroups.length})`, icon: Folder },
            { key: "lookups", label: `جداول الـ Lookups (${lookups.length})`, icon: Database },
            { key: "permissions", label: `صلاحيات النظام (${groups.length})`, icon: ShieldCheck },
            { key: "settings", label: "إعدادات النظام", icon: Settings },
          ].map((t) => {
            const Icon = t.icon;
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                onClick={() => setTab(t.key as typeof tab)}
                className={`pb-3 font-bold flex items-center gap-1.5 border-b-2 whitespace-nowrap cursor-pointer ${
                  active
                    ? "border-[#1B8354] text-[#1B8354]"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                <Icon className="w-4 h-4" />
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="p-5">
          {tab === "services" && (
            <div className="space-y-3">
              {subGroupFilter && (
                <div className="flex items-center justify-between p-3 rounded-lg bg-[#F0F7F4] border border-emerald-100">
                  <span>
                    عرض خدمات المجموعة الفرعية: <strong>{activeSubGroup?.nameAr}</strong>
                  </span>
                  <Link
                    href={`/admin/systems/${system.code}`}
                    className="text-[#1B8354] font-bold hover:underline"
                  >
                    عرض كل خدمات النظام
                  </Link>
                </div>
              )}
              {displayedServices.length === 0 ? (
                <p className="text-center text-slate-500 py-8">
                  لا توجد خدمات مضافة لهذا النظام بعد.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                  {displayedServices.map((s) => (
                    <div
                      key={s.id}
                      className="p-4 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50"
                    >
                      <div>
                        <div className="font-bold text-slate-900 text-sm">{s.name}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5 flex flex-wrap gap-2">
                          <span className="font-mono">{s.code}</span>
                          {s.subGroup && <span>• {s.subGroup.nameAr}</span>}
                          <span>
                            • {s.beneficiaryTypes.map((b) => BENEFICIARY_LABELS[b]).join("، ")}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/admin/services/${s.id}`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-[#182A36] text-white font-bold"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          تعديل
                        </Link>
                        <Link
                          href={`/services/${s.id}`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-slate-300 text-slate-700"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          معاينة
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === "subgroups" && (
            <div className="space-y-4">
              <form
                onSubmit={handleAddSubGroup}
                className="flex flex-wrap items-end gap-3 p-4 rounded-lg bg-slate-50 border border-slate-200"
              >
                <div className="flex-1 min-w-[200px]">
                  <label className="block font-bold text-slate-700 mb-1">
                    اسم المجموعة الفرعية (عربي) *
                  </label>
                  <input
                    required
                    value={newSubName}
                    onChange={(e) => setNewSubName(e.target.value)}
                    placeholder="مثال: أعمال المحاجر البيطرية"
                    className="w-full px-3 py-2 rounded-md border border-slate-300 bg-white"
                  />
                </div>
                <div className="flex-1 min-w-[180px]">
                  <label className="block font-bold text-slate-700 mb-1">الاسم بالإنجليزية</label>
                  <input
                    dir="ltr"
                    value={newSubEn}
                    onChange={(e) => setNewSubEn(e.target.value)}
                    placeholder="Quarantine Operations"
                    className="w-full px-3 py-2 rounded-md border border-slate-300 bg-white text-left"
                  />
                </div>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-md bg-[#1B8354] text-white font-bold cursor-pointer"
                >
                  + إضافة مجموعة فرعية
                </button>
              </form>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {system.subGroups.map((sg) => (
                  <div
                    key={sg.id}
                    className="p-4 rounded-lg border border-slate-200 flex items-center justify-between"
                  >
                    <div className="flex items-center gap-2.5">
                      <Folder className="w-4 h-4 text-[#1B8354]" />
                      <div>
                        <div className="font-bold text-slate-900">{sg.nameAr}</div>
                        <div className="text-[11px] text-slate-400 font-mono">{sg.code}</div>
                      </div>
                    </div>
                    <button
                      onClick={() => handleDeleteSubGroup(sg.id)}
                      className="p-1.5 text-rose-500 hover:bg-rose-50 rounded cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === "lookups" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-slate-600">
                  تظهر هنا جداول الـ Lookups الخاصة بنظام <strong>{system.nameAr}</strong> بالإضافة
                  للجداول المشتركة في نظام <strong>عام</strong>.
                </p>
                <Link
                  href="/admin/lookups"
                  className="px-4 py-2 rounded-lg bg-[#1B8354] text-white font-bold"
                >
                  إدارة وتعديل جميع الـ Lookups
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {lookups.map((lk) => (
                  <div key={lk.id} className="p-4 rounded-lg border border-slate-200 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900">{lk.name}</span>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-50 text-[#1B8354] font-bold">
                        {lk.system?.nameAr || "عام"}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono">
                      {lk.code} • {lk.itemCount} عنصر
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === "permissions" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-slate-600">
                  مجموعات الموظفين والصلاحيات المرتبطة بنظام <strong>{system.nameAr}</strong>.
                </p>
                <Link
                  href="/admin/permissions"
                  className="px-4 py-2 rounded-lg bg-[#1B8354] text-white font-bold"
                >
                  إدارة المجموعات والصلاحيات
                </Link>
              </div>
              {groups.length === 0 ? (
                <p className="text-center text-slate-500 py-6">
                  لا توجد مجموعات مخصصة لهذا النظام بعد. يمكنك إضافتها من شاشة المجموعات والصلاحيات.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {groups.map((g) => (
                    <div key={g.id} className="p-4 rounded-lg border border-slate-200">
                      <div className="font-bold text-slate-900">{g.nameAr}</div>
                      <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                        {g.code} • {g.members.length} أعضاء
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === "settings" && (
            <div className="max-w-xl space-y-4">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  المدة الزمنية الافتراضية (Default SLA)
                </label>
                <input
                  value={settingsDraft.defaultSla}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, defaultSla: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  بادئة أرقام الطلبات للنظام (Prefix)
                </label>
                <input
                  dir="ltr"
                  value={settingsDraft.requestPrefix}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, requestPrefix: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-left"
                />
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settingsDraft.emailNotifications}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, emailNotifications: e.target.checked })
                  }
                  className="accent-[#1B8354] w-4 h-4"
                />
                <span className="font-semibold text-slate-800">
                  تفعيل إشعارات البريد والرسائل النصية لطلبات نظام {system.nameAr}
                </span>
              </label>
              <button
                onClick={handleSaveSettings}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#1B8354] text-white font-bold cursor-pointer"
              >
                <Save className="w-4 h-4" />
                حفظ إعدادات النظام
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
