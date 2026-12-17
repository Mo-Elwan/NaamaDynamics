"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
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
  ChevronRight,
  ChevronLeft,
  Eye,
  EyeOff,
  ClipboardList,
  BellRing,
  SlidersHorizontal,
  Layers,
  Save,
} from "lucide-react";

import StageFormBuilder from "@/components/StageFormBuilder";
import StageNotificationsBuilder from "@/components/StageNotificationsBuilder";
import { WorkflowVisualFlowchart } from "@/components/WorkflowVisualFlowchart";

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
  allowedGroupIds?: string | string[];
  isActive: boolean;
}

function parseAllowedGroupIds(raw?: string | string[] | null): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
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
  BENEFICIARY: { label: "المستفيد", cls: "bg-amber-50 text-amber-800 border-amber-200" },
  APPLICANT: { label: "المستفيد", cls: "bg-amber-50 text-amber-800 border-amber-200" },
  SYSTEM: { label: "النظام", cls: "bg-slate-100 text-slate-700 border-slate-300" },
  WSO2: { label: "تكامل WSO2 آلي", cls: "bg-indigo-50 text-indigo-700 border-indigo-200" },
};

export default function AdminWorkflowsPage() {
  const [viewMode, setViewMode] = useState<"designer" | "dictionaries">("designer");
  const [dictTab, setDictTab] = useState<"STAGE" | "ACTION" | "STATUS">("ACTION");
  const [showFlowchart, setShowFlowchart] = useState(true);
  const [stageTab, setStageTab] = useState<
    "basic" | "transitions" | "actors" | "form" | "notifications"
  >("transitions");
  const [savingStageBasic, setSavingStageBasic] = useState(false);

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
    allowedGroupIds: [] as string[],
  });

  // Edit Existing Transition inline panel
  const [editingTransId, setEditingTransId] = useState<string | null>(null);
  const [editTransForm, setEditTransForm] = useState({
    actionCode: "APPROVE",
    actionNameAr: "",
    actionColor: "green",
    toStageCode: "",
    requiresComment: false,
    allowedGroupIds: [] as string[],
  });

  const [addGroupId, setAddGroupId] = useState("");
  const [newDict, setNewDict] = useState({ nameAr: "", color: "green" });

  const loadAll = useCallback(
    async (keepWfId?: string, keepStageId?: string, silent = false) => {
      if (!silent) setLoading(true);
      try {
        const [wfRes, grpRes] = await Promise.all([
          fetch("/api/workflows", { cache: "no-store" }),
          fetch("/api/groups", { cache: "no-store" }),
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
        if (!silent) setLoading(false);
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    },
    []
  );

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const selectedWf = workflows.find((w) => w.id === selectedWfId);
  const selectedStage = selectedWf?.stages.find((s) => s.id === selectedStageId);

  const [stageBasicForm, setStageBasicForm] = useState({
    nameAr: "",
    actorType: "EMPLOYEE_GROUP",
    beneficiaryStatus: "UNDER_REVIEW",
    isStart: false,
    isEnd: false,
    allowApplicantCancel: false,
  });

  useEffect(() => {
    setEditingTransId(null);
    setShowNewTrans(false);
    if (!selectedStage) return;
    setStageBasicForm({
      nameAr: selectedStage.nameAr || "",
      actorType: selectedStage.actorType || "EMPLOYEE_GROUP",
      beneficiaryStatus:
        selectedStage.beneficiaryStatus ||
        (selectedStage.isEnd
          ? "COMPLETED"
          : selectedStage.actorType === "BENEFICIARY"
            ? "RETURNED_TO_BENEFICIARY"
            : "UNDER_REVIEW"),
      isStart: Boolean(selectedStage.isStart),
      isEnd: Boolean(selectedStage.isEnd),
      allowApplicantCancel: Boolean(selectedStage.allowApplicantCancel),
    });
  }, [selectedStage]);

  // Live reactive stages fed to WorkflowVisualFlowchart so stage/action edits reflect instantaneously
  const liveFlowchartStages = useMemo(() => {
    if (!selectedWf) return [];
    return selectedWf.stages.map((st) => {
      if (st.id !== selectedStageId) return st;

      let liveTransitions = st.transitions.map((tr) => {
        if (tr.id !== editingTransId) return tr;
        const target = selectedWf.stages.find(
          (s) => s.code === editTransForm.toStageCode
        );
        return {
          ...tr,
          actionCode: editTransForm.actionCode,
          actionNameAr: editTransForm.actionNameAr || tr.actionNameAr,
          actionColor: editTransForm.actionColor,
          toStageCode: editTransForm.toStageCode || tr.toStageCode,
          toStageNameAr: target?.nameAr || editTransForm.toStageCode,
          requiresComment: editTransForm.requiresComment,
        };
      });

      if (showNewTrans && newTrans.toStageCode) {
        const target = selectedWf.stages.find(
          (s) => s.code === newTrans.toStageCode
        );
        liveTransitions = [
          ...liveTransitions,
          {
            id: "__draft_new_transition__",
            order: liveTransitions.length + 1,
            actionCode: newTrans.actionCode,
            actionNameAr: newTrans.actionNameAr || "إجراء جديد",
            actionColor: newTrans.actionColor,
            toStageCode: newTrans.toStageCode,
            toStageNameAr: target?.nameAr || newTrans.toStageCode,
            requiresComment: newTrans.requiresComment,
            isActive: true,
          },
        ];
      }

      return {
        ...st,
        nameAr: stageBasicForm.nameAr.trim() || st.nameAr,
        actorType: stageBasicForm.actorType || st.actorType,
        beneficiaryStatus: stageBasicForm.beneficiaryStatus || st.beneficiaryStatus,
        isStart: stageBasicForm.isStart,
        isEnd: stageBasicForm.isEnd,
        transitions: liveTransitions,
      };
    });
  }, [
    selectedWf,
    selectedStageId,
    stageBasicForm,
    editingTransId,
    editTransForm,
    showNewTrans,
    newTrans,
  ]);

  const handleSaveStageBasic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStage || !selectedWf) return;
    setSavingStageBasic(true);
    try {
      const res = await fetch("/api/workflows/stages", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: selectedStage.id,
          nameAr: stageBasicForm.nameAr.trim() || selectedStage.nameAr,
          actorType: stageBasicForm.actorType,
          beneficiaryStatus: stageBasicForm.beneficiaryStatus,
          isStart: stageBasicForm.isStart,
          isEnd: stageBasicForm.isEnd,
          allowApplicantCancel: stageBasicForm.allowApplicantCancel,
        }),
      });
      if (res.ok) {
        await loadAll(selectedWf.id, selectedStage.id, true);
      }
    } finally {
      setSavingStageBasic(false);
    }
  };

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
      await loadAll(created.id, undefined, true);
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
      await loadAll(selectedWf.id, created.id, true);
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
    await loadAll(wf.id, selectedStageId, true);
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
    await loadAll(remaining?.id, undefined, true);
  };

  const handleDeleteStage = async (stageId: string) => {
    if (!confirm("هل أنت متأكد من حذف هذه المرحلة من المسار؟")) return;
    await fetch(`/api/workflows/stages?id=${stageId}`, { method: "DELETE" });
    await loadAll(selectedWfId, undefined, true);
  };

  const deriveActionCodeFromColor = (color: string, fallback = "APPROVE") => {
    if (color === "amber") return "RETURN";
    if (color === "red" || color === "rose") return "REJECT";
    if (color === "slate") return "HOLD";
    if (color === "indigo") return "TRANSFER";
    if (color === "green") return "APPROVE";
    return fallback;
  };

  const handleAddTransition = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStage || !selectedWf) return;
    const target = selectedWf.stages.find((s) => s.code === newTrans.toStageCode);
    const actionCode = deriveActionCodeFromColor(
      newTrans.actionColor,
      newTrans.actionCode
    );
    await fetch("/api/workflows/transitions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fromStageId: selectedStage.id,
        ...newTrans,
        actionCode,
        toStageNameAr: target?.nameAr || newTrans.toStageCode,
      }),
    });
    setShowNewTrans(false);
    setNewTrans({
      actionCode: "APPROVE",
      actionNameAr: "قبول الطلب",
      actionColor: "green",
      toStageCode: "",
      requiresComment: false,
      allowedGroupIds: [],
    });
    await loadAll(selectedWf.id, selectedStage.id, true);
  };

  const handleStartEditTransition = (tr: TransitionItem) => {
    setShowNewTrans(false);
    setEditingTransId(tr.id);
    setEditTransForm({
      actionCode: tr.actionCode || "APPROVE",
      actionNameAr: tr.actionNameAr || "",
      actionColor: tr.actionColor || "green",
      toStageCode: tr.toStageCode || "",
      requiresComment: Boolean(tr.requiresComment),
      allowedGroupIds: parseAllowedGroupIds(tr.allowedGroupIds),
    });
  };

  const handleSaveEditTransition = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTransId || !selectedStage || !selectedWf) return;
    const target = selectedWf.stages.find(
      (s) => s.code === editTransForm.toStageCode
    );
    const actionCode = deriveActionCodeFromColor(
      editTransForm.actionColor,
      editTransForm.actionCode
    );
    const res = await fetch("/api/workflows/transitions", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: editingTransId,
        actionCode,
        actionNameAr: editTransForm.actionNameAr.trim(),
        actionColor: editTransForm.actionColor,
        toStageCode: editTransForm.toStageCode,
        toStageNameAr: target?.nameAr || editTransForm.toStageCode,
        requiresComment: editTransForm.requiresComment,
        allowedGroupIds: editTransForm.allowedGroupIds,
        isActive: true,
      }),
    });
    if (res.ok) {
      setEditingTransId(null);
      await loadAll(selectedWf.id, selectedStage.id, true);
    }
  };

  const handleDeleteTransition = async (id: string) => {
    if (editingTransId === id) setEditingTransId(null);
    await fetch(`/api/workflows/transitions?id=${id}`, { method: "DELETE" });
    await loadAll(selectedWfId, selectedStageId, true);
  };

  const handleAddActor = async () => {
    if (!selectedStage || !addGroupId) return;
    await fetch("/api/workflows/actors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stageId: selectedStage.id, groupId: addGroupId }),
    });
    setAddGroupId("");
    await loadAll(selectedWfId, selectedStageId, true);
  };

  const handleRemoveActor = async (actorId: string) => {
    await fetch(`/api/workflows/actors?id=${actorId}`, { method: "DELETE" });
    await loadAll(selectedWfId, selectedStageId, true);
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
    await loadAll(selectedWfId, selectedStageId, true);
  };

  const handleDeleteDict = async (id: string) => {
    await fetch(`/api/workflows/dictionaries?id=${id}`, { method: "DELETE" });
    await loadAll(selectedWfId, selectedStageId, true);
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

  const selectedStageIndex = selectedWf
    ? selectedWf.stages.findIndex((s) => s.id === selectedStageId)
    : -1;

  const parseCount = (jsonStr?: string) => {
    try {
      const arr = JSON.parse(jsonStr || "[]");
      return Array.isArray(arr) ? arr.length : 0;
    } catch {
      return 0;
    }
  };

  return (
    <div className="space-y-4 text-xs">
      {/* 1. Unified Compact Header + Workflow Selector */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#F0F7F4] text-[#1B8354] flex items-center justify-center shrink-0">
              <GitBranch className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold text-slate-900">
                مصمم مسارات العمل (Workflows)
              </h1>
              <p className="text-[11px] text-slate-500">
                إدارة مسارات المعالجة، المراحل، الإجراءات، النماذج، والإشعارات التلقائية.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowFlowchart((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:border-[#1B8354] text-slate-700 font-bold cursor-pointer"
            >
              {showFlowchart ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              {showFlowchart ? "إخفاء المخطط" : "إظهار المخطط"}
            </button>

            <button
              type="button"
              onClick={() =>
                setViewMode((m) => (m === "designer" ? "dictionaries" : "designer"))
              }
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border font-bold cursor-pointer transition ${
                viewMode === "dictionaries"
                  ? "bg-[#182A36] text-white border-[#182A36]"
                  : "bg-white border-slate-300 text-slate-700 hover:border-[#1B8354]"
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              {viewMode === "dictionaries" ? "العودة لمصمم المسار" : "القواميس"}
            </button>

            <button
              type="button"
              disabled={workflows.length === 0}
              onClick={openClonePanel}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#1B8354] bg-white hover:bg-[#F0F7F4] text-[#1B8354] font-bold cursor-pointer disabled:opacity-40"
            >
              <Copy className="w-3.5 h-3.5" />
              نسخ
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
              مسار جديد
            </button>
          </div>
        </div>

        {/* Workflow Selector Dropdown + Rename / Delete */}
        {viewMode === "designer" && selectedWf && (
          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[260px]">
              <span className="font-bold text-slate-600">المسار الحالي:</span>
              {editingWfId === selectedWf.id ? (
                <div className="flex items-center gap-1.5">
                  <input
                    autoFocus
                    value={editingWfName}
                    onChange={(e) => setEditingWfName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleRenameWorkflow(selectedWf);
                      if (e.key === "Escape") setEditingWfId(null);
                    }}
                    className="px-3 py-1.5 rounded-lg border border-emerald-400 bg-white text-slate-900 font-bold w-64 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleRenameWorkflow(selectedWf)}
                    className="p-1.5 rounded-lg bg-[#1B8354] text-white cursor-pointer"
                    title="حفظ المسمى"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingWfId(null)}
                    className="p-1.5 rounded-lg bg-slate-200 text-slate-700 cursor-pointer"
                    title="إلغاء"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <>
                  <select
                    value={selectedWfId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setSelectedWfId(nextId);
                      const nextWf = workflows.find((w) => w.id === nextId);
                      setSelectedStageId(nextWf?.stages[0]?.id || "");
                    }}
                    className="min-w-[260px] max-w-md px-3 py-2 rounded-lg border border-slate-300 bg-[#F8FAF9] font-extrabold text-slate-900 cursor-pointer focus:outline-none focus:border-[#1B8354]"
                  >
                    {workflows.map((wf) => (
                      <option key={wf.id} value={wf.id}>
                        {wf.nameAr} ({wf.stages.length} مراحل • {wf._count?.services || 0} خدمات)
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingWfId(selectedWf.id);
                      setEditingWfName(selectedWf.nameAr);
                    }}
                    title="تعديل مسمى المسار"
                    className="p-2 rounded-lg border border-slate-200 hover:border-[#1B8354] text-slate-600 hover:text-[#1B8354] cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  {!selectedWf.isDefault && (
                    <button
                      type="button"
                      onClick={() => handleDeleteWorkflow(selectedWf)}
                      title="حذف مسار العمل"
                      className="p-2 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </>
              )}
            </div>

            <Link
              href="/admin/permissions"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#1B8354]" />
              إدارة المجموعات والصلاحيات
            </Link>
          </div>
        )}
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
        /* COMBINED WORKFLOW DESIGNER */
        <div className="space-y-4">
          {/* Quick Stats Strip */}
          {selectedWf && (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {[
                {
                  label: "مراحل المسار",
                  value: selectedWf.stages.length,
                  cls: "text-[#1B8354] bg-[#F0F7F4] border-emerald-200",
                },
                {
                  label: "إجمالي الإجراءات",
                  value: selectedWf.stages.reduce((acc, s) => acc + s.transitions.length, 0),
                  cls: "text-sky-700 bg-sky-50 border-sky-200",
                },
                {
                  label: "مجموعات مشاركة",
                  value: new Set(selectedWf.stages.flatMap((s) => s.actors.map((a) => a.groupId))).size,
                  cls: "text-indigo-700 bg-indigo-50 border-indigo-200",
                },
                {
                  label: "مراحل النهاية",
                  value: selectedWf.stages.filter((s) => s.isEnd).length,
                  cls: "text-slate-800 bg-slate-100 border-slate-200",
                },
                {
                  label: "الخدمات المرتبطة",
                  value: selectedWf._count?.services || 0,
                  cls: "text-amber-800 bg-amber-50 border-amber-200",
                },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className={`px-4 py-2.5 rounded-xl border flex items-center justify-between ${stat.cls}`}
                >
                  <span className="font-bold text-[11px]">{stat.label}</span>
                  <span className="text-base font-extrabold font-mono">{stat.value}</span>
                </div>
              ))}
            </div>
          )}

          {/* Interactive Visual Flowchart (Collapsible) */}
          {showFlowchart && selectedWf && liveFlowchartStages.length > 0 && (
            <WorkflowVisualFlowchart
              stages={liveFlowchartStages}
              selectedStageId={selectedStageId}
              onSelectStage={setSelectedStageId}
            />
          )}

          {/* Master-Detail Split: Right = Stages List | Left = 5-Tab Stage Inspector */}
          {selectedWf && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* RIGHT COLUMN (4 cols): Compact Stages List */}
              <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 overflow-hidden">
                <div className="px-4 py-3 bg-[#F8FAF9] border-b border-slate-200 flex items-center justify-between">
                  <h2 className="font-extrabold text-slate-900 text-sm flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-[#1B8354]" />
                    مراحل المسار ({selectedWf.stages.length})
                  </h2>
                  <button
                    type="button"
                    onClick={() => setShowNewStage((v) => !v)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1B8354] hover:bg-[#146C43] text-white font-bold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    مرحلة جديدة
                  </button>
                </div>

                {showNewStage && (
                  <form
                    onSubmit={handleAddStage}
                    className="p-3.5 bg-[#F0F7F4] border-b border-emerald-200 space-y-2.5"
                  >
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">اسم المرحلة *</label>
                      <input
                        required
                        value={newStage.nameAr}
                        onChange={(e) => setNewStage({ ...newStage, nameAr: e.target.value })}
                        placeholder="مثال: مراجعة اللجنة الفنية"
                        className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">من ينفذ المرحلة؟</label>
                      <select
                        value={newStage.actorType}
                        onChange={(e) => setNewStage({ ...newStage, actorType: e.target.value })}
                        className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold"
                      >
                        <option value="EMPLOYEE_GROUP">موظفو الإدارة (مراجعة وقرار)</option>
                        <option value="BENEFICIARY">المستفيد (تعديل أو دفع رسوم)</option>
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
                        <span>بداية</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={newStage.isEnd}
                          onChange={(e) => setNewStage({ ...newStage, isEnd: e.target.checked })}
                          className="accent-[#1B8354]"
                        />
                        <span>نهاية</span>
                      </label>
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowNewStage(false)}
                        className="px-3 py-1 rounded-lg border border-slate-300 bg-white text-slate-700 font-semibold cursor-pointer"
                      >
                        إلغاء
                      </button>
                      <button
                        type="submit"
                        className="px-3.5 py-1 rounded-lg bg-[#1B8354] text-white font-bold cursor-pointer"
                      >
                        حفظ
                      </button>
                    </div>
                  </form>
                )}

                <div className="divide-y divide-slate-100 max-h-[680px] overflow-y-auto">
                  {selectedWf.stages.map((st, idx) => {
                    const active = st.id === selectedStageId;
                    const actorMeta = ACTOR_LABELS[st.actorType] || ACTOR_LABELS.EMPLOYEE_GROUP;
                    return (
                      <div
                        key={st.id}
                        onClick={() => setSelectedStageId(st.id)}
                        className={`p-3.5 cursor-pointer transition flex items-start justify-between gap-2 ${
                          active
                            ? "bg-[#F0F7F4] border-r-4 border-r-[#1B8354]"
                            : "hover:bg-slate-50"
                        }`}
                      >
                        <div className="flex items-start gap-2.5">
                          <span
                            className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-[11px] shrink-0 mt-0.5 ${
                              active
                                ? "bg-[#1B8354] text-white"
                                : st.isEnd
                                  ? "bg-slate-800 text-white"
                                  : "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {idx + 1}
                          </span>
                          <div className="space-y-1">
                            <div className="font-bold text-slate-900 text-xs leading-snug">
                              {st.nameAr}
                            </div>
                            <div className="flex flex-wrap items-center gap-1">
                              <span
                                className={`px-1.5 py-0.5 rounded border text-[9px] font-bold ${actorMeta.cls}`}
                              >
                                {actorMeta.label}
                              </span>
                              {st.isStart && (
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 text-[9px] font-bold">
                                  <PlayCircle className="w-2.5 h-2.5" />
                                  بداية
                                </span>
                              )}
                              {st.isEnd && (
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-slate-800 text-white text-[9px] font-bold">
                                  <Flag className="w-2.5 h-2.5" />
                                  نهاية
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="text-left shrink-0 text-[10px] text-slate-500">
                          <div className="font-bold text-[#1B8354]">{st.transitions.length} إجراءات</div>
                          <div>{st.actors.length} مجموعات</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* LEFT COLUMN (8 cols): 5-Tab Stage Inspector */}
              <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200 overflow-hidden">
                {selectedStage ? (
                  <>
                    {/* Stage Header + Prev/Next Stage Navigation */}
                    <div className="px-5 py-4 bg-[#F8FAF9] border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="text-[11px] text-slate-400 font-semibold">
                          المرحلة رقم {selectedStageIndex + 1} من {selectedWf.stages.length}
                        </div>
                        <h2 className="text-base font-extrabold text-slate-900 mt-0.5">
                          {selectedStage.nameAr}
                        </h2>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={selectedStageIndex <= 0}
                          onClick={() =>
                            setSelectedStageId(selectedWf.stages[selectedStageIndex - 1].id)
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 font-bold disabled:opacity-40 cursor-pointer"
                        >
                          <ChevronRight className="w-3.5 h-3.5" />
                          السابقة
                        </button>
                        <button
                          type="button"
                          disabled={selectedStageIndex >= selectedWf.stages.length - 1}
                          onClick={() =>
                            setSelectedStageId(selectedWf.stages[selectedStageIndex + 1].id)
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 font-bold disabled:opacity-40 cursor-pointer"
                        >
                          التالية
                          <ChevronLeft className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* 5 Clean Stage Inspector Tabs */}
                    <div className="px-4 pt-3 border-b border-slate-200 flex items-center gap-1 overflow-x-auto bg-slate-50/60">
                      {(
                        [
                          {
                            key: "basic",
                            label: "البيانات الأساسية",
                            icon: SlidersHorizontal,
                            count: null,
                          },
                          {
                            key: "transitions",
                            label: "الإجراءات والانتقالات",
                            icon: ArrowLeft,
                            count: selectedStage.transitions.length,
                          },
                          {
                            key: "actors",
                            label: "المجموعات والصلاحيات",
                            icon: Users,
                            count: selectedStage.actors.length,
                          },
                          {
                            key: "form",
                            label: "نموذج المرحلة",
                            icon: ClipboardList,
                            count: parseCount(selectedStage.stageFormSchema),
                          },
                          {
                            key: "notifications",
                            label: "الإشعارات",
                            icon: BellRing,
                            count: parseCount(selectedStage.notifications),
                          },
                        ] as const
                      ).map((tab) => {
                        const Icon = tab.icon;
                        const active = stageTab === tab.key;
                        return (
                          <button
                            key={tab.key}
                            type="button"
                            onClick={() => setStageTab(tab.key)}
                            className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-t-lg border-b-2 text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                              active
                                ? "border-[#1B8354] bg-white text-[#146C43]"
                                : "border-transparent text-slate-500 hover:text-slate-800"
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5" />
                            <span>{tab.label}</span>
                            {tab.count !== null && (
                              <span
                                className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono ${
                                  active
                                    ? "bg-[#E6F4EC] text-[#146C43]"
                                    : "bg-slate-200 text-slate-600"
                                }`}
                              >
                                {tab.count}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {/* Active Tab Content */}
                    <div className="p-5">
                      {/* TAB 1: Basic Info + Beneficiary Status */}
                      {stageTab === "basic" && (
                        <form onSubmit={handleSaveStageBasic} className="space-y-4">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                              <label className="block font-bold text-slate-700 mb-1">
                                اسم المرحلة *
                              </label>
                              <input
                                required
                                value={stageBasicForm.nameAr}
                                onChange={(e) =>
                                  setStageBasicForm({ ...stageBasicForm, nameAr: e.target.value })
                                }
                                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-semibold"
                              />
                            </div>
                            <div>
                              <label className="block font-bold text-slate-700 mb-1">
                                من ينفذ المرحلة؟
                              </label>
                              <select
                                value={stageBasicForm.actorType}
                                onChange={(e) =>
                                  setStageBasicForm({
                                    ...stageBasicForm,
                                    actorType: e.target.value,
                                  })
                                }
                                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-semibold"
                              >
                                <option value="EMPLOYEE_GROUP">موظفو الإدارة</option>
                                <option value="BENEFICIARY">المستفيد (تعديل أو دفع)</option>
                                <option value="SYSTEM">النظام (نهاية / إغلاق)</option>
                                <option value="WSO2">تكامل آلي WSO2</option>
                              </select>
                            </div>
                            <div className="sm:col-span-2">
                              <label className="block font-bold text-slate-700 mb-1">
                                الحالة الظاهرة للمستفيد الخارجي في هذه المرحلة
                              </label>
                              <select
                                value={stageBasicForm.beneficiaryStatus}
                                onChange={(e) =>
                                  setStageBasicForm({
                                    ...stageBasicForm,
                                    beneficiaryStatus: e.target.value,
                                  })
                                }
                                className="w-full px-3 py-2 rounded-lg border border-emerald-300 bg-[#F0F7F4] text-[#146C43] font-bold"
                              >
                                <option value="UNDER_REVIEW">تحت الإجراء</option>
                                <option value="RETURNED_TO_BENEFICIARY">
                                  تم إرجاع الطلب للمستفيد
                                </option>
                                <option value="AWAITING_PAYMENT">بانتظار الدفع</option>
                                <option value="COMPLETED">الطلب مكتمل</option>
                              </select>
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-5 pt-2 border-t border-slate-100">
                            <label className="inline-flex items-center gap-2 cursor-pointer font-semibold text-slate-700">
                              <input
                                type="checkbox"
                                checked={stageBasicForm.isStart}
                                onChange={(e) =>
                                  setStageBasicForm({
                                    ...stageBasicForm,
                                    isStart: e.target.checked,
                                  })
                                }
                                className="accent-[#1B8354] w-4 h-4"
                              />
                              <span>مرحلة بداية</span>
                            </label>
                            <label className="inline-flex items-center gap-2 cursor-pointer font-semibold text-slate-700">
                              <input
                                type="checkbox"
                                checked={stageBasicForm.isEnd}
                                onChange={(e) =>
                                  setStageBasicForm({
                                    ...stageBasicForm,
                                    isEnd: e.target.checked,
                                  })
                                }
                                className="accent-[#1B8354] w-4 h-4"
                              />
                              <span>مرحلة نهاية (إغلاق الطلب)</span>
                            </label>
                            <label className="inline-flex items-center gap-2 cursor-pointer font-semibold text-slate-700">
                              <input
                                type="checkbox"
                                checked={stageBasicForm.allowApplicantCancel}
                                onChange={(e) =>
                                  setStageBasicForm({
                                    ...stageBasicForm,
                                    allowApplicantCancel: e.target.checked,
                                  })
                                }
                                className="accent-[#1B8354] w-4 h-4"
                              />
                              <span>السماح للمستفيد بإلغاء الطلب</span>
                            </label>
                          </div>

                          <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                            <button
                              type="button"
                              onClick={() => handleDeleteStage(selectedStage.id)}
                              className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 font-bold cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              حذف المرحلة
                            </button>

                            <button
                              type="submit"
                              disabled={savingStageBasic}
                              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#1B8354] hover:bg-[#146C43] text-white font-bold cursor-pointer disabled:opacity-50"
                            >
                              <Save className="w-3.5 h-3.5" />
                              {savingStageBasic ? "جاري الحفظ..." : "حفظ بيانات المرحلة"}
                            </button>
                          </div>
                        </form>
                      )}

                      {/* TAB 2: Stage Transitions */}
                      {stageTab === "transitions" && (
                        <div className="space-y-4">
                          <div className="flex items-center justify-between">
                            <p className="text-[11px] text-slate-500">
                              الأزرار التي ستظهر للموظف في هذه المرحلة والمرحلة التالية لكل زر.
                            </p>
                            {!selectedStage.isEnd && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingTransId(null);
                                  setShowNewTrans((v) => !v);
                                }}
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
                              className="p-4 bg-slate-50 rounded-xl border border-slate-200 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
                            >
                              <div className="sm:col-span-4">
                                <label className="block font-bold text-slate-700 mb-1">
                                  نص الزر *
                                </label>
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
                                <label className="block font-bold text-slate-700 mb-1">
                                  لون الزر
                                </label>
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
                                  <option value="indigo">أزرق (تحويل / دفع)</option>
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
                                  {selectedWf.stages
                                    .filter((st) => st.id !== selectedStage.id)
                                    .map((st) => (
                                      <option key={st.code} value={st.code}>
                                        {st.nameAr}
                                      </option>
                                    ))}
                                </select>
                              </div>
                              <div className="sm:col-span-12 p-3 rounded-lg bg-white border border-slate-200 space-y-2">
                                <div className="flex flex-wrap items-center gap-4">
                                  <span className="font-bold text-slate-700">
                                    صلاحية تنفيذ هذا الإجراء:
                                  </span>
                                  <label className="inline-flex items-center gap-1.5 cursor-pointer font-semibold">
                                    <input
                                      type="radio"
                                      name="new-trans-perm-mode"
                                      checked={newTrans.allowedGroupIds.length === 0}
                                      onChange={() =>
                                        setNewTrans({ ...newTrans, allowedGroupIds: [] })
                                      }
                                      className="accent-[#1B8354]"
                                    />
                                    <span>صلاحية المرحلة (جميع مجموعات المرحلة)</span>
                                  </label>
                                  <label className="inline-flex items-center gap-1.5 cursor-pointer font-semibold">
                                    <input
                                      type="radio"
                                      name="new-trans-perm-mode"
                                      checked={newTrans.allowedGroupIds.length > 0}
                                      onChange={() => {
                                        const fallback =
                                          selectedStage.actors[0]?.groupId || groups[0]?.id;
                                        if (fallback) {
                                          setNewTrans({
                                            ...newTrans,
                                            allowedGroupIds: [fallback],
                                          });
                                        }
                                      }}
                                      className="accent-[#1B8354]"
                                    />
                                    <span>تخصيص على الإجراء (مجموعات محددة فقط)</span>
                                  </label>
                                </div>
                                {newTrans.allowedGroupIds.length > 0 && (
                                  <div className="flex flex-wrap gap-1.5 pt-1">
                                    {groups.map((g) => {
                                      const selected = newTrans.allowedGroupIds.includes(g.id);
                                      const inStage = selectedStage.actors.some(
                                        (a) => a.groupId === g.id
                                      );
                                      return (
                                        <button
                                          key={g.id}
                                          type="button"
                                          onClick={() => {
                                            const next = selected
                                              ? newTrans.allowedGroupIds.filter((id) => id !== g.id)
                                              : [...newTrans.allowedGroupIds, g.id];
                                            if (next.length > 0) {
                                              setNewTrans({
                                                ...newTrans,
                                                allowedGroupIds: next,
                                              });
                                            }
                                          }}
                                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer ${
                                            selected
                                              ? "bg-[#1B8354] text-white border-[#1B8354]"
                                              : "bg-slate-50 text-slate-600 border-slate-200"
                                          }`}
                                        >
                                          {g.nameAr}
                                          {inStage ? " (بالمرحلة)" : ""}
                                        </button>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                              <div className="sm:col-span-8">
                                <label className="inline-flex items-center gap-2 cursor-pointer font-bold text-slate-700">
                                  <input
                                    type="checkbox"
                                    checked={newTrans.requiresComment}
                                    onChange={(e) =>
                                      setNewTrans({
                                        ...newTrans,
                                        requiresComment: e.target.checked,
                                      })
                                    }
                                    className="accent-[#1B8354] w-4 h-4"
                                  />
                                  <span>إلزام الموظف بكتابة تعليق / سبب عند الضغط على هذا الزر</span>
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

                          <div className="space-y-2.5">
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
                              selectedStage.transitions.map((tr) => {
                                const isEditingThis = editingTransId === tr.id;
                                const resolvedTargetName =
                                  selectedWf.stages.find((s) => s.code === tr.toStageCode)
                                    ?.nameAr ||
                                  tr.toStageNameAr ||
                                  tr.toStageCode;

                                if (isEditingThis) {
                                  return (
                                    <form
                                      key={tr.id}
                                      onSubmit={handleSaveEditTransition}
                                      className="p-4 bg-[#F0F7F4] rounded-xl border-2 border-[#1B8354]/40 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
                                    >
                                      <div className="sm:col-span-4">
                                        <label className="block font-bold text-slate-700 mb-1">
                                          نص الزر *
                                        </label>
                                        <input
                                          required
                                          value={editTransForm.actionNameAr}
                                          onChange={(e) =>
                                            setEditTransForm({
                                              ...editTransForm,
                                              actionNameAr: e.target.value,
                                            })
                                          }
                                          className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                                        />
                                      </div>
                                      <div className="sm:col-span-3">
                                        <label className="block font-bold text-slate-700 mb-1">
                                          لون الزر
                                        </label>
                                        <select
                                          value={editTransForm.actionColor}
                                          onChange={(e) =>
                                            setEditTransForm({
                                              ...editTransForm,
                                              actionColor: e.target.value,
                                            })
                                          }
                                          className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white"
                                        >
                                          <option value="green">أخضر (موافقة)</option>
                                          <option value="amber">أصفر (إرجاع)</option>
                                          <option value="slate">رمادي (تعليق)</option>
                                          <option value="red">أحمر (رفض)</option>
                                          <option value="indigo">أزرق (تحويل / دفع)</option>
                                        </select>
                                      </div>
                                      <div className="sm:col-span-5">
                                        <label className="block font-bold text-slate-700 mb-1">
                                          ينتقل الطلب إلى المرحلة *
                                        </label>
                                        <select
                                          required
                                          value={editTransForm.toStageCode}
                                          onChange={(e) =>
                                            setEditTransForm({
                                              ...editTransForm,
                                              toStageCode: e.target.value,
                                            })
                                          }
                                          className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white"
                                        >
                                          {selectedWf.stages
                                            .filter((st) => st.id !== selectedStage.id)
                                            .map((st) => (
                                              <option key={st.code} value={st.code}>
                                                {st.nameAr}
                                              </option>
                                            ))}
                                        </select>
                                      </div>
                                      <div className="sm:col-span-12 p-3 rounded-lg bg-white border border-emerald-200 space-y-2">
                                        <div className="flex flex-wrap items-center gap-4">
                                          <span className="font-bold text-slate-700">
                                            صلاحية تنفيذ هذا الإجراء:
                                          </span>
                                          <label className="inline-flex items-center gap-1.5 cursor-pointer font-semibold">
                                            <input
                                              type="radio"
                                              name={`edit-trans-perm-${tr.id}`}
                                              checked={editTransForm.allowedGroupIds.length === 0}
                                              onChange={() =>
                                                setEditTransForm({
                                                  ...editTransForm,
                                                  allowedGroupIds: [],
                                                })
                                              }
                                              className="accent-[#1B8354]"
                                            />
                                            <span>صلاحية المرحلة (جميع مجموعات المرحلة)</span>
                                          </label>
                                          <label className="inline-flex items-center gap-1.5 cursor-pointer font-semibold">
                                            <input
                                              type="radio"
                                              name={`edit-trans-perm-${tr.id}`}
                                              checked={editTransForm.allowedGroupIds.length > 0}
                                              onChange={() => {
                                                const fallback =
                                                  selectedStage.actors[0]?.groupId || groups[0]?.id;
                                                if (fallback) {
                                                  setEditTransForm({
                                                    ...editTransForm,
                                                    allowedGroupIds: [fallback],
                                                  });
                                                }
                                              }}
                                              className="accent-[#1B8354]"
                                            />
                                            <span>تخصيص على الإجراء (مجموعات محددة فقط)</span>
                                          </label>
                                        </div>
                                        {editTransForm.allowedGroupIds.length > 0 && (
                                          <div className="flex flex-wrap gap-1.5 pt-1">
                                            {groups.map((g) => {
                                              const selected =
                                                editTransForm.allowedGroupIds.includes(g.id);
                                              const inStage = selectedStage.actors.some(
                                                (a) => a.groupId === g.id
                                              );
                                              return (
                                                <button
                                                  key={g.id}
                                                  type="button"
                                                  onClick={() => {
                                                    const next = selected
                                                      ? editTransForm.allowedGroupIds.filter(
                                                          (id) => id !== g.id
                                                        )
                                                      : [...editTransForm.allowedGroupIds, g.id];
                                                    if (next.length > 0) {
                                                      setEditTransForm({
                                                        ...editTransForm,
                                                        allowedGroupIds: next,
                                                      });
                                                    }
                                                  }}
                                                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer ${
                                                    selected
                                                      ? "bg-[#1B8354] text-white border-[#1B8354]"
                                                      : "bg-slate-50 text-slate-600 border-slate-200"
                                                  }`}
                                                >
                                                  {g.nameAr}
                                                  {inStage ? " (بالمرحلة)" : ""}
                                                </button>
                                              );
                                            })}
                                          </div>
                                        )}
                                      </div>
                                      <div className="sm:col-span-8">
                                        <label className="inline-flex items-center gap-2 cursor-pointer font-bold text-slate-700">
                                          <input
                                            type="checkbox"
                                            checked={editTransForm.requiresComment}
                                            onChange={(e) =>
                                              setEditTransForm({
                                                ...editTransForm,
                                                requiresComment: e.target.checked,
                                              })
                                            }
                                            className="accent-[#1B8354] w-4 h-4"
                                          />
                                          <span>
                                            إلزام الموظف بكتابة تعليق / سبب عند الضغط على هذا الزر
                                          </span>
                                        </label>
                                      </div>
                                      <div className="sm:col-span-4 flex justify-end gap-2">
                                        <button
                                          type="button"
                                          onClick={() => setEditingTransId(null)}
                                          className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold cursor-pointer"
                                        >
                                          إلغاء
                                        </button>
                                        <button
                                          type="submit"
                                          className="inline-flex items-center gap-1 px-4 py-1.5 rounded-lg bg-[#1B8354] hover:bg-[#146C43] text-white font-bold cursor-pointer"
                                        >
                                          <Check className="w-3.5 h-3.5" />
                                          حفظ التعديل
                                        </button>
                                      </div>
                                    </form>
                                  );
                                }

                                const trGroupIds = parseAllowedGroupIds(tr.allowedGroupIds);
                                const trGroupNames = trGroupIds
                                  .map((gid) => groups.find((g) => g.id === gid)?.nameAr)
                                  .filter(Boolean);

                                return (
                                  <div
                                    key={tr.id}
                                    className="p-3.5 rounded-xl border border-slate-200 hover:border-slate-300 bg-white flex flex-wrap items-center justify-between gap-3"
                                  >
                                    <div className="flex flex-wrap items-center gap-3">
                                      <span
                                        className={`inline-block min-w-[130px] text-center px-3.5 py-1.5 rounded-lg font-bold ${
                                          ACTION_COLOR_CLASS[tr.actionColor] ||
                                          ACTION_COLOR_CLASS.green
                                        }`}
                                      >
                                        {tr.actionNameAr}
                                      </span>
                                      <ArrowLeft className="w-4 h-4 text-slate-400" />
                                      <div>
                                        <div className="text-[10px] text-slate-400">
                                          ينتقل الطلب إلى:
                                        </div>
                                        <div className="font-bold text-slate-900">
                                          {resolvedTargetName}
                                        </div>
                                      </div>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-1.5">
                                      {trGroupNames.length > 0 ? (
                                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-indigo-50 border border-indigo-200 text-indigo-800 text-[10px] font-bold">
                                          <ShieldCheck className="w-3 h-3" />
                                          صلاحية الإجراء: {trGroupNames.join("، ")}
                                        </span>
                                      ) : (
                                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-50 border border-slate-200 text-slate-500 text-[10px] font-semibold">
                                          صلاحية المرحلة
                                        </span>
                                      )}
                                      {tr.requiresComment && (
                                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-bold ml-1">
                                          <MessageSquareWarning className="w-3.5 h-3.5" />
                                          يتطلب تعليقاً
                                        </span>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => handleStartEditTransition(tr)}
                                        className="p-1.5 text-slate-400 hover:text-[#1B8354] hover:bg-emerald-50 rounded-lg cursor-pointer"
                                        title="تعديل الإجراء"
                                      >
                                        <Pencil className="w-4 h-4" />
                                      </button>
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
                                );
                              })
                            )}
                          </div>
                        </div>
                      )}

                      {/* TAB 3: Authorized Employee Groups */}
                      {stageTab === "actors" && (
                        <div className="space-y-4">
                          {selectedStage.actorType === "WSO2" ? (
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
                          ) : selectedStage.actorType !== "EMPLOYEE_GROUP" ? (
                            <div className="p-5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
                              هذه المرحلة مخصصة حالياً لـ{" "}
                              <strong>
                                {ACTOR_LABELS[selectedStage.actorType]?.label ||
                                  selectedStage.actorType}
                              </strong>{" "}
                              ولا تتطلب مجموعات موظفين.
                            </div>
                          ) : (
                            <>
                              <p className="text-[11px] text-slate-500">
                                اختر مجموعات الموظفين المخوّلة بمعالجة الطلب في هذه المرحلة.
                              </p>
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
                                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100">
                                  <select
                                    value={addGroupId}
                                    onChange={(e) => setAddGroupId(e.target.value)}
                                    className="flex-1 min-w-[200px] px-3 py-2 rounded-lg border border-slate-300 bg-white"
                                  >
                                    <option value="">
                                      + اختر مجموعة لإضافتها لهذه المرحلة...
                                    </option>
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
                            </>
                          )}
                        </div>
                      )}

                      {/* TAB 4: Stage-Bound Employee Form Designer */}
                      {stageTab === "form" && (
                        <StageFormBuilder
                          stageId={selectedStage.id}
                          stageName={selectedStage.nameAr}
                          initialSchemaJson={selectedStage.stageFormSchema}
                          groups={groups}
                          onSaved={() => loadAll(selectedWf.id, selectedStage.id)}
                        />
                      )}

                      {/* TAB 5: Stage Notifications */}
                      {stageTab === "notifications" && (
                        <StageNotificationsBuilder
                          stageId={selectedStage.id}
                          stageName={selectedStage.nameAr}
                          initialNotificationsJson={selectedStage.notifications}
                          onSaved={() => loadAll(selectedWf.id, selectedStage.id)}
                        />
                      )}
                    </div>
                  </>
                ) : (
                  <div className="p-12 text-center text-slate-400">
                    اختر مرحلة من القائمة على اليمين أو من المخطط بالأعلى لعرض وتعديل إعداداتها.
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
