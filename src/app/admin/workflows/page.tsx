"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  GitBranch,
  Plus,
  Trash2,
  ShieldCheck,
  BookOpen,
  Cpu,
  UserCheck,
  Users,
  ArrowLeft,
  CheckCircle2,
  X,
  MessageSquareWarning,
  Flag,
  PlayCircle,
  Copy,
  Pencil,
  Check,
} from "lucide-react";

import StageFormBuilder from "@/components/StageFormBuilder";
import StageNotificationsBuilder from "@/components/StageNotificationsBuilder";
import { isForwardWorkflowStage } from "@/lib/workflow-utils";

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
  stageFormSchema?: string;
  notifications?: string;
  beneficiaryStatus?: string;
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

const ACTOR_LABELS: Record<string, { label: string; cls: string }> = {
  EMPLOYEE_GROUP: { label: "موظفو الإدارة", cls: "bg-sky-50 text-sky-700 border-sky-200" },
  APPLICANT: { label: "المستفيد", cls: "bg-amber-50 text-amber-800 border-amber-200" },
  WSO2: { label: "تكامل WSO2 آلي", cls: "bg-indigo-50 text-indigo-700 border-indigo-200" },
};

export default function AdminWorkflowsPage() {
  const [viewMode, setViewMode] = useState<"designer" | "dictionaries">("designer");
  const [dictTab, setDictTab] = useState<"STAGE" | "ACTION" | "STATUS">("ACTION");

  const [workflows, setWorkflows] = useState<WorkflowItem[]>([]);
  const [dictionaries, setDictionaries] = useState<DictItem[]>([]);
  const [groups, setGroups] = useState<GroupItem[]>([]);
  const [selectedWfId, setSelectedWfId] = useState<string>("");
  const [selectedStageId, setSelectedStageId] = useState<string>("");
  const [loading, setLoading] = useState(true);

  // Add Workflow modal/panel
  const [showNewWf, setShowNewWf] = useState(false);
  const [newWf, setNewWf] = useState({ nameAr: "", description: "" });
  const [editingWfId, setEditingWfId] = useState<string | null>(null);
  const [editingWfName, setEditingWfName] = useState<string>("");

  // Clone Workflow panel
  const [showCloneWf, setShowCloneWf] = useState(false);
  const [cloning, setCloning] = useState(false);
  const [cloneForm, setCloneForm] = useState({
    sourceWorkflowId: "",
    nameAr: "",
    includeActors: true,
  });

  // Add Stage inline panel
  const [showNewStage, setShowNewStage] = useState(false);
  const [newStage, setNewStage] = useState({
    nameAr: "",
    actorType: "EMPLOYEE_GROUP",
    isStart: false,
    isEnd: false,
    allowApplicantCancel: false,
    wso2EndpointPath: "/api/mock-wso2/cr-verify",
  });

  // Add Transition inline panel
  const [showNewTrans, setShowNewTrans] = useState(false);
  const [newTrans, setNewTrans] = useState({
    actionCode: "APPROVE",
    actionNameAr: "قبول الطلب",
    actionColor: "green",
    toStageCode: "",
    requiresComment: false,
  });

  const [addGroupId, setAddGroupId] = useState("");
  const [newDict, setNewDict] = useState({ nameAr: "", color: "green" });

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
          targetWf.stages.find((s) => s.isStart) ||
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
    if (!newWf.nameAr.trim()) return;
    const res = await fetch("/api/workflows", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newWf),
    });
    if (res.ok) {
      const created = (await res.json()) as WorkflowItem;
      setNewWf({ nameAr: "", description: "" });
      setShowNewWf(false);
      await loadAll(created.id);
    }
  };

  const handleAddStage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedWf || !newStage.nameAr.trim()) return;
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
        nameAr: "",
        actorType: "EMPLOYEE_GROUP",
        isStart: false,
        isEnd: false,
        allowApplicantCancel: false,
        wso2EndpointPath: "/api/mock-wso2/cr-verify",
      });
      setShowNewStage(false);
      await loadAll(selectedWf.id, created.id);
    }
  };

  const handleRenameWorkflow = async (wf: WorkflowItem) => {
    const trimmed = editingWfName.trim();
    if (!trimmed) {
      setEditingWfId(null);
      return;
    }
    const res = await fetch(`/api/workflows/${wf.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nameAr: trimmed,
        nameEn: wf.nameEn || "",
        description: wf.description || "",
        isDefault: wf.isDefault,
        isActive: true,
      }),
    });
    if (!res.ok) {
      alert("تعذر تعديل مسمى مسار العمل.");
      return;
    }
    setEditingWfId(null);
    await loadAll(wf.id, selectedStageId);
  };

  const handleDeleteWorkflow = async (wf: WorkflowItem) => {
    if (wf.isDefault) {
      alert("لا يمكن حذف مسار العمل الافتراضي للنظام.");
      return;
    }
    const linked = wf._count?.services || 0;
    const msg =
      linked > 0
        ? `هل أنت متأكد من حذف مسار العمل "${wf.nameAr}"؟ (يوجد ${linked} خدمات مرتبطة به وسيتم فك ارتباطها تلقائياً)`
        : `هل أنت متأكد من حذف مسار العمل "${wf.nameAr}" نهائياً بجميع مراحله؟`;
    if (!confirm(msg)) return;
    const res = await fetch(`/api/workflows/${wf.id}`, { method: "DELETE" });
    if (!res.ok) {
      alert("تعذر حذف مسار العمل.");
      return;
    }
    const remaining = workflows.find((w) => w.id !== wf.id);
    await loadAll(remaining?.id);
  };

  const handleDeleteStage = async (stageId: string) => {
    if (!confirm("هل أنت متأكد من حذف هذه المرحلة من المسار؟")) return;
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
    if (!newDict.nameAr.trim()) return;
    await fetch("/api/workflows/dictionaries", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ dictType: dictTab, ...newDict }),
    });
    setNewDict({ nameAr: "", color: "green" });
    await loadAll(selectedWfId, selectedStageId);
  };

  const handleDeleteDict = async (id: string) => {
    await fetch(`/api/workflows/dictionaries?id=${id}`, { method: "DELETE" });
    await loadAll(selectedWfId, selectedStageId);
  };

  const handleCloneWorkflow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cloneForm.sourceWorkflowId || !cloneForm.nameAr.trim()) return;
    setCloning(true);
    try {
      const res = await fetch("/api/workflows/clone", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cloneForm),
      });
      if (!res.ok) {
        const err = await res.json();
        alert(err.error || "تعذر نسخ مسار العمل");
        return;
      }
      const created = (await res.json()) as WorkflowItem;
      setShowCloneWf(false);
      await loadAll(created.id, created.stages[0]?.id);
    } finally {
      setCloning(false);
    }
  };

  const openClonePanel = () => {
    const src = selectedWf || workflows[0];
    setCloneForm({
      sourceWorkflowId: src?.id || "",
      nameAr: src ? `نسخة من ${src.nameAr}` : "",
      includeActors: true,
    });
    setViewMode("designer");
    setShowNewWf(false);
    setShowCloneWf((v) => !v);
  };

  const availableGroupsToAdd = groups.filter(
    (g) => !selectedStage?.actors.some((a) => a.groupId === g.id)
  );

  return (
    <div className="space-y-5 text-xs">
      {/* Clean Simplified Header */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
            <GitBranch className="w-5 h-5 text-[#1B8354]" />
            مصمم مسارات العمل (Workflows)
          </h1>
          <p className="text-slate-500 mt-1">
            اختر مسار العمل، ثم اضغط على أي مرحلة لتحديد أزرار الإجراءات والموظفين المسؤولين عنها.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setViewMode((m) => (m === "designer" ? "dictionaries" : "designer"))
            }
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border font-bold cursor-pointer transition ${
              viewMode === "dictionaries"
                ? "bg-[#182A36] text-white border-[#182A36]"
                : "bg-white border-slate-300 text-slate-700 hover:border-[#1B8354]"
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            {viewMode === "dictionaries" ? "العودة لمصمم المسار" : "القواميس المرجعية"}
          </button>

          <Link
            href="/admin/permissions"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:border-[#1B8354] text-slate-700 font-bold"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-[#1B8354]" />
            المجموعات والصلاحيات
          </Link>

          <button
            type="button"
            disabled={workflows.length === 0}
            onClick={openClonePanel}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#1B8354] bg-white hover:bg-[#F0F7F4] text-[#1B8354] font-bold cursor-pointer disabled:opacity-40"
          >
            <Copy className="w-3.5 h-3.5" />
            نسخ مسار عمل
          </button>

          <button
            type="button"
            onClick={() => {
              setViewMode("designer");
              setShowCloneWf(false);
              setShowNewWf((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1B8354] hover:bg-[#146C43] text-white font-bold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            مسار عمل جديد
          </button>
        </div>
      </div>

      {/* Clone Existing Workflow Form */}
      {showCloneWf && (
        <form
          onSubmit={handleCloneWorkflow}
          className="bg-sky-50/70 border border-sky-200 rounded-xl p-4 space-y-3"
        >
          <div className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
            <Copy className="w-4 h-4 text-[#1B8354]" />
            نسخ مسار عمل موجود (بجميع مراحله وإجراءاته)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-4">
              <label className="block font-bold text-slate-700 mb-1">المسار المصدر *</label>
              <select
                required
                value={cloneForm.sourceWorkflowId}
                onChange={(e) => {
                  const src = workflows.find((w) => w.id === e.target.value);
                  setCloneForm((prev) => ({
                    ...prev,
                    sourceWorkflowId: e.target.value,
                    nameAr: src ? `نسخة من ${src.nameAr}` : prev.nameAr,
                  }));
                }}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-semibold"
              >
                {workflows.map((wf) => (
                  <option key={wf.id} value={wf.id}>
                    {wf.nameAr} ({wf.stages.length} مراحل)
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-4">
              <label className="block font-bold text-slate-700 mb-1">اسم المسار الجديد *</label>
              <input
                required
                value={cloneForm.nameAr}
                onChange={(e) => setCloneForm({ ...cloneForm, nameAr: e.target.value })}
                placeholder="مثال: مسار تراخيص المياه المعدل"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
              />
            </div>
            <div className="sm:col-span-4 flex items-center justify-between gap-2">
              <label className="inline-flex items-center gap-1.5 cursor-pointer font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={cloneForm.includeActors}
                  onChange={(e) =>
                    setCloneForm({ ...cloneForm, includeActors: e.target.checked })
                  }
                  className="accent-[#1B8354] w-4 h-4"
                />
                <span>نسخ الصلاحيات</span>
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowCloneWf(false)}
                  className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 font-semibold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={cloning}
                  className="px-4 py-2 rounded-lg bg-[#1B8354] hover:bg-[#146C43] text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {cloning ? "جاري النسخ..." : "تأكيد النسخ"}
                </button>
              </div>
            </div>
          </div>
        </form>
      )}

      {/* Add New Workflow Compact Form */}
      {showNewWf && (
        <form
          onSubmit={handleCreateWorkflow}
          className="bg-[#F0F7F4] border border-emerald-200 rounded-xl p-4 flex flex-wrap items-end gap-3"
        >
          <div className="flex-1 min-w-[220px]">
            <label className="block font-bold text-slate-700 mb-1">اسم مسار العمل الجديد *</label>
            <input
              required
              value={newWf.nameAr}
              onChange={(e) => setNewWf({ ...newWf, nameAr: e.target.value })}
              placeholder="مثال: مسار اعتماد التراخيص البيطرية"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
            />
          </div>
          <div className="flex-1 min-w-[220px]">
            <label className="block font-bold text-slate-700 mb-1">وصف مختصر (اختياري)</label>
            <input
              value={newWf.description}
              onChange={(e) => setNewWf({ ...newWf, description: e.target.value })}
              placeholder="شرح بسيط لغرض هذا المسار"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowNewWf(false)}
              className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 font-semibold cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-lg bg-[#1B8354] text-white font-bold cursor-pointer"
            >
              إنشاء المسار
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="h-64 bg-white rounded-xl border border-slate-200 animate-pulse" />
      ) : viewMode === "dictionaries" ? (
        /* Simplified Dictionaries View */
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
            {[
              { key: "ACTION", label: "قاموس الإجراءات" },
              { key: "STAGE", label: "قاموس المراحل" },
              { key: "STATUS", label: "قاموس الحالات" },
            ].map((t) => (
              <button
                key={t.key}
                onClick={() => setDictTab(t.key as typeof dictTab)}
                className={`px-4 py-1.5 rounded-lg font-bold cursor-pointer ${
                  dictTab === t.key
                    ? "bg-[#1B8354] text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleAddDict} className="flex flex-wrap items-end gap-3">
            <div className="flex-1 min-w-[200px]">
              <label className="block font-bold text-slate-700 mb-1">الاسم *</label>
              <input
                required
                value={newDict.nameAr}
                onChange={(e) => setNewDict({ ...newDict, nameAr: e.target.value })}
                placeholder="أدخل الاسم..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />
            </div>
            <div className="w-40">
              <label className="block font-bold text-slate-700 mb-1">اللون</label>
              <select
                value={newDict.color}
                onChange={(e) => setNewDict({ ...newDict, color: e.target.value })}
                className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white"
              >
                <option value="green">أخضر</option>
                <option value="amber">أصفر</option>
                <option value="slate">رمادي</option>
                <option value="red">أحمر</option>
                <option value="indigo">أزرق</option>
              </select>
            </div>
            <button
              type="submit"
              className="px-5 py-2 rounded-lg bg-[#1B8354] text-white font-bold cursor-pointer"
            >
              + إضافة
            </button>
          </form>

          <div className="flex flex-wrap gap-2 pt-2">
            {dictionaries
              .filter((d) => d.dictType === dictTab)
              .map((d) => (
                <div
                  key={d.id}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 font-semibold"
                >
                  <span>{d.nameAr}</span>
                  <button
                    onClick={() => handleDeleteDict(d.id)}
                    className="text-slate-400 hover:text-rose-600 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
          </div>
        </div>
      ) : (
        /* MAIN VISUAL WORKFLOW DESIGNER */
        <div className="space-y-5">
          {/* 1. Workflow Switcher Pills */}
          <div className="flex flex-wrap items-center gap-2">
            {workflows.map((wf) => {
              const active = wf.id === selectedWfId;
              const isEditing = editingWfId === wf.id;
              return (
                <div
                  key={wf.id}
                  onClick={() => {
                    if (isEditing) return;
                    setSelectedWfId(wf.id);
                    setSelectedStageId(wf.stages[0]?.id || "");
                  }}
                  className={`px-4 py-2.5 rounded-xl border text-right transition cursor-pointer flex items-center gap-2.5 ${
                    active
                      ? "bg-[#182A36] text-white border-[#182A36] shadow-xs"
                      : "bg-white text-slate-700 border-slate-200 hover:border-[#1B8354]"
                  }`}
                >
                  <GitBranch className={`w-4 h-4 shrink-0 ${active ? "text-[#4ADE80]" : "text-[#1B8354]"}`} />
                  {isEditing ? (
                    <div
                      className="flex items-center gap-1.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        autoFocus
                        value={editingWfName}
                        onChange={(e) => setEditingWfName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleRenameWorkflow(wf);
                          if (e.key === "Escape") setEditingWfId(null);
                        }}
                        className="px-2 py-1 rounded border border-emerald-400 bg-white text-slate-900 text-xs font-bold w-44 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleRenameWorkflow(wf)}
                        title="حفظ المسمى"
                        className="p-1 rounded bg-[#1B8354] hover:bg-[#146C43] text-white cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingWfId(null)}
                        title="إلغاء"
                        className="p-1 rounded bg-slate-200 hover:bg-slate-300 text-slate-700 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <div>
                        <div className="font-bold text-xs">{wf.nameAr}</div>
                        <div className={`text-[10px] ${active ? "text-slate-300" : "text-slate-400"}`}>
                          {wf.stages.length} مراحل • {wf._count?.services || 0} خدمات مرتبطة
                        </div>
                      </div>
                      <div className="flex items-center gap-0.5 mr-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingWfId(wf.id);
                            setEditingWfName(wf.nameAr);
                          }}
                          title="تعديل مسمى مسار العمل"
                          className={`p-1.5 rounded-lg transition cursor-pointer ${
                            active
                              ? "text-emerald-200 hover:bg-white/10 hover:text-white"
                              : "text-slate-500 hover:bg-slate-100 hover:text-[#1B8354]"
                          }`}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        {!wf.isDefault && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteWorkflow(wf);
                            }}
                            title="حذف مسار العمل"
                            className={`p-1.5 rounded-lg transition cursor-pointer ${
                              active
                                ? "text-rose-300 hover:bg-rose-500/20 hover:text-rose-200"
                                : "text-rose-500 hover:bg-rose-50"
                            }`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>

          {/* 2. Interactive Visual Flow Strip (Shows the entire journey in one glance) */}
          {selectedWf && selectedWf.stages.length > 0 && (
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <div className="text-[11px] font-bold text-slate-500 mb-3">
                نظرة سريعة على تسلسل المراحل (اضغط على أي مرحلة لتعديلها):
              </div>
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {(() => {
                  const forwardStages = selectedWf.stages.filter((st) =>
                    isForwardWorkflowStage(st)
                  );
                  return forwardStages.map((st, idx) => {
                    const active = st.id === selectedStageId;
                    return (
                      <React.Fragment key={st.id}>
                        <button
                          type="button"
                          onClick={() => setSelectedStageId(st.id)}
                          className={`shrink-0 px-3.5 py-2 rounded-lg border text-right transition cursor-pointer flex items-center gap-2 ${
                            active
                              ? "bg-[#F0F7F4] border-[#1B8354] ring-1 ring-[#1B8354] text-[#146C43]"
                              : st.isEnd
                                ? "bg-slate-50 border-slate-300 text-slate-700 hover:border-slate-400"
                                : "bg-white border-slate-200 text-slate-700 hover:border-[#1B8354]"
                          }`}
                        >
                          <span
                            className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                              active
                                ? "bg-[#1B8354] text-white"
                                : st.isEnd
                                  ? "bg-slate-700 text-white"
                                  : "bg-slate-200 text-slate-700"
                            }`}
                          >
                            {idx + 1}
                          </span>
                          <span className="font-bold whitespace-nowrap">{st.nameAr}</span>
                        </button>
                        {idx < forwardStages.length - 1 && (
                          <ArrowLeft className="w-4 h-4 text-slate-300 shrink-0" />
                        )}
                      </React.Fragment>
                    );
                  });
                })()}
              </div>
            </div>
          )}

          {/* 3. Master-Detail Split: Right = Stage Cards | Left = Selected Stage Inspector */}
          {selectedWf && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* RIGHT COLUMN (5 cols): Clean Stage Cards List */}
              <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 overflow-hidden">
                <div className="px-4 py-3.5 bg-[#F8FAF9] border-b border-slate-200 flex items-center justify-between">
                  <h2 className="font-extrabold text-slate-900 text-sm">
                    مراحل المسار ({selectedWf.stages.length})
                  </h2>
                  <button
                    type="button"
                    onClick={() => setShowNewStage((v) => !v)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#1B8354] hover:bg-[#146C43] text-white font-bold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    إضافة مرحلة
                  </button>
                </div>

                {/* Compact Inline Add Stage Form */}
                {showNewStage && (
                  <form
                    onSubmit={handleAddStage}
                    className="p-4 bg-[#F0F7F4] border-b border-emerald-200 space-y-3"
                  >
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">اسم المرحلة *</label>
                      <input
                        required
                        value={newStage.nameAr}
                        onChange={(e) => setNewStage({ ...newStage, nameAr: e.target.value })}
                        placeholder="مثال: مراجعة اللجنة الفنية"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">مين ينفذ هذه المرحلة؟</label>
                      <select
                        value={newStage.actorType}
                        onChange={(e) => setNewStage({ ...newStage, actorType: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-semibold"
                      >
                        <option value="EMPLOYEE_GROUP">موظفو الإدارة (مراجعة وقرار)</option>
                        <option value="APPLICANT">المستفيد (استكمال بيانات)</option>
                        <option value="WSO2">تكامل آلي عبر WSO2</option>
                      </select>
                    </div>
                    <div className="flex flex-wrap gap-3 text-[11px]">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={newStage.isStart}
                          onChange={(e) => setNewStage({ ...newStage, isStart: e.target.checked })}
                          className="accent-[#1B8354]"
                        />
                        <span>مرحلة بداية</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={newStage.isEnd}
                          onChange={(e) => setNewStage({ ...newStage, isEnd: e.target.checked })}
                          className="accent-[#1B8354]"
                        />
                        <span>مرحلة نهاية (إغلاق)</span>
                      </label>
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowNewStage(false)}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 font-semibold cursor-pointer"
                      >
                        إلغاء
                      </button>
                      <button
                        type="submit"
                        className="px-4 py-1.5 rounded-lg bg-[#1B8354] text-white font-bold cursor-pointer"
                      >
                        حفظ المرحلة
                      </button>
                    </div>
                  </form>
                )}

                {/* Vertical Cards */}
                <div className="divide-y divide-slate-100">
                  {selectedWf.stages.map((st, idx) => {
                    const active = st.id === selectedStageId;
                    const actorMeta = ACTOR_LABELS[st.actorType] || ACTOR_LABELS.EMPLOYEE_GROUP;
                    return (
                      <div
                        key={st.id}
                        onClick={() => setSelectedStageId(st.id)}
                        className={`p-4 cursor-pointer transition flex items-start justify-between gap-3 ${
                          active
                            ? "bg-[#F0F7F4] border-r-4 border-r-[#1B8354]"
                            : "hover:bg-slate-50"
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <span
                            className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs shrink-0 mt-0.5 ${
                              active
                                ? "bg-[#1B8354] text-white"
                                : st.isEnd
                                  ? "bg-slate-800 text-white"
                                  : "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {idx + 1}
                          </span>
                          <div className="space-y-1.5">
                            <div className="font-bold text-slate-900 text-sm leading-snug">
                              {st.nameAr}
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${actorMeta.cls}`}
                              >
                                {actorMeta.label}
                              </span>
                              {st.isStart && (
                                <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 text-[10px] font-bold">
                                  <PlayCircle className="w-3 h-3" />
                                  بداية
                                </span>
                              )}
                              {st.isEnd && (
                                <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-slate-800 text-white text-[10px] font-bold">
                                  <Flag className="w-3 h-3" />
                                  نهاية
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="text-left shrink-0 space-y-1">
                          <div className="text-[11px] font-bold text-[#1B8354]">
                            {st.transitions.length} إجراءات
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {st.actors.length} مجموعات
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* LEFT COLUMN (7 cols): Crystal-Clear Selected Stage Inspector */}
              <div className="lg:col-span-7 space-y-5">
                {selectedStage ? (
                  <>
                    {/* Stage Title Header */}
                    <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="text-[11px] text-slate-400 font-semibold">
                            إعدادات المرحلة رقم {selectedStage.order}
                          </div>
                          <h2 className="text-lg font-extrabold text-slate-900 mt-0.5">
                            {selectedStage.nameAr}
                          </h2>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteStage(selectedStage.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 font-bold cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          حذف المرحلة
                        </button>
                      </div>

                      <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="text-xs font-bold text-slate-700">
                            الحالة الظاهرة للمستفيد الخارجي في هذه المرحلة
                          </div>
                          <div className="text-[11px] text-slate-500">
                            يرى المستفيد هذه الحالة الموحّدة فقط دون الاطلاع على المراحل الداخلية.
                          </div>
                        </div>
                        <select
                          value={
                            selectedStage.beneficiaryStatus ||
                            (selectedStage.isEnd
                              ? "COMPLETED"
                              : selectedStage.actorType === "BENEFICIARY"
                                ? "RETURNED_TO_BENEFICIARY"
                                : "UNDER_REVIEW")
                          }
                          onChange={async (e) => {
                            const nextVal = e.target.value;
                            await fetch("/api/workflows/stages", {
                              method: "PUT",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                id: selectedStage.id,
                                beneficiaryStatus: nextVal,
                              }),
                            });
                            await loadAll(selectedWf.id, selectedStage.id);
                          }}
                          className="px-3 py-1.5 rounded-lg border border-emerald-300 bg-[#F0F7F4] text-[#146C43] text-xs font-bold cursor-pointer"
                        >
                          <option value="UNDER_REVIEW">تحت الإجراء</option>
                          <option value="RETURNED_TO_BENEFICIARY">تم إرجاع الطلب للمستفيد</option>
                          <option value="AWAITING_PAYMENT">بانتظار الدفع</option>
                          <option value="COMPLETED">الطلب مكتمل</option>
                        </select>
                      </div>
                    </div>

                    {/* Section 1: Stage Actions / Transitions (Visual Rules) */}
                    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                      <div className="px-5 py-3.5 bg-[#F8FAF9] border-b border-slate-200 flex items-center justify-between">
                        <div>
                          <h3 className="font-extrabold text-slate-900 text-sm">
                            1. الإجراءات المتاحة في هذه المرحلة
                          </h3>
                          <p className="text-[11px] text-slate-500">
                            ما هي الأزرار التي ستظهر للموظف هنا وإلى أي مرحلة ينتقل الطلب بعدها؟
                          </p>
                        </div>
                        {!selectedStage.isEnd && (
                          <button
                            type="button"
                            onClick={() => setShowNewTrans((v) => !v)}
                            className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-[#182A36] hover:bg-slate-800 text-white font-bold cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            إضافة إجراء
                          </button>
                        )}
                      </div>

                      {showNewTrans && (
                        <form
                          onSubmit={handleAddTransition}
                          className="p-4 bg-slate-50 border-b border-slate-200 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
                        >
                          <div className="sm:col-span-4">
                            <label className="block font-bold text-slate-700 mb-1">نص الزر *</label>
                            <input
                              required
                              value={newTrans.actionNameAr}
                              onChange={(e) =>
                                setNewTrans({ ...newTrans, actionNameAr: e.target.value })
                              }
                              placeholder="مثال: قبول الطلب"
                              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                            />
                          </div>
                          <div className="sm:col-span-3">
                            <label className="block font-bold text-slate-700 mb-1">لون الزر</label>
                            <select
                              value={newTrans.actionColor}
                              onChange={(e) =>
                                setNewTrans({ ...newTrans, actionColor: e.target.value })
                              }
                              className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white"
                            >
                              <option value="green">أخضر (موافقة)</option>
                              <option value="amber">أصفر (إرجاع)</option>
                              <option value="slate">رمادي (تعليق)</option>
                              <option value="red">أحمر (رفض)</option>
                              <option value="indigo">أزرق (تحويل)</option>
                            </select>
                          </div>
                          <div className="sm:col-span-5">
                            <label className="block font-bold text-slate-700 mb-1">
                              ينتقل الطلب إلى المرحلة *
                            </label>
                            <select
                              required
                              value={newTrans.toStageCode}
                              onChange={(e) =>
                                setNewTrans({ ...newTrans, toStageCode: e.target.value })
                              }
                              className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white"
                            >
                              <option value="">-- اختر المرحلة التالية --</option>
                              {selectedWf.stages.map((st) => (
                                <option key={st.code} value={st.code}>
                                  {st.nameAr}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="sm:col-span-8">
                            <label className="inline-flex items-center gap-2 cursor-pointer font-bold text-slate-700">
                              <input
                                type="checkbox"
                                checked={newTrans.requiresComment}
                                onChange={(e) =>
                                  setNewTrans({ ...newTrans, requiresComment: e.target.checked })
                                }
                                className="accent-[#1B8354] w-4 h-4"
                              />
                              <span>إلزام الموظف بكتابة تعليق / سبب للمستفيد عند الضغط على هذا الزر</span>
                            </label>
                          </div>
                          <div className="sm:col-span-4 flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setShowNewTrans(false)}
                              className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold cursor-pointer"
                            >
                              إلغاء
                            </button>
                            <button
                              type="submit"
                              className="px-4 py-1.5 rounded-lg bg-[#1B8354] text-white font-bold cursor-pointer"
                            >
                              حفظ الإجراء
                            </button>
                          </div>
                        </form>
                      )}

                      <div className="p-4 space-y-2.5">
                        {selectedStage.isEnd ? (
                          <div className="p-4 rounded-lg bg-slate-50 text-slate-500 text-center flex items-center justify-center gap-2">
                            <CheckCircle2 className="w-4 h-4 text-[#1B8354]" />
                            هذه مرحلة نهاية (يُغلق الطلب عند الوصول إليها).
                          </div>
                        ) : selectedStage.transitions.length === 0 ? (
                          <div className="p-6 rounded-lg border border-dashed border-slate-300 text-center text-slate-400">
                            لا توجد إجراءات مضافة لهذه المرحلة بعد. اضغط «إضافة إجراء» بالأعلى.
                          </div>
                        ) : (
                          selectedStage.transitions.map((tr) => (
                            <div
                              key={tr.id}
                              className="p-3.5 rounded-xl border border-slate-200 hover:border-slate-300 bg-white flex flex-wrap items-center justify-between gap-3"
                            >
                              <div className="flex flex-wrap items-center gap-3">
                                <span
                                  className={`inline-block min-w-[130px] text-center px-3.5 py-1.5 rounded-lg font-bold ${
                                    ACTION_COLOR_CLASS[tr.actionColor] || ACTION_COLOR_CLASS.green
                                  }`}
                                >
                                  {tr.actionNameAr}
                                </span>
                                <ArrowLeft className="w-4 h-4 text-slate-400" />
                                <div>
                                  <div className="text-[10px] text-slate-400">ينتقل الطلب إلى:</div>
                                  <div className="font-bold text-slate-900">
                                    {tr.toStageNameAr || tr.toStageCode}
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-2.5">
                                {tr.requiresComment && (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-bold">
                                    <MessageSquareWarning className="w-3.5 h-3.5" />
                                    يتطلب تعليقاً
                                  </span>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleDeleteTransition(tr.id)}
                                  className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                                  title="حذف الإجراء"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>

                    {/* Section 2: Authorized Employee Groups (Inline Chips) */}
                    {selectedStage.actorType === "EMPLOYEE_GROUP" && (
                      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                        <div className="px-5 py-3.5 bg-[#F8FAF9] border-b border-slate-200">
                          <h3 className="font-extrabold text-slate-900 text-sm flex items-center gap-1.5">
                            <Users className="w-4 h-4 text-[#1B8354]" />
                            2. المجموعات المخوّلة بمعالجة هذه المرحلة
                          </h3>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            اختر مجموعات الموظفين التي سيظهر لها الطلب في «الوارد» بهذه المرحلة.
                          </p>
                        </div>

                        <div className="p-4 space-y-4">
                          <div className="flex flex-wrap gap-2">
                            {selectedStage.actors.length === 0 ? (
                              <span className="text-slate-400">
                                لم يتم تحديد مجموعات موظفين بعد.
                              </span>
                            ) : (
                              selectedStage.actors.map((a) => (
                                <span
                                  key={a.id}
                                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#F0F7F4] border border-emerald-200 text-[#146C43] font-bold"
                                >
                                  <UserCheck className="w-3.5 h-3.5" />
                                  <span>{a.group.nameAr}</span>
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveActor(a.id)}
                                    className="text-emerald-700/60 hover:text-rose-600 cursor-pointer"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </span>
                              ))
                            )}
                          </div>

                          {availableGroupsToAdd.length > 0 && (
                            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                              <select
                                value={addGroupId}
                                onChange={(e) => setAddGroupId(e.target.value)}
                                className="flex-1 min-w-[200px] px-3 py-2 rounded-lg border border-slate-300 bg-white"
                              >
                                <option value="">+ اختر مجموعة لإضافتها لهذه المرحلة...</option>
                                {availableGroupsToAdd.map((g) => (
                                  <option key={g.id} value={g.id}>
                                    {g.nameAr}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                disabled={!addGroupId}
                                onClick={handleAddActor}
                                className="px-4 py-2 rounded-lg bg-[#1B8354] hover:bg-[#146C43] text-white font-bold disabled:opacity-40 cursor-pointer"
                              >
                                إضافة
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Section 3: Stage-Bound Employee Form Designer */}
                    {selectedStage.actorType === "EMPLOYEE_GROUP" && !selectedStage.isEnd && (
                      <StageFormBuilder
                        stageId={selectedStage.id}
                        stageName={selectedStage.nameAr}
                        initialSchemaJson={selectedStage.stageFormSchema}
                        groups={groups}
                        onSaved={() => loadAll(selectedWf.id, selectedStage.id)}
                      />
                    )}

                    {/* Section 4: Dynamic Stage Notifications (SMS / Email / In-App) */}
                    <StageNotificationsBuilder
                      stageId={selectedStage.id}
                      stageName={selectedStage.nameAr}
                      initialNotificationsJson={selectedStage.notifications}
                      onSaved={() => loadAll(selectedWf.id, selectedStage.id)}
                    />

                    {selectedStage.actorType === "WSO2" && (
                      <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-4 flex items-center gap-3 text-indigo-900">
                        <Cpu className="w-5 h-5 text-indigo-600 shrink-0" />
                        <div>
                          <div className="font-bold">مرحلة تكامل آلي عبر WSO2</div>
                          <div className="text-[11px] text-indigo-700 mt-0.5">
                            تُنفذ هذه المرحلة تلقائياً بدون تدخل موظف عبر بوابة WSO2 (
                            <span className="font-mono">
                              {selectedStage.wso2EndpointPath || "/api/mock-wso2/cr-verify"}
                            </span>
                            ).
                          </div>
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-slate-400">
                    اختر مرحلة من القائمة على اليمين لعرض وتعديل قواعدها.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
