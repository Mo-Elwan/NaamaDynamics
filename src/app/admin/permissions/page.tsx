"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ShieldCheck, Plus, Trash2, Users, GitBranch } from "lucide-react";

interface SystemOpt {
  id: string;
  code: string;
  nameAr: string;
}

interface GroupDetail {
  id: string;
  code: string;
  nameAr: string;
  nameEn: string;
  scope: string;
  isActive: boolean;
  system?: { id: string; code: string; nameAr: string } | null;
  members: Array<{ id: string; username: string; displayName: string; isActive: boolean }>;
  stageActors: Array<{
    id: string;
    stage: {
      id: string;
      code: string;
      nameAr: string;
      workflow: { id: string; nameAr: string; code: string };
    };
  }>;
}

const SCOPE_LABELS: Record<string, string> = {
  ALL_BRANCHES: "كل الفروع ومواقع العمل",
  BRANCH: "فرع محدد",
  DEPARTMENT: "إدارة متخصصة",
};

export default function AdminPermissionsPage() {
  const [groups, setGroups] = useState<GroupDetail[]>([]);
  const [systems, setSystems] = useState<SystemOpt[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState("");
  const [subTab, setSubTab] = useState<"members" | "stages">("members");
  const [loading, setLoading] = useState(true);

  const [showNewGroup, setShowNewGroup] = useState(false);
  const [newGroup, setNewGroup] = useState({
    code: "",
    nameAr: "",
    nameEn: "",
    scope: "ALL_BRANCHES",
    systemId: "",
  });

  const [newMemberUsername, setNewMemberUsername] = useState("");
  const [newMemberName, setNewMemberName] = useState("");

  const loadAll = useCallback(async (keepId?: string) => {
    setLoading(true);
    try {
      const [gRes, sRes] = await Promise.all([fetch("/api/groups"), fetch("/api/systems")]);
      const gList = (await gRes.json()) as GroupDetail[];
      const sList = (await sRes.json()) as SystemOpt[];
      setGroups(Array.isArray(gList) ? gList : []);
      setSystems(Array.isArray(sList) ? sList : []);
      const target = gList.find((g) => g.id === (keepId || selectedGroupId)) || gList[0];
      if (target) setSelectedGroupId(target.id);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const selectedGroup = groups.find((g) => g.id === selectedGroupId);

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/groups", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newGroup),
    });
    if (res.ok) {
      const created = (await res.json()) as GroupDetail;
      setNewGroup({ code: "", nameAr: "", nameEn: "", scope: "ALL_BRANCHES", systemId: "" });
      setShowNewGroup(false);
      await loadAll(created.id);
    }
  };

  const handleDeleteGroup = async (id: string, nameAr: string) => {
    if (!confirm(`حذف المجموعة "${nameAr}"؟`)) return;
    await fetch(`/api/groups/${id}`, { method: "DELETE" });
    await loadAll();
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGroup || !newMemberUsername.trim()) return;
    await fetch(`/api/groups/${selectedGroup.id}/members`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: newMemberUsername,
        displayName: newMemberName || newMemberUsername,
      }),
    });
    setNewMemberUsername("");
    setNewMemberName("");
    await loadAll(selectedGroup.id);
  };

  const handleDeleteMember = async (memberId: string) => {
    if (!selectedGroup) return;
    await fetch(`/api/groups/${selectedGroup.id}/members?memberId=${memberId}`, {
      method: "DELETE",
    });
    await loadAll(selectedGroup.id);
  };

  return (
    <div className="space-y-5 text-xs">
      {/* Header matching الصلاحيات.png */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-extrabold text-[#146C43] flex items-center gap-2">
            <ShieldCheck className="w-5 h-5" />
            إدارة مجموعات الموظفين والصلاحيات
          </h1>
          <p className="text-slate-500 mt-1">
            تعريف مجموعات الموظفين وربطها بأنظمة الوزارة وإضافة الأعضاء وتحديد صلاحيات المراحل
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowNewGroup((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1B8354] hover:bg-[#146C43] text-white font-bold cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          إضافة مجموعة جديدة
        </button>
      </div>

      {showNewGroup && (
        <form
          onSubmit={handleCreateGroup}
          className="bg-[#F0F7F4] border border-emerald-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
        >
          <div className="sm:col-span-2">
            <label className="block font-bold text-slate-700 mb-1">رمز المجموعة</label>
            <input
              dir="ltr"
              value={newGroup.code}
              onChange={(e) => setNewGroup({ ...newGroup, code: e.target.value })}
              placeholder="ANAAM_REVIEWERS"
              className="w-full px-3 py-2 rounded border border-slate-300 bg-white font-mono text-left"
            />
          </div>
          <div className="sm:col-span-3">
            <label className="block font-bold text-slate-700 mb-1">الاسم بالعربية *</label>
            <input
              required
              value={newGroup.nameAr}
              onChange={(e) => setNewGroup({ ...newGroup, nameAr: e.target.value })}
              placeholder="مدققو تراخيص أنعام"
              className="w-full px-3 py-2 rounded border border-slate-300 bg-white"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block font-bold text-slate-700 mb-1">النظام التابع</label>
            <select
              value={newGroup.systemId}
              onChange={(e) => setNewGroup({ ...newGroup, systemId: e.target.value })}
              className="w-full px-2 py-2 rounded border border-slate-300 bg-white"
            >
              <option value="">عام (كل الأنظمة)</option>
              {systems.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nameAr}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-3">
            <label className="block font-bold text-slate-700 mb-1">نطاق المجموعة</label>
            <select
              value={newGroup.scope}
              onChange={(e) => setNewGroup({ ...newGroup, scope: e.target.value })}
              className="w-full px-2 py-2 rounded border border-slate-300 bg-white"
            >
              <option value="ALL_BRANCHES">كل الفروع ومواقع العمل</option>
              <option value="BRANCH">فرع محدد</option>
              <option value="DEPARTMENT">إدارة متخصصة</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <button
              type="submit"
              className="w-full px-4 py-2 rounded bg-[#1B8354] text-white font-bold cursor-pointer"
            >
              حفظ المجموعة
            </button>
          </div>
        </form>
      )}

      {/* Groups Table matching الصلاحيات.png */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right">
            <thead className="bg-[#F4F6F5] border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-3 px-4 font-bold">رمز المجموعة</th>
                <th className="py-3 px-4 font-bold">الاسم بالعربية</th>
                <th className="py-3 px-4 font-bold">النظام</th>
                <th className="py-3 px-4 font-bold">نطاق المجموعة</th>
                <th className="py-3 px-4 font-bold">الأعضاء</th>
                <th className="py-3 px-4 font-bold">المراحل</th>
                <th className="py-3 px-4 font-bold">الحالة</th>
                <th className="py-3 px-4 font-bold text-left">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-400">
                    جاري التحميل...
                  </td>
                </tr>
              ) : (
                groups.map((g) => {
                  const active = g.id === selectedGroupId;
                  return (
                    <tr
                      key={g.id}
                      onClick={() => setSelectedGroupId(g.id)}
                      className={`cursor-pointer transition ${
                        active ? "bg-sky-50" : "hover:bg-slate-50"
                      }`}
                    >
                      <td className="py-3.5 px-4 font-mono text-slate-700">{g.code}</td>
                      <td className="py-3.5 px-4 font-bold text-slate-900">{g.nameAr}</td>
                      <td className="py-3.5 px-4">
                        <span className="px-2 py-0.5 rounded bg-emerald-50 text-[#1B8354] font-bold">
                          {g.system?.nameAr || "عام"}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="px-2.5 py-0.5 rounded bg-cyan-500 text-white text-[11px] font-bold">
                          {SCOPE_LABELS[g.scope] || g.scope}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-bold">{g.members.length}</td>
                      <td className="py-3.5 px-4 font-bold">{g.stageActors.length}</td>
                      <td className="py-3.5 px-4">
                        <span className="px-2 py-0.5 rounded bg-[#1B8354] text-white text-[10px] font-bold">
                          نشط
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-left">
                        <div className="inline-flex items-center gap-1.5">
                          <span className="px-2.5 py-1 rounded border border-slate-300 bg-white font-bold text-slate-700">
                            الأعضاء والصلاحيات
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteGroup(g.id, g.nameAr);
                            }}
                            className="p-1.5 text-rose-500 hover:bg-rose-50 rounded cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Selected Group Members & Stage Permissions Panel */}
      {selectedGroup && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 bg-[#F8FAF9] border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <h2 className="font-extrabold text-slate-900 text-sm">{selectedGroup.nameAr}</h2>
              <span className="px-2 py-0.5 rounded bg-[#182A36] text-white font-mono text-[11px]">
                {selectedGroup.code}
              </span>
            </div>
            <div className="flex items-center gap-5">
              <button
                onClick={() => setSubTab("members")}
                className={`pb-1 font-bold border-b-2 flex items-center gap-1 cursor-pointer ${
                  subTab === "members"
                    ? "border-[#1B8354] text-[#1B8354]"
                    : "border-transparent text-slate-500"
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                أعضاء المجموعة ({selectedGroup.members.length})
              </button>
              <button
                onClick={() => setSubTab("stages")}
                className={`pb-1 font-bold border-b-2 flex items-center gap-1 cursor-pointer ${
                  subTab === "stages"
                    ? "border-[#1B8354] text-[#1B8354]"
                    : "border-transparent text-slate-500"
                }`}
              >
                <GitBranch className="w-3.5 h-3.5" />
                صلاحيات المراحل ({selectedGroup.stageActors.length})
              </button>
            </div>
          </div>

          <div className="p-5 space-y-4">
            {subTab === "members" ? (
              <>
                <form
                  onSubmit={handleAddMember}
                  className="flex flex-wrap items-end gap-3 p-4 rounded-lg bg-slate-50 border border-slate-200"
                >
                  <div className="flex-1 min-w-[220px]">
                    <label className="block font-bold text-slate-700 mb-1">
                      اسم المستخدم / البريد الإلكتروني *
                    </label>
                    <input
                      required
                      dir="ltr"
                      value={newMemberUsername}
                      onChange={(e) => setNewMemberUsername(e.target.value)}
                      placeholder="user@mewa.gov.sa"
                      className="w-full px-3 py-2 rounded border border-slate-300 bg-white text-left"
                    />
                  </div>
                  <div className="flex-1 min-w-[200px]">
                    <label className="block font-bold text-slate-700 mb-1">الاسم المعروض</label>
                    <input
                      value={newMemberName}
                      onChange={(e) => setNewMemberName(e.target.value)}
                      placeholder="اسم الموظف"
                      className="w-full px-3 py-2 rounded border border-slate-300 bg-white"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded bg-[#1B8354] text-white font-bold cursor-pointer"
                  >
                    + إضافة عضو للمجموعة
                  </button>
                </form>

                <table className="w-full text-right border border-slate-200 rounded-lg overflow-hidden">
                  <thead className="bg-[#F4F6F5] border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="py-3 px-4 font-bold">اسم المستخدم / البريد</th>
                      <th className="py-3 px-4 font-bold">الاسم</th>
                      <th className="py-3 px-4 font-bold">الحالة</th>
                      <th className="py-3 px-4 font-bold text-left">حذف</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedGroup.members.map((m) => (
                      <tr key={m.id}>
                        <td className="py-3 px-4 font-mono text-slate-700">{m.username}</td>
                        <td className="py-3 px-4 font-bold text-slate-900">{m.displayName}</td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded bg-[#1B8354] text-white text-[10px] font-bold">
                            نشط
                          </span>
                        </td>
                        <td className="py-3 px-4 text-left">
                          <button
                            onClick={() => handleDeleteMember(m.id)}
                            className="p-1.5 text-rose-500 hover:bg-rose-50 rounded cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {selectedGroup.stageActors.length === 0 ? (
                  <p className="text-slate-500 col-span-full text-center py-6">
                    لم يتم ربط هذه المجموعة بأي مرحلة بعد. يمكنك ربطها من شاشة مسارات العمل والمراحل.
                  </p>
                ) : (
                  selectedGroup.stageActors.map((sa) => (
                    <div key={sa.id} className="p-4 rounded-lg border border-slate-200 space-y-1">
                      <div className="font-bold text-slate-900">{sa.stage.nameAr}</div>
                      <div className="text-[11px] text-slate-500">
                        المسار: <strong>{sa.stage.workflow.nameAr}</strong>
                      </div>
                      <div className="text-[10px] font-mono text-slate-400">{sa.stage.code}</div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
