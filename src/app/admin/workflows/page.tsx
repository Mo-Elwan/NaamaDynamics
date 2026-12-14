"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  GitBranch,
  Plus,
  Trash2,
  ShieldCheck,
  Sliders,
  BookOpen,
  Zap,
  Tag,
  Cpu,
  UserCheck,
  Users,
} from "lucide-react";

interface GroupItem {
  id: string;
  code: string;
  nameAr: string;
  nameEn: string;
  scope: string;
}

interface TransitionItem {
  id: string;
  order: number;
  actionCode: string;
  actionNameAr: string;
  actionColor: string;
  toStageCode: string;
  toStageNameAr: string;
  requiresComment: boolean;
  isActive: boolean;
}

interface StageItem {
  id: string;
  order: number;
  code: string;
  nameAr: string;
  nameEn: string;
  actorType: string;
  statusName: string;
  isStart: boolean;
  isEnd: boolean;
  allowApplicantCancel: boolean;
  isActive: boolean;
  wso2EndpointPath?: string | null;
  transitions: TransitionItem[];
  actors: Array<{ id: string; groupId: string; group: GroupItem }>;
}

interface WorkflowItem {
  id: string;
  code: string;
  nameAr: string;
  nameEn: string;
  description: string;
  isDefault: boolean;
  isActive: boolean;
  _count?: { services: number };
  stages: StageItem[];
}

interface DictItem {
  id: string;
  dictType: string;
  code: string;
  nameAr: string;
  nameEn: string;
  color: string;
  isActive: boolean;
}

const ACTION_COLOR_CLASS: Record<string, string> = {
  green: "bg-[#1B8354] text-white",
  amber: "bg-[#F5B014] text-slate-900",
  slate: "bg-[#64748B] text-white",
  red: "bg-[#DC3545] text-white",
  indigo: "bg-indigo-600 text-white",
};

export default function AdminWorkflowsPage() {
  const [topTab, setTopTab] = useState<"workflows" | "STAGE" | "ACTION" | "STATUS">("workflows");
  const [workflows, setWorkflows] = useState<WorkflowItem[]>([]);
  const [dictionaries, setDictionaries] = useState<DictItem[]>([]);
  const [groups, setGroups] = useState<GroupItem[]>([]);
  const [selectedWfId, setSelectedWfId] = useState<string>("");
  const [selectedStageId, setSelectedStageId] = useState<string>("");
  const [rulesTab, setRulesTab] = useState<"transitions" | "actors">("transitions");
  const [loading, setLoading] = useState(true);

  // Add Workflow form
  const [showNewWf, setShowNewWf] = useState(false);
  const [newWf, setNewWf] = useState({ code: "", nameAr: "", nameEn: "", description: "" });

  // Add Stage form
  const [showNewStage, setShowNewStage] = useState(false);
  const [newStage, setNewStage] = useState({
    code: "",
    nameAr: "",
    actorType: "EMPLOYEE_GROUP",
    statusName: "",
    isStart: false,
    isEnd: false,
    allowApplicantCancel: false,
    wso2EndpointPath: "/api/mock-wso2/cr-verify",
  });

  // Add Transition form
  const [showNewTrans, setShowNewTrans] = useState(false);
  const [newTrans, setNewTrans] = useState({
    actionCode: "APPROVE",
    actionNameAr: "قبول الطلب",
    actionColor: "green",
    toStageCode: "",
    requiresComment: false,
  });

  // Add Actor Group select
  const [addGroupId, setAddGroupId] = useState("");

  // Add Dictionary item form
  const [newDict, setNewDict] = useState({ code: "", nameAr: "", nameEn: "", color: "green" });

  const loadAll = useCallback(async (keepWfId?: string, keepStageId?: string) => {
    setLoading(true);
    try {
      const [wfRes, grpRes] = await Promise.all([
        fetch("/api/workflows"),
        fetch("/api/groups"),
      ]);
      const wfData = (await wfRes.json()) as {
        workflows: WorkflowItem[];
        dictionaries: DictItem[];
      };
      const grpData = (await grpRes.json()) as GroupItem[];

      setWorkflows(wfData.workflows || []);
      setDictionaries(wfData.dictionaries || []);
      setGroups(Array.isArray(grpData) ? grpData : []);

      const targetWf =
        wfData.workflows.find((w) => w.id === (keepWfId || selectedWfId)) ||
        wfData.workflows[0];
      if (targetWf) {
        setSelectedWfId(targetWf.id);
        const targetStage =
          targetWf.stages.find((s) => s.id === (keepStageId || selectedStageId)) ||
          targetWf.stages.find((s) => s.code === "TechnicalProcessing") ||
          targetWf.stages[0];
        if (targetStage) setSelectedStageId(targetStage.id);
      }
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const selectedWf = workflows.find((w) => w.id === selectedWfId);
  const selectedStage = selectedWf?.stages.find((s) => s.id === selectedStageId);

  const handleCreateWorkflow = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/workflows", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newWf),
    });
    if (res.ok) {
      const created = (await res.json()) as WorkflowItem;
      setNewWf({ code: "", nameAr: "", nameEn: "", description: "" });
      setShowNewWf(false);
      await loadAll(created.id);
    }
  };

  const handleAddStage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedWf) return;
    const res = await fetch("/api/workflows/stages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        workflowId: selectedWf.id,
        ...newStage,
      }),
    });
    if (res.ok) {
      const created = (await res.json()) as StageItem;
      setNewStage({
        code: "",
        nameAr: "",
        actorType: "EMPLOYEE_GROUP",
        statusName: "",
        isStart: false,
        isEnd: false,
        allowApplicantCancel: false,
        wso2EndpointPath: "/api/mock-wso2/cr-verify",
      });
      setShowNewStage(false);
      await loadAll(selectedWf.id, created.id);
    }
  };

  const handleDeleteStage = async (stageId: string) => {
    if (!confirm("حذف هذه المرحلة من المسار؟")) return;
    await fetch(`/api/workflows/stages?id=${stageId}`, { method: "DELETE" });
    await loadAll(selectedWfId);
  };

  const handleAddTransition = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStage || !selectedWf) return;
    const target = selectedWf.stages.find((s) => s.code === newTrans.toStageCode);
    await fetch("/api/workflows/transitions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fromStageId: selectedStage.id,
        ...newTrans,
        toStageNameAr: target?.nameAr || newTrans.toStageCode,
      }),
    });
    setShowNewTrans(false);
    await loadAll(selectedWf.id, selectedStage.id);
  };

  const handleDeleteTransition = async (id: string) => {
    await fetch(`/api/workflows/transitions?id=${id}`, { method: "DELETE" });
    await loadAll(selectedWfId, selectedStageId);
  };

  const handleAddActor = async () => {
    if (!selectedStage || !addGroupId) return;
    await fetch("/api/workflows/actors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stageId: selectedStage.id, groupId: addGroupId }),
    });
    setAddGroupId("");
    await loadAll(selectedWfId, selectedStageId);
  };

  const handleRemoveActor = async (actorId: string) => {
    await fetch(`/api/workflows/actors?id=${actorId}`, { method: "DELETE" });
    await loadAll(selectedWfId, selectedStageId);
  };

  const handleAddDict = async (e: React.FormEvent) => {
    e.preventDefault();
    if (topTab === "workflows") return;
    await fetch("/api/workflows/dictionaries", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ dictType: topTab, ...newDict }),
    });
    setNewDict({ code: "", nameAr: "", nameEn: "", color: "green" });
    await loadAll(selectedWfId, selectedStageId);
  };

  const handleDeleteDict = async (id: string) => {
    await fetch(`/api/workflows/dictionaries?id=${id}`, { method: "DELETE" });
    await loadAll(selectedWfId, selectedStageId);
  };

  return (
    <div className="space-y-5 text-xs">
      {/* Header Banner matching Worflow.png */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-extrabold text-[#146C43] flex items-center gap-2">
            <GitBranch className="w-5 h-5" />
            إدارة مسارات العمل والمراحل
          </h1>
          <p className="text-slate-500 mt-1">
            تكوين مسارات الاعتماد ومراحل التنفيذ وقواعد الانتقال والممثلين والقواميس المرجعية
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/admin/permissions"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:border-[#1B8354] text-slate-700 font-bold"
          >
            <ShieldCheck className="w-4 h-4 text-[#1B8354]" />
            إدارة المجموعات والصلاحيات
          </Link>
          <button
            type="button"
            onClick={() => {
              setTopTab("workflows");
              setShowNewWf((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1B8354] hover:bg-[#146C43] text-white font-bold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            إضافة مسار عمل
          </button>
        </div>
      </div>

      {/* 4 Top Tabs matching Worflow.png */}
      <div className="bg-white rounded-xl border border-slate-200 px-5 pt-3 flex items-center gap-6 overflow-x-auto">
        {[
          { key: "workflows", label: "مسارات العمل", icon: GitBranch },
          { key: "STAGE", label: "قاموس المراحل", icon: BookOpen },
          { key: "ACTION", label: "قاموس الإجراءات", icon: Zap },
          { key: "STATUS", label: "قاموس الحالات", icon: Tag },
        ].map((t) => {
          const Icon = t.icon;
          const active = topTab === t.key;
          return (
            <button
              key={t.key}
              onClick={() => setTopTab(t.key as typeof topTab)}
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

      {loading ? (
        <div className="h-56 bg-white rounded-xl border border-slate-200 animate-pulse" />
      ) : topTab === "workflows" ? (
        <div className="space-y-5">
          {/* New Workflow Form */}
          {showNewWf && (
            <form
              onSubmit={handleCreateWorkflow}
              className="bg-[#F0F7F4] border border-emerald-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
            >
              <div>
                <label className="block font-bold text-slate-700 mb-1">رمز المسار (English)</label>
                <input
                  dir="ltr"
                  value={newWf.code}
                  onChange={(e) => setNewWf({ ...newWf, code: e.target.value })}
                  placeholder="WaterPermitWorkflow"
                  className="w-full px-3 py-2 rounded-md border border-slate-300 bg-white font-mono text-left"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">الاسم بالعربية *</label>
                <input
                  required
                  value={newWf.nameAr}
                  onChange={(e) => setNewWf({ ...newWf, nameAr: e.target.value })}
                  placeholder="مسار تراخيص المياه"
                  className="w-full px-3 py-2 rounded-md border border-slate-300 bg-white"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">الاسم بالإنجليزية</label>
                <input
                  dir="ltr"
                  value={newWf.nameEn}
                  onChange={(e) => setNewWf({ ...newWf, nameEn: e.target.value })}
                  placeholder="Water Permit Workflow"
                  className="w-full px-3 py-2 rounded-md border border-slate-300 bg-white text-left"
                />
              </div>
              <button
                type="submit"
                className="px-5 py-2 rounded-md bg-[#1B8354] text-white font-bold cursor-pointer"
              >
                حفظ المسار
              </button>
            </form>
          )}

          {/* Workflows List Table */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-right">
                <thead className="bg-[#F4F6F5] border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-3 px-4 font-bold">رمز المسار</th>
                    <th className="py-3 px-4 font-bold">الاسم بالعربية</th>
                    <th className="py-3 px-4 font-bold">الاسم بالإنجليزية</th>
                    <th className="py-3 px-4 font-bold">المسار الافتراضي</th>
                    <th className="py-3 px-4 font-bold">عدد المراحل</th>
                    <th className="py-3 px-4 font-bold">الخدمات المرتبطة</th>
                    <th className="py-3 px-4 font-bold">الحالة</th>
                    <th className="py-3 px-4 font-bold text-left">الإجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {workflows.map((wf) => {
                    const active = wf.id === selectedWfId;
                    return (
                      <tr
                        key={wf.id}
                        onClick={() => {
                          setSelectedWfId(wf.id);
                          setSelectedStageId(wf.stages[0]?.id || "");
                        }}
                        className={`cursor-pointer transition ${
                          active ? "bg-sky-50/70" : "hover:bg-slate-50"
                        }`}
                      >
                        <td className="py-3.5 px-4 font-mono text-slate-700">{wf.code}</td>
                        <td className="py-3.5 px-4 font-bold text-slate-900">{wf.nameAr}</td>
                        <td className="py-3.5 px-4 text-slate-600">{wf.nameEn}</td>
                        <td className="py-3.5 px-4">
                          {wf.isDefault ? (
                            <span className="px-2.5 py-0.5 rounded bg-sky-600 text-white font-bold text-[11px]">
                              افتراضي
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="py-3.5 px-4 font-bold">{wf.stages.length}</td>
                        <td className="py-3.5 px-4 font-bold">{wf._count?.services || 0}</td>
                        <td className="py-3.5 px-4">
                          <span className="px-2 py-0.5 rounded bg-[#1B8354] text-white font-bold text-[10px]">
                            نشط
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-left">
                          <span className="inline-flex items-center gap-1 px-3 py-1 rounded border border-slate-300 bg-white font-bold text-slate-700">
                            <Sliders className="w-3 h-3 text-[#1B8354]" />
                            إدارة المراحل والقواعد
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Selected Workflow Stages Table (Exact match to Worflow.png) */}
          {selectedWf && (
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="bg-[#F0F7F4] px-5 py-3.5 border-b border-emerald-100 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <h2 className="text-base font-extrabold text-[#146C43]">
                    مراحل مسار العمل المرتبة — {selectedWf.nameAr}
                  </h2>
                  <span className="px-2 py-0.5 rounded bg-[#182A36] text-white font-mono text-[11px]">
                    {selectedWf.code}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowNewStage((v) => !v)}
                  className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-[#1B8354] text-white font-bold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  إضافة مرحلة للمسار
                </button>
              </div>

              {showNewStage && (
                <form
                  onSubmit={handleAddStage}
                  className="p-4 bg-slate-50 border-b border-slate-200 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
                >
                  <div className="sm:col-span-3">
                    <label className="block font-bold text-slate-700 mb-1">اسم المرحلة *</label>
                    <input
                      required
                      value={newStage.nameAr}
                      onChange={(e) => setNewStage({ ...newStage, nameAr: e.target.value })}
                      placeholder="مثال: التحقق الآلي عبر WSO2"
                      className="w-full px-3 py-2 rounded border border-slate-300 bg-white"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-bold text-slate-700 mb-1">الرمز (Code)</label>
                    <input
                      dir="ltr"
                      value={newStage.code}
                      onChange={(e) => setNewStage({ ...newStage, code: e.target.value })}
                      placeholder="Wso2Check"
                      className="w-full px-3 py-2 rounded border border-slate-300 bg-white font-mono text-left"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-bold text-slate-700 mb-1">نوع الممثل</label>
                    <select
                      value={newStage.actorType}
                      onChange={(e) => setNewStage({ ...newStage, actorType: e.target.value })}
                      className="w-full px-2.5 py-2 rounded border border-slate-300 bg-white"
                    >
                      <option value="EMPLOYEE_GROUP">مجموعة موظفين</option>
                      <option value="APPLICANT">المستفيد</option>
                      <option value="WSO2">تكامل WSO2 آلي</option>
                    </select>
                  </div>
                  <div className="sm:col-span-3 flex flex-wrap gap-3 pb-1.5">
                    <label className="inline-flex items-center gap-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newStage.isStart}
                        onChange={(e) => setNewStage({ ...newStage, isStart: e.target.checked })}
                      />
                      <span>مرحلة بداية</span>
                    </label>
                    <label className="inline-flex items-center gap-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newStage.isEnd}
                        onChange={(e) => setNewStage({ ...newStage, isEnd: e.target.checked })}
                      />
                      <span>مرحلة نهاية</span>
                    </label>
                    <label className="inline-flex items-center gap-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newStage.allowApplicantCancel}
                        onChange={(e) =>
                          setNewStage({ ...newStage, allowApplicantCancel: e.target.checked })
                        }
                      />
                      <span>إلغاء المستفيد</span>
                    </label>
                  </div>
                  <div className="sm:col-span-2">
                    <button
                      type="submit"
                      className="w-full px-4 py-2 rounded bg-[#1B8354] text-white font-bold cursor-pointer"
                    >
                      إضافة المرحلة
                    </button>
                  </div>
                </form>
              )}

              <div className="overflow-x-auto">
                <table className="w-full text-right">
                  <thead className="bg-[#F4F6F5] border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="py-3 px-3 font-bold">الترتيب</th>
                      <th className="py-3 px-3 font-bold">المرحلة</th>
                      <th className="py-3 px-3 font-bold">نوع الممثل</th>
                      <th className="py-3 px-3 font-bold">الحالة المرتبطة</th>
                      <th className="py-3 px-3 font-bold">الخصائص</th>
                      <th className="py-3 px-3 font-bold">الانتقالات / الممثلين</th>
                      <th className="py-3 px-3 font-bold">الحالة</th>
                      <th className="py-3 px-3 font-bold text-left">الإجراءات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedWf.stages.map((st) => {
                      const active = st.id === selectedStageId;
                      return (
                        <tr
                          key={st.id}
                          onClick={() => setSelectedStageId(st.id)}
                          className={`cursor-pointer transition ${
                            active ? "bg-sky-50" : "hover:bg-slate-50"
                          }`}
                        >
                          <td className="py-3 px-3 font-bold">{st.order}</td>
                          <td className="py-3 px-3">
                            <span className="font-bold text-slate-900">{st.nameAr}</span>
                            <span className="mr-2 text-[11px] text-slate-400 font-mono">
                              {st.code}
                            </span>
                          </td>
                          <td className="py-3 px-3">
                            {st.actorType === "WSO2" ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-600 text-white text-[11px] font-bold">
                                <Cpu className="w-3 h-3" />
                                تكامل WSO2
                              </span>
                            ) : st.actorType === "APPLICANT" ? (
                              <span className="px-2 py-0.5 rounded bg-sky-500 text-white text-[11px] font-bold">
                                المستفيد
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded bg-cyan-600 text-white text-[11px] font-bold">
                                مجموعة موظفين
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3 text-slate-600">{st.statusName || "—"}</td>
                          <td className="py-3 px-3">
                            <div className="flex flex-wrap gap-1">
                              {st.isStart && (
                                <span className="px-2 py-0.5 rounded bg-blue-600 text-white text-[10px] font-bold">
                                  مرحلة بداية
                                </span>
                              )}
                              {st.allowApplicantCancel && (
                                <span className="px-2 py-0.5 rounded bg-amber-400 text-slate-900 text-[10px] font-bold">
                                  إلغاء المستفيد متاح
                                </span>
                              )}
                              {st.isEnd && (
                                <span className="px-2 py-0.5 rounded bg-slate-800 text-white text-[10px] font-bold">
                                  مرحلة نهاية
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-3 font-mono font-bold text-slate-700">
                            {st.actors.length} / {st.transitions.length}
                          </td>
                          <td className="py-3 px-3">
                            <span className="px-2 py-0.5 rounded bg-[#1B8354] text-white text-[10px] font-bold">
                              نشط
                            </span>
                          </td>
                          <td className="py-3 px-3 text-left">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedStageId(st.id);
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 bg-white font-bold text-slate-700 cursor-pointer"
                              >
                                <Sliders className="w-3 h-3 text-[#1B8354]" />
                                إدارة القواعد
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeleteStage(st.id);
                                }}
                                className="p-1 text-rose-500 hover:bg-rose-50 rounded cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Selected Stage Rules Panel (Exact match to bottom of Worflow.png) */}
          {selectedStage && selectedWf && (
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-5 py-4 bg-[#F8FAF9] border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-[#1B8354]" />
                  <h3 className="font-extrabold text-slate-900 text-sm">
                    قواعد المرحلة: {selectedStage.nameAr}
                  </h3>
                  <span className="px-2 py-0.5 rounded bg-cyan-600 text-white text-[10px] font-bold">
                    {selectedStage.actorType === "WSO2"
                      ? "تكامل WSO2"
                      : selectedStage.actorType === "APPLICANT"
                        ? "المستفيد"
                        : "مجموعة موظفين"}
                  </span>
                </div>

                <div className="flex items-center gap-4">
                  <button
                    onClick={() => setRulesTab("transitions")}
                    className={`pb-1 font-bold border-b-2 cursor-pointer ${
                      rulesTab === "transitions"
                        ? "border-[#1B8354] text-[#1B8354]"
                        : "border-transparent text-slate-500"
                    }`}
                  >
                    قواعد الإجراءات والانتقالات ({selectedStage.transitions.length})
                  </button>
                  <button
                    onClick={() => setRulesTab("actors")}
                    className={`pb-1 font-bold border-b-2 cursor-pointer flex items-center gap-1 ${
                      rulesTab === "actors"
                        ? "border-[#1B8354] text-[#1B8354]"
                        : "border-transparent text-slate-500"
                    }`}
                  >
                    <Users className="w-3.5 h-3.5" />
                    الممثلون والصلاحيات ({selectedStage.actors.length})
                  </button>
                </div>
              </div>

              <div className="p-5 space-y-4">
                {rulesTab === "transitions" ? (
                  <>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => setShowNewTrans((v) => !v)}
                        className="inline-flex items-center gap-1 px-4 py-2 rounded-lg bg-[#182A36] text-white font-bold cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        إضافة قاعدة انتقال
                      </button>
                    </div>

                    {showNewTrans && (
                      <form
                        onSubmit={handleAddTransition}
                        className="p-4 rounded-lg bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
                      >
                        <div className="sm:col-span-3">
                          <label className="block font-bold text-slate-700 mb-1">اسم الإجراء *</label>
                          <input
                            required
                            value={newTrans.actionNameAr}
                            onChange={(e) =>
                              setNewTrans({ ...newTrans, actionNameAr: e.target.value })
                            }
                            className="w-full px-3 py-2 rounded border border-slate-300 bg-white"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block font-bold text-slate-700 mb-1">لون الزر</label>
                          <select
                            value={newTrans.actionColor}
                            onChange={(e) =>
                              setNewTrans({ ...newTrans, actionColor: e.target.value })
                            }
                            className="w-full px-2 py-2 rounded border border-slate-300 bg-white"
                          >
                            <option value="green">أخضر (قبول)</option>
                            <option value="amber">أصفر (إرجاع)</option>
                            <option value="slate">رمادي (تعليق)</option>
                            <option value="red">أحمر (رفض)</option>
                            <option value="indigo">بنفسجي (تحويل)</option>
                          </select>
                        </div>
                        <div className="sm:col-span-3">
                          <label className="block font-bold text-slate-700 mb-1">
                            المرحلة التالية *
                          </label>
                          <select
                            required
                            value={newTrans.toStageCode}
                            onChange={(e) =>
                              setNewTrans({ ...newTrans, toStageCode: e.target.value })
                            }
                            className="w-full px-2 py-2 rounded border border-slate-300 bg-white"
                          >
                            <option value="">-- اختر المرحلة التالية --</option>
                            {selectedWf.stages.map((st) => (
                              <option key={st.code} value={st.code}>
                                {st.nameAr}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="sm:col-span-2 pb-2">
                          <label className="inline-flex items-center gap-1.5 cursor-pointer font-bold">
                            <input
                              type="checkbox"
                              checked={newTrans.requiresComment}
                              onChange={(e) =>
                                setNewTrans({ ...newTrans, requiresComment: e.target.checked })
                              }
                            />
                            <span>يتطلب تعليقاً</span>
                          </label>
                        </div>
                        <div className="sm:col-span-2">
                          <button
                            type="submit"
                            className="w-full px-4 py-2 rounded bg-[#1B8354] text-white font-bold cursor-pointer"
                          >
                            حفظ القاعدة
                          </button>
                        </div>
                      </form>
                    )}

                    <table className="w-full text-right border border-slate-200 rounded-lg overflow-hidden">
                      <thead className="bg-[#F4F6F5] border-b border-slate-200 text-slate-600">
                        <tr>
                          <th className="py-3 px-4 font-bold">الترتيب</th>
                          <th className="py-3 px-4 font-bold">الإجراء</th>
                          <th className="py-3 px-4 font-bold">المرحلة التالية</th>
                          <th className="py-3 px-4 font-bold">يتطلب تعليقاً للمستفيد</th>
                          <th className="py-3 px-4 font-bold">الحالة</th>
                          <th className="py-3 px-4 font-bold text-left">حذف</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {selectedStage.transitions.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="py-8 text-center text-slate-400">
                              لا توجد قواعد انتقال مضافة لهذه المرحلة.
                            </td>
                          </tr>
                        ) : (
                          selectedStage.transitions.map((tr) => (
                            <tr key={tr.id}>
                              <td className="py-3 px-4 font-bold">{tr.order}</td>
                              <td className="py-3 px-4">
                                <span
                                  className={`inline-block min-w-[140px] text-center px-4 py-1.5 rounded font-bold ${
                                    ACTION_COLOR_CLASS[tr.actionColor] || ACTION_COLOR_CLASS.green
                                  }`}
                                >
                                  {tr.actionNameAr}
                                </span>
                              </td>
                              <td className="py-3 px-4 font-bold text-slate-800">
                                {tr.toStageNameAr || tr.toStageCode}
                              </td>
                              <td className="py-3 px-4">
                                {tr.requiresComment ? (
                                  <span className="px-2.5 py-0.5 rounded bg-amber-300 text-slate-900 font-bold text-[11px]">
                                    يتطلب تعليقاً للمستفيد
                                  </span>
                                ) : (
                                  <span className="text-slate-400">-</span>
                                )}
                              </td>
                              <td className="py-3 px-4">
                                <span className="px-2 py-0.5 rounded bg-[#1B8354] text-white text-[10px] font-bold">
                                  نشط
                                </span>
                              </td>
                              <td className="py-3 px-4 text-left">
                                <button
                                  onClick={() => handleDeleteTransition(tr.id)}
                                  className="p-1.5 text-rose-500 hover:bg-rose-50 rounded cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </>
                ) : (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center gap-3">
                      <select
                        value={addGroupId}
                        onChange={(e) => setAddGroupId(e.target.value)}
                        className="px-3 py-2 rounded-lg border border-slate-300 bg-white min-w-[260px]"
                      >
                        <option value="">-- اختر مجموعة موظفين لمنحها صلاحية هذه المرحلة --</option>
                        {groups.map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.nameAr} ({g.code})
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={handleAddActor}
                        className="px-4 py-2 rounded-lg bg-[#1B8354] text-white font-bold cursor-pointer"
                      >
                        + ربط المجموعة بالمرحلة
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {selectedStage.actors.map((a) => (
                        <div
                          key={a.id}
                          className="p-3.5 rounded-lg border border-slate-200 flex items-center justify-between"
                        >
                          <div className="flex items-center gap-2">
                            <UserCheck className="w-4 h-4 text-[#1B8354]" />
                            <div>
                              <div className="font-bold text-slate-900">{a.group.nameAr}</div>
                              <div className="text-[11px] text-slate-400 font-mono">
                                {a.group.code}
                              </div>
                            </div>
                          </div>
                          <button
                            onClick={() => handleRemoveActor(a.id)}
                            className="p-1 text-rose-500 hover:bg-rose-50 rounded cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Dictionary Tabs: STAGE | ACTION | STATUS */
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <form
            onSubmit={handleAddDict}
            className="p-4 rounded-lg bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
          >
            <div className="sm:col-span-3">
              <label className="block font-bold text-slate-700 mb-1">الاسم بالعربية *</label>
              <input
                required
                value={newDict.nameAr}
                onChange={(e) => setNewDict({ ...newDict, nameAr: e.target.value })}
                className="w-full px-3 py-2 rounded border border-slate-300 bg-white"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block font-bold text-slate-700 mb-1">الاسم بالإنجليزية</label>
              <input
                dir="ltr"
                value={newDict.nameEn}
                onChange={(e) => setNewDict({ ...newDict, nameEn: e.target.value })}
                className="w-full px-3 py-2 rounded border border-slate-300 bg-white text-left"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-bold text-slate-700 mb-1">الرمز (Code)</label>
              <input
                dir="ltr"
                value={newDict.code}
                onChange={(e) => setNewDict({ ...newDict, code: e.target.value })}
                className="w-full px-3 py-2 rounded border border-slate-300 bg-white font-mono text-left"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-bold text-slate-700 mb-1">اللون</label>
              <select
                value={newDict.color}
                onChange={(e) => setNewDict({ ...newDict, color: e.target.value })}
                className="w-full px-2 py-2 rounded border border-slate-300 bg-white"
              >
                <option value="green">أخضر</option>
                <option value="amber">أصفر</option>
                <option value="slate">رمادي</option>
                <option value="red">أحمر</option>
                <option value="indigo">أزرق/بنفسجي</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                className="w-full px-4 py-2 rounded bg-[#1B8354] text-white font-bold cursor-pointer"
              >
                + إضافة للقاموس
              </button>
            </div>
          </form>

          <table className="w-full text-right border border-slate-200 rounded-lg overflow-hidden">
            <thead className="bg-[#F4F6F5] border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-3 px-4 font-bold">الرمز</th>
                <th className="py-3 px-4 font-bold">الاسم بالعربية</th>
                <th className="py-3 px-4 font-bold">الاسم بالإنجليزية</th>
                <th className="py-3 px-4 font-bold text-left">حذف</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {dictionaries
                .filter((d) => d.dictType === topTab)
                .map((d) => (
                  <tr key={d.id}>
                    <td className="py-3 px-4 font-mono">{d.code}</td>
                    <td className="py-3 px-4 font-bold">{d.nameAr}</td>
                    <td className="py-3 px-4 text-slate-500">{d.nameEn}</td>
                    <td className="py-3 px-4 text-left">
                      <button
                        onClick={() => handleDeleteDict(d.id)}
                        className="p-1 text-rose-500 hover:bg-rose-50 rounded cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
