"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useParams } from "next/navigation";
import {
  CheckCircle2,
  XCircle,
  RotateCcw,
  Cpu,
  UserCheck,
  RefreshCw,
  Send,
  AlertTriangle,
  Clock,
  ChevronDown,
  ChevronUp,
  FileText,
  ArrowRight,
  User,
  Inbox,
  ClipboardList,
  Eye,
  CreditCard,
  ShieldCheck,
  QrCode,
  ExternalLink,
} from "lucide-react";
import type { BeneficiaryStatus, ParsedRequest, StageFormField } from "@/lib/types";
import {
  BENEFICIARY_LABELS,
  BENEFICIARY_STATUS_META,
  REQUEST_STATUS_META,
} from "@/lib/types";
import { evaluateBusinessRules } from "@/lib/rules-engine";
import { isForwardWorkflowStage } from "@/lib/workflow-utils";
import { MapValueDisplay } from "@/components/MapValueDisplay";
import { DynamicServiceApplyWizard } from "@/components/DynamicServiceApplyWizard";
import { readAdminSession } from "./AdminAuthGate";

const MapPickerField = dynamic(() => import("@/components/MapPickerField"), {
  ssr: false,
});

interface ActiveTransition {
  id: string;
  actionCode: string;
  actionNameAr: string;
  actionColor: string;
  toStageCode: string;
  toStageNameAr: string;
  requiresComment: boolean;
  allowedGroupIds?: string | string[];
}

function parseTransitionGroupIds(raw?: string | string[] | null): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

interface StateMachineStage {
  id: string;
  order: number;
  code: string;
  nameAr: string;
  actorType: string;
  isEnd: boolean;
  beneficiaryStatus?: string;
}

const TRANSITION_BTN_CLASS: Record<string, string> = {
  green: "bg-[#1B8354] hover:bg-[#146C43] text-white",
  amber: "bg-[#F5B014] hover:bg-amber-500 text-slate-900",
  slate: "bg-[#64748B] hover:bg-slate-600 text-white",
  red: "bg-[#DC3545] hover:bg-rose-700 text-white",
  indigo: "bg-indigo-600 hover:bg-indigo-700 text-white",
};

interface EmployeeGroupWithMembers {
  id: string;
  code: string;
  nameAr: string;
  members: Array<{
    id: string;
    username: string;
    displayName: string;
    role?: string;
  }>;
}

export function RequestDetailView({ mode }: { mode: "admin" | "beneficiary" }) {
  const params = useParams<{ id: string }>();
  const isAdmin = mode === "admin";

  const [reqData, setReqData] = useState<
    (ParsedRequest & {
      activeTransitions?: ActiveTransition[];
      stateMachineStages?: StateMachineStage[];
      currentStageFormSchema?: StageFormField[];
      employeeGroups?: EmployeeGroupWithMembers[];
    }) | null
  >(null);
  const [loading, setLoading] = useState(true);
  const [comment, setComment] = useState("");
  const [actorName, setActorName] = useState("م. سلمان الحربي");
  const [busy, setBusy] = useState(false);
  const [editFormData, setEditFormData] = useState<Record<string, unknown>>({});
  const [stageFormValues, setStageFormValues] = useState<Record<string, unknown>>({});
  const [paymentAmountInput, setPaymentAmountInput] = useState<string>("");
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);

  const loadRequest = useCallback(async () => {
    try {
      const res = await fetch(`/api/requests/${params.id}`);
      if (res.ok) {
        const parsed = (await res.json()) as ParsedRequest & {
          activeTransitions?: ActiveTransition[];
          stateMachineStages?: StateMachineStage[];
          currentStageFormSchema?: StageFormField[];
          employeeGroups?: EmployeeGroupWithMembers[];
        };
        setReqData(parsed);
        setEditFormData(parsed.formData || {});
        setStageFormValues({});
        if (parsed.paymentAmount !== null && parsed.paymentAmount !== undefined) {
          setPaymentAmountInput(String(parsed.paymentAmount));
        }
      }
    } finally {
      setLoading(false);
    }
  }, [params.id]);

  useEffect(() => {
    loadRequest();
  }, [loadRequest]);

  const runAction = async (
    action:
      | "APPROVE"
      | "REJECT"
      | "RETURN"
      | "RESUBMIT"
      | "RETRY_WSO2"
      | "TRANSITION"
      | "CONFIRM_PAYMENT",
    transition?: ActiveTransition
  ) => {
    if (!reqData) return;
    if (transition?.requiresComment && !comment.trim()) {
      alert(`الإجراء "${transition.actionNameAr}" يتطلب كتابة تعليق للمستفيد أولاً.`);
      return;
    }

    // Validate required stage form fields on forward transitions (skip on reject/return/hold)
    if (action === "TRANSITION" && transition) {
      const codeUpper = (transition.actionCode || "").toUpperCase();
      const nameAr = transition.actionNameAr || "";
      const isNegativeOrReturn =
        transition.actionColor === "red" ||
        codeUpper.includes("REJECT") ||
        codeUpper.includes("RETURN") ||
        codeUpper.includes("HOLD") ||
        nameAr.includes("رفض") ||
        nameAr.includes("إرجاع") ||
        nameAr.includes("ارجاع") ||
        nameAr.includes("تعليق");

      if (!isNegativeOrReturn && reqData.currentStageFormSchema?.length) {
        for (const fld of reqData.currentStageFormSchema) {
          if (!fld.required) continue;
          const val = stageFormValues[fld.key];
          const isEmpty =
            val === undefined ||
            val === null ||
            val === "" ||
            (Array.isArray(val) && val.length === 0) ||
            (fld.type === "checkbox" && val !== true);
          if (isEmpty) {
            alert(`يرجى تعبئة الحقل الإلزامي في نموذج المرحلة: "${fld.label}"`);
            return;
          }
        }
      }
    }

    setBusy(true);
    try {
      const currentStep = reqData.workflowSnapshot[reqData.currentStepIndex];
      const res = await fetch(`/api/requests/${reqData.id}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          transitionId: transition?.id,
          comment: comment.trim() || undefined,
          actorName,
          actorUsername: isAdmin ? readAdminSession()?.username : undefined,
          actorRole: currentStep?.assignedRole || "موظف المعالجة",
          updatedFormData: action === "RESUBMIT" ? editFormData : undefined,
          stageFormValues: action === "TRANSITION" ? stageFormValues : undefined,
          paymentAmount:
            action === "TRANSITION" && paymentAmountInput.trim() !== ""
              ? Number(paymentAmountInput)
              : undefined,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        alert(err.error || "تعذر تنفيذ الإجراء");
        return;
      }
      await loadRequest();
      setComment("");
      setStageFormValues({});
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className={isAdmin ? "py-10" : "max-w-[1360px] mx-auto px-6 py-16"}>
        <div className="h-64 bg-slate-100 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (!reqData) {
    return (
      <div className={isAdmin ? "py-16 text-center" : "max-w-[1360px] mx-auto px-6 py-20 text-center"}>
        <p className="text-slate-600">الطلب غير موجود.</p>
        {isAdmin && (
          <Link
            href="/admin"
            className="inline-flex items-center gap-1.5 mt-4 px-4 py-2 rounded-lg bg-[#1B8354] text-white text-xs font-bold"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            العودة لصندوق الوارد
          </Link>
        )}
      </div>
    );
  }

  const smStages = reqData.stateMachineStages || [];
  const forwardSmStages = smStages.filter((st) => isForwardWorkflowStage(st));
  const currentSmStage = reqData.currentStageCode
    ? smStages.find((s) => s.code === reqData.currentStageCode)
    : null;
  const benStatus: BeneficiaryStatus =
    reqData.beneficiaryStatus ||
    (reqData.status === "DRAFT"
      ? "DRAFT"
      : reqData.status === "RETURNED_FOR_EDIT" || currentSmStage?.actorType === "BENEFICIARY"
        ? "RETURNED_TO_BENEFICIARY"
        : reqData.status === "COMPLETED" || reqData.status === "REJECTED"
          ? "COMPLETED"
          : "UNDER_REVIEW");
  const benMeta =
    BENEFICIARY_STATUS_META[benStatus] || BENEFICIARY_STATUS_META.UNDER_REVIEW;
  const isReturnedToBeneficiary =
    benStatus === "RETURNED_TO_BENEFICIARY" ||
    reqData.status === "RETURNED_FOR_EDIT" ||
    currentSmStage?.actorType === "BENEFICIARY";
  const effectiveStatusKey = isReturnedToBeneficiary ? "RETURNED_FOR_EDIT" : reqData.status;
  const statusMeta = REQUEST_STATUS_META[effectiveStatusKey] || REQUEST_STATUS_META.IN_PROGRESS;
  const currentStep = reqData.workflowSnapshot[reqData.currentStepIndex];
  const integrationEntries = Object.entries(reqData.integrationOutputs || {});
  const currentForwardIndex = currentSmStage
    ? forwardSmStages.findIndex((s) => s.code === currentSmStage.code)
    : -1;

  // External Beneficiary Draft Request: resume exact submission wizard pre-filled
  if (!isAdmin && benStatus === "DRAFT") {
    return (
      <DynamicServiceApplyWizard
        serviceId={reqData.serviceId}
        draftRequest={reqData}
      />
    );
  }

  // External Beneficiary Returned Request: hide internal workflow stages & movement logs,
  // show ONLY the employee's return reason + the exact same submission wizard pre-filled with request data
  if (!isAdmin && isReturnedToBeneficiary) {
    return (
      <DynamicServiceApplyWizard
        serviceId={reqData.serviceId}
        resubmitRequest={reqData}
        onResubmitted={loadRequest}
      />
    );
  }

  return (
    <div className={isAdmin ? "space-y-6" : ""}>
      {/* HEADER: Admin Portal Theme vs External Beneficiary Naama Theme */}
      {isAdmin ? (
        <section className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 bg-[#F8FAF9] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Link
                href="/admin"
                className="inline-flex items-center gap-1 text-[#0B4F32] hover:underline font-bold"
              >
                <Inbox className="w-3.5 h-3.5" />
                الوارد
              </Link>
              <span>›</span>
              <span className="font-mono font-bold text-slate-800">
                طلب #{reqData.requestNumber}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {reqData.assignedToUser && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-indigo-50 border border-indigo-200 text-indigo-800">
                  <UserCheck className="w-3.5 h-3.5 text-indigo-600" />
                  مسندة إلى: {reqData.assignedToUser}
                </span>
              )}
              <span
                className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-bold ${statusMeta.bg} ${statusMeta.text}`}
              >
                <span className={`w-2 h-2 rounded-full ${statusMeta.dot}`} />
                {statusMeta.label}
              </span>
              <Link
                href="/admin"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700"
              >
                <ArrowRight className="w-3.5 h-3.5" />
                العودة للوارد
              </Link>
            </div>
          </div>

          <div className="p-5 space-y-5">
            {/* Title & Applicant Info Strip */}
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1.5">
                <h1 className="text-xl font-extrabold text-slate-900">{reqData.serviceName}</h1>
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1">
                    <User className="w-3.5 h-3.5 text-[#1B8354]" />
                    <strong>{reqData.applicantName}</strong>
                  </span>
                  <span>•</span>
                  <span className="font-mono">هوية/حساب: {reqData.applicantNationalId}</span>
                  <span>•</span>
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                    {BENEFICIARY_LABELS[reqData.applicantType]}
                  </span>
                  {reqData.applicantPhone && (
                    <>
                      <span>•</span>
                      <span className="font-mono">{reqData.applicantPhone}</span>
                    </>
                  )}
                </div>
              </div>
              <div className="text-left text-xs text-slate-500">
                <div>تاريخ التقديم</div>
                <div className="font-mono font-bold text-slate-800 mt-0.5">
                  {new Date(reqData.createdAt).toLocaleDateString("ar-SA")}
                </div>
              </div>
            </div>

            {/* Workflow Progress Stepper (Admin Theme) */}
            <div className="pt-4 border-t border-slate-100">
              <div className="text-xs text-slate-600 mb-3 font-bold">
                مسار معالجة الطلب (Workflow Snapshot v{reqData.serviceVersion}):
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {forwardSmStages.length > 0
                  ? forwardSmStages.map((st, idx) => {
                      const isCurrent = reqData.currentStageCode === st.code;
                      const isDone =
                        reqData.status === "COMPLETED" ||
                        (currentForwardIndex > -1 && idx < currentForwardIndex && !isCurrent);
                      return (
                        <div
                          key={st.id}
                          className={`p-3 rounded-lg border text-xs transition ${
                            isCurrent
                              ? st.actorType === "BENEFICIARY"
                                ? "bg-amber-50 border-amber-400 text-amber-900 ring-1 ring-amber-400"
                                : "bg-[#F0F7F4] border-[#1B8354] text-slate-900 ring-1 ring-[#1B8354]"
                              : isDone
                                ? "bg-[#E6F4EC] border-[#1B8354]/40 text-[#0B4F32]"
                                : "bg-slate-50 border-slate-200 text-slate-500"
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span className="font-bold">المرحلة {idx + 1}</span>
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold ${
                                st.actorType === "BENEFICIARY"
                                  ? "bg-amber-100 text-amber-800"
                                  : st.actorType === "SYSTEM"
                                    ? "bg-indigo-100 text-indigo-700"
                                    : "bg-emerald-100 text-[#0B4F32]"
                              }`}
                            >
                              {st.actorType === "BENEFICIARY"
                                ? "المستفيد"
                                : st.actorType === "SYSTEM"
                                  ? "نظام"
                                  : "موظف"}
                            </span>
                          </div>
                          <div className="font-bold text-xs leading-snug">{st.nameAr}</div>
                        </div>
                      );
                    })
                  : reqData.workflowSnapshot.map((step, idx) => {
                      const isDone =
                        reqData.status === "COMPLETED" || idx < reqData.currentStepIndex;
                      const isCurrent =
                        reqData.status !== "COMPLETED" &&
                        reqData.status !== "REJECTED" &&
                        idx === reqData.currentStepIndex;
                      return (
                        <div
                          key={step.id}
                          className={`p-3 rounded-lg border text-xs transition ${
                            isDone
                              ? "bg-[#E6F4EC] border-[#1B8354]/40 text-[#0B4F32]"
                              : isCurrent
                                ? "bg-[#F0F7F4] border-[#1B8354] text-slate-900 ring-1 ring-[#1B8354]"
                                : "bg-slate-50 border-slate-200 text-slate-500"
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span className="font-bold">المرحلة {idx + 1}</span>
                            {step.type === "WSO2" ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-100 text-indigo-700 text-[10px] font-bold">
                                <Cpu className="w-3 h-3" />
                                WSO2
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-100 text-[#0B4F32] text-[10px] font-bold">
                                <UserCheck className="w-3 h-3" />
                                موظف
                              </span>
                            )}
                          </div>
                          <div className="font-bold text-xs leading-snug">{step.name}</div>
                          {step.assignedRole && (
                            <div className="text-[11px] opacity-75 mt-1">{step.assignedRole}</div>
                          )}
                        </div>
                      );
                    })}
              </div>
            </div>
          </div>
        </section>
      ) : (
        <section className="bg-[#182A36] text-white">
          <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-2">
                <div className="text-xs text-slate-300 flex items-center gap-1.5">
                  <Link href="/my-requests" className="hover:text-white">
                    طلباتي
                  </Link>
                  <span>›</span>
                  <span>طلب #{reqData.requestNumber}</span>
                </div>
                <h1 className="text-2xl font-extrabold">{reqData.serviceName}</h1>
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300">
                  <span>
                    رقم الطلب:{" "}
                    <strong className="text-white font-mono">#{reqData.requestNumber}</strong>
                  </span>
                  <span>•</span>
                  <span>المستفيد: {reqData.applicantName}</span>
                  <span>•</span>
                  <span>{BENEFICIARY_LABELS[reqData.applicantType]}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-bold ${benMeta.bg} ${benMeta.text}`}
                >
                  <span className={`w-2 h-2 rounded-full ${benMeta.dot}`} />
                  {benMeta.label}
                </span>
                {benStatus === "COMPLETED" && reqData.finalOutcomeLabel && (
                  <span
                    className={`inline-flex items-center px-3 py-1.5 rounded-full text-xs font-bold ${
                      reqData.finalOutcomeLabel === "مرفوض"
                        ? "bg-rose-500/20 border border-rose-400 text-rose-100"
                        : reqData.finalOutcomeLabel === "مغلق"
                          ? "bg-slate-500/30 border border-slate-400 text-slate-100"
                          : "bg-emerald-500/20 border border-emerald-400 text-emerald-100"
                    }`}
                  >
                    {reqData.finalOutcomeLabel}
                  </span>
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* MAIN BODY */}
      <section
        className={
          isAdmin
            ? "grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
            : "max-w-[1360px] mx-auto px-4 sm:px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
        }
      >
        {/* Main Column */}
        <div className={isAdmin ? "lg:col-span-8 space-y-6" : "lg:col-span-12 space-y-6"}>
          {/* EMPLOYEE ACTION PANEL — ONLY in Admin Portal when NOT returned to beneficiary */}
          {isAdmin &&
            !isReturnedToBeneficiary &&
            (reqData.status === "IN_PROGRESS" || reqData.status === "ON_HOLD") &&
            ((reqData.activeTransitions && reqData.activeTransitions.length > 0) ||
              currentStep?.type === "HUMAN") && (
              <div className="bg-[#F0F7F4] border-2 border-[#1B8354]/40 rounded-xl p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-extrabold text-[#146C43]">
                      إجراء الموظف للمرحلة الحالية:{" "}
                      {reqData.currentStageName || currentStep?.name}
                    </h2>
                    <p className="text-xs text-slate-600 mt-0.5">
                      اختر الإجراء المناسب وفق قواعد مسار العمل المعتمدة.
                    </p>
                  </div>
                  <input
                    value={actorName}
                    onChange={(e) => setActorName(e.target.value)}
                    className="px-3 py-1.5 rounded-md border border-emerald-200 bg-white text-xs font-semibold"
                    placeholder="اسم الموظف"
                  />
                </div>

                {/* Stage-Bound Dynamic Employee Form */}
                {reqData.currentStageFormSchema && reqData.currentStageFormSchema.length > 0 && (
                  <div className="bg-white rounded-xl border border-emerald-200 p-4 space-y-3.5">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <h3 className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                        <ClipboardList className="w-4 h-4 text-[#1B8354]" />
                        نموذج بيانات المرحلة ({reqData.currentStageName})
                      </h3>
                      <span className="text-[10px] text-slate-500">
                        تُحفظ هذه البيانات تلقائياً عند تنفيذ الإجراء
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      {reqData.currentStageFormSchema.map((fld) => {
                        const val = stageFormValues[fld.key];
                        const isWide =
                          fld.type === "textarea" ||
                          fld.type === "map" ||
                          fld.type === "file";

                        // Collect group members for group_user
                        const allGroups = reqData.employeeGroups || [];
                        const targetGroup = fld.groupId
                          ? allGroups.find((g) => g.id === fld.groupId || g.code === fld.groupId)
                          : null;
                        const members = targetGroup
                          ? targetGroup.members
                          : allGroups.flatMap((g) => g.members);
                        // Deduplicate members by displayName
                        const uniqueMembers = Array.from(
                          new Map(members.map((m) => [m.displayName, m])).values()
                        );

                        return (
                          <div
                            key={fld.id}
                            className={isWide ? "md:col-span-2 space-y-1" : "space-y-1"}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-1">
                              <label className="block text-xs font-bold text-slate-800">
                                {fld.label}
                                {fld.required && <span className="text-rose-600 mr-1">*</span>}
                              </label>
                              <div className="flex items-center gap-1.5">
                                {fld.visibleToBeneficiary && (
                                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-sky-50 border border-sky-200 text-[10px] font-bold text-sky-700">
                                    <Eye className="w-2.5 h-2.5" />
                                    يظهر للمستفيد
                                  </span>
                                )}
                                {fld.type === "group_user" && fld.assignNextStage && (
                                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-indigo-50 border border-indigo-200 text-[10px] font-bold text-indigo-700">
                                    <UserCheck className="w-2.5 h-2.5" />
                                    إسناد تلقائي للمرحلة التالية
                                  </span>
                                )}
                              </div>
                            </div>

                            {fld.type === "textarea" ? (
                              <textarea
                                rows={3}
                                value={String(val ?? "")}
                                onChange={(e) =>
                                  setStageFormValues((prev) => ({
                                    ...prev,
                                    [fld.key]: e.target.value,
                                  }))
                                }
                                placeholder={fld.placeholder || "أدخل التفاصيل..."}
                                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs focus:outline-none focus:border-[#1B8354]"
                              />
                            ) : fld.type === "select" ? (
                              <select
                                value={String(val ?? "")}
                                onChange={(e) =>
                                  setStageFormValues((prev) => ({
                                    ...prev,
                                    [fld.key]: e.target.value,
                                  }))
                                }
                                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs focus:outline-none focus:border-[#1B8354]"
                              >
                                <option value="">-- اختر --</option>
                                {(fld.options || []).map((opt) => (
                                  <option key={opt} value={opt}>
                                    {opt}
                                  </option>
                                ))}
                              </select>
                            ) : fld.type === "group_user" ? (
                              <select
                                value={String(val ?? "")}
                                onChange={(e) =>
                                  setStageFormValues((prev) => ({
                                    ...prev,
                                    [fld.key]: e.target.value,
                                  }))
                                }
                                className="w-full px-3 py-2 rounded-lg border border-indigo-300 bg-white text-xs focus:outline-none focus:border-indigo-600"
                              >
                                <option value="">-- اختر الموظف المختص --</option>
                                {uniqueMembers.map((m) => (
                                  <option key={m.username} value={m.displayName}>
                                    {m.displayName}
                                    {m.role ? ` (${m.role})` : ""}
                                  </option>
                                ))}
                              </select>
                            ) : fld.type === "checkbox" ? (
                              <label className="inline-flex items-center gap-2 cursor-pointer text-xs text-slate-700 pt-1">
                                <input
                                  type="checkbox"
                                  checked={Boolean(val)}
                                  onChange={(e) =>
                                    setStageFormValues((prev) => ({
                                      ...prev,
                                      [fld.key]: e.target.checked,
                                    }))
                                  }
                                  className="accent-[#1B8354] w-4 h-4"
                                />
                                <span>{fld.placeholder || "تأكيد"}</span>
                              </label>
                            ) : fld.type === "file" ? (
                              <div className="space-y-1">
                                <input
                                  type="file"
                                  onChange={(e) => {
                                    const f = e.target.files?.[0];
                                    if (f) {
                                      setStageFormValues((prev) => ({
                                        ...prev,
                                        [fld.key]: f.name,
                                      }));
                                    }
                                  }}
                                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs file:ml-3 file:py-1 file:px-3 file:rounded file:border-0 file:bg-[#F0F7F4] file:text-[#146C43] file:font-bold"
                                />
                                {Boolean(val) && (
                                  <div className="text-[11px] text-[#146C43] font-semibold">
                                    الملف المرفق: {String(val)}
                                  </div>
                                )}
                              </div>
                            ) : fld.type === "map" ? (
                              <MapPickerField
                                label={fld.label}
                                required={fld.required}
                                allowMultiple={false}
                                value={val}
                                onChange={(nextVal) =>
                                  setStageFormValues((prev) => ({
                                    ...prev,
                                    [fld.key]: nextVal,
                                  }))
                                }
                              />
                            ) : (
                              <input
                                type={
                                  fld.type === "datetime"
                                    ? "datetime-local"
                                    : fld.type === "date"
                                      ? "date"
                                      : fld.type === "time"
                                        ? "time"
                                        : fld.type === "number"
                                          ? "number"
                                          : "text"
                                }
                                value={String(val ?? "")}
                                onChange={(e) =>
                                  setStageFormValues((prev) => ({
                                    ...prev,
                                    [fld.key]: e.target.value,
                                  }))
                                }
                                placeholder={fld.placeholder || ""}
                                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs focus:outline-none focus:border-[#1B8354]"
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <textarea
                  rows={2}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="أضف تعليقاً أو سبباً (في حال الاعتماد النهائي أو الرفض سيظهر هذا النص للمستفيد)..."
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-xs focus:outline-none focus:border-[#1B8354]"
                />

                {/* Admin Fee Amount Input when any transition sends request for Payment */}
                {(() => {
                  const hasPaymentTransition = (reqData.activeTransitions || []).some((tr) => {
                    const target = smStages.find((s) => s.code === tr.toStageCode);
                    return (
                      target?.beneficiaryStatus === "AWAITING_PAYMENT" ||
                      tr.toStageCode === "AwaitingPayment" ||
                      tr.toStageNameAr.includes("دفع") ||
                      tr.toStageNameAr.includes("سداد") ||
                      tr.actionCode.toUpperCase().includes("PAY")
                    );
                  });
                  if (!hasPaymentTransition) return null;
                  return (
                    <div className="p-3.5 rounded-xl bg-violet-50 border border-violet-200 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2 text-xs text-violet-950">
                        <CreditCard className="w-4 h-4 text-violet-600 shrink-0" />
                        <div>
                          <div className="font-extrabold">تحديد مبلغ الرسوم عند الإحالة للدفع</div>
                          <div className="text-[11px] text-violet-700">
                            القيمة الافتراضية مأخوذة من آخر مبلغ مدخل لنفس الطلب (إن وجد).
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={paymentAmountInput}
                          onChange={(e) => setPaymentAmountInput(e.target.value)}
                          placeholder="0.00"
                          className="w-36 px-3 py-1.5 rounded-lg border border-violet-300 bg-white text-xs font-mono font-bold text-slate-900"
                        />
                        <span className="text-xs font-bold text-violet-900">ريال</span>
                      </div>
                    </div>
                  );
                })()}

                {reqData.activeTransitions && reqData.activeTransitions.length > 0 ? (() => {
                  const currentUsername = isAdmin ? readAdminSession()?.username : undefined;
                  const userGroupIds = currentUsername
                    ? (reqData.employeeGroups || [])
                        .filter((g) => g.members.some((m) => m.username === currentUsername))
                        .map((g) => g.id)
                    : [];

                  const allowedTransitions = reqData.activeTransitions.filter((tr) => {
                    const trAllowed = parseTransitionGroupIds(tr.allowedGroupIds);
                    if (trAllowed.length === 0) return true; // inherits stage permission
                    if (!currentUsername) return true;
                    return userGroupIds.some((gid) => trAllowed.includes(gid));
                  });

                  const restrictedTransitions = reqData.activeTransitions.filter(
                    (tr) => !allowedTransitions.some((a) => a.id === tr.id)
                  );

                  return (
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center gap-3">
                        {allowedTransitions.map((tr) => (
                          <button
                            key={tr.id}
                            disabled={busy}
                            onClick={() => runAction("TRANSITION", tr)}
                            className={`inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg text-xs font-bold transition cursor-pointer disabled:opacity-50 ${
                              TRANSITION_BTN_CLASS[tr.actionColor] || TRANSITION_BTN_CLASS.green
                            }`}
                          >
                            <span>{tr.actionNameAr}</span>
                            {tr.requiresComment && (
                              <span className="text-[10px] opacity-85">(يتطلب تعليقاً)</span>
                            )}
                          </button>
                        ))}
                      </div>
                      {restrictedTransitions.length > 0 && (
                        <div className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                          إجراءات مقيدة بصلاحية مجموعات محددة:{" "}
                          {restrictedTransitions
                            .map((tr) => {
                              const gNames = parseTransitionGroupIds(tr.allowedGroupIds)
                                .map(
                                  (gid) =>
                                    reqData.employeeGroups?.find((g) => g.id === gid)?.nameAr
                                )
                                .filter(Boolean)
                                .join("، ");
                              return `${tr.actionNameAr} (${gNames || "مجموعة مخصصة"})`;
                            })
                            .join(" • ")}
                        </div>
                      )}
                    </div>
                  );
                })() : (
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      disabled={busy}
                      onClick={() => runAction("APPROVE")}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#1B8354] hover:bg-[#146C43] text-white text-xs font-bold transition cursor-pointer disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      موافقة وإحالة للخطوة التالية
                    </button>
                    <button
                      disabled={busy}
                      onClick={() => runAction("RETURN")}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold transition cursor-pointer disabled:opacity-50"
                    >
                      <RotateCcw className="w-4 h-4" />
                      إرجاع للمستفيد للتعديل
                    </button>
                    <button
                      disabled={busy}
                      onClick={() => runAction("REJECT")}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition cursor-pointer disabled:opacity-50"
                    >
                      <XCircle className="w-4 h-4" />
                      رفض الطلب
                    </button>
                  </div>
                )}
              </div>
            )}

          {/* RETRY WSO2 PANEL — ONLY in Admin Portal */}
          {isAdmin && reqData.status === "INTEGRATION_FAILED" && (
            <div className="bg-rose-50 border border-rose-200 rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-6 h-6 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-sm font-bold text-rose-900">
                    تعذر تنفيذ خطوة التكامل مع WSO2 ({currentStep?.name})
                  </h2>
                  <p className="text-xs text-rose-700 mt-1">
                    يمكنك مراجعة تفاصيل الاستجابة في سجل الحركات وإعادة المحاولة فوراً.
                  </p>
                </div>
              </div>
              <button
                disabled={busy}
                onClick={() => runAction("RETRY_WSO2")}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                إعادة محاولة تكامل WSO2
              </button>
            </div>
          )}

          {/* ADMIN NOTICE WHEN RETURNED FOR EDIT */}
          {isAdmin && isReturnedToBeneficiary && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 flex items-start gap-3">
              <RotateCcw className="w-5 h-5 text-amber-700 mt-0.5 shrink-0" />
              <div className="text-xs space-y-1">
                <h2 className="text-sm font-extrabold text-amber-900">
                  الطلب مُرجع حالياً للمستفيد للتعديل
                </h2>
                <p className="text-amber-800">
                  <strong>ملاحظة الإرجاع:</strong>{" "}
                  {reqData.returnReason ||
                    "بانتظار قيام المستفيد بتحديث البيانات وإعادة الإرسال من البوابة الخارجية."}
                </p>
              </div>
            </div>
          )}

          {/* BENEFICIARY EDIT & RESUBMIT PANEL — ONLY in External Beneficiary Portal */}
          {!isAdmin && isReturnedToBeneficiary && (
            <div className="bg-amber-50 border-2 border-amber-300 rounded-xl p-6 space-y-4">
              <div className="flex items-start gap-3">
                <RotateCcw className="w-5 h-5 text-amber-700 mt-0.5 shrink-0" />
                <div>
                  <h2 className="text-sm font-extrabold text-amber-900">
                    تم إرجاع الطلب للمستفيد للتعديل
                  </h2>
                  <p className="text-xs text-amber-800 mt-1">
                    <strong>ملاحظة الموظف:</strong>{" "}
                    {reqData.returnReason || "يرجى مراجعة البيانات وتحديثها."}
                  </p>
                </div>
              </div>

              <div className="bg-white rounded-lg p-4 border border-amber-200 space-y-4 text-xs">
                {reqData.formSchemaSnapshot.map((st) =>
                  st.sections.map((sec) => (
                    <div key={sec.id} className="space-y-3">
                      <h3 className="font-bold text-[#1B8354]">{sec.title}</h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {sec.fields.map((f) => (
                          <div key={f.id}>
                            <label className="block font-semibold text-slate-700 mb-1">
                              {f.label}
                            </label>
                            <input
                              type={f.type === "number" ? "number" : "text"}
                              value={String(editFormData[f.key] ?? "")}
                              onChange={(e) =>
                                setEditFormData((prev) => ({ ...prev, [f.key]: e.target.value }))
                              }
                              className="w-full px-3 py-2 rounded border border-slate-300"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </div>

              <button
                disabled={busy}
                onClick={() => runAction("RESUBMIT")}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#1B8354] hover:bg-[#146C43] text-white text-xs font-bold cursor-pointer"
              >
                <Send className="w-4 h-4" />
                حفظ التعديلات وإعادة إرسال الطلب
              </button>
            </div>
          )}

          {/* EXTERNAL BENEFICIARY: AWAITING PAYMENT CARD */}
          {!isAdmin && benStatus === "AWAITING_PAYMENT" && (
            <div className="bg-violet-50 border-2 border-violet-300 rounded-xl p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="w-11 h-11 rounded-xl bg-violet-100 text-violet-700 flex items-center justify-center shrink-0">
                    <CreditCard className="w-6 h-6" />
                  </div>
                  <div className="space-y-1">
                    <h2 className="text-base font-extrabold text-violet-950">
                      بانتظار سداد رسوم الخدمة
                    </h2>
                    <p className="text-xs text-violet-800 leading-relaxed">
                      تمت دراسة طلبك مبدئياً وإصدار فاتورة سداد إلكترونية. بعد السداد والتحقق سيعود
                      الطلب تلقائياً للجهة المختصة لاستكمال المعالجة.
                    </p>
                  </div>
                </div>
                <span className="px-3 py-1 rounded-full bg-white border border-violet-200 text-violet-800 text-xs font-bold">
                  حالة الفاتورة: {reqData.paymentStatus === "PAID" ? "مسددة" : "غير مسددة"}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-white rounded-xl border border-violet-200 p-4 text-xs">
                <div>
                  <div className="text-slate-500">رقم فاتورة سداد</div>
                  <div className="font-mono font-extrabold text-slate-900 text-base mt-1">
                    {reqData.paymentInvoiceNo || "—"}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">المبلغ المطلوب سداده</div>
                  <div className="font-extrabold text-[#1B8354] text-base mt-1">
                    {reqData.paymentAmount ?? 0} ريال سعودي
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href={`/requests/${reqData.id}/pay`}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#1B8354] hover:bg-[#146C43] text-white text-xs font-bold transition shadow-xs"
                >
                  <CreditCard className="w-4 h-4" />
                  <span>سداد الرسوم الآن (محاكي الدفع)</span>
                </Link>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runAction("CONFIRM_PAYMENT")}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-violet-300 bg-white hover:bg-violet-100 text-violet-900 text-xs font-bold transition cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>التحقق السريع من السداد (سداد / WSO2)</span>
                </button>
              </div>
            </div>
          )}

          {/* EXTERNAL BENEFICIARY: PAID RECEIPT & TAX INVOICE CARD */}
          {!isAdmin && reqData.paymentStatus === "PAID" && (
            <div className="bg-[#F0F7F4] border border-emerald-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#1B8354] text-white flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div className="space-y-0.5 text-xs">
                  <div className="font-extrabold text-[#0B4F32] text-sm">
                    تم سداد رسوم الخدمة ({reqData.paymentAmount ?? 0} ر.س)
                  </div>
                  <div className="text-slate-600">
                    الرقم المرجعي للدفع:{" "}
                    <span className="font-mono font-extrabold text-slate-900">
                      {reqData.paymentRef || "—"}
                    </span>
                    {reqData.paymentInvoiceNo && (
                      <>
                        {" "}• رقم الفاتورة:{" "}
                        <span className="font-mono font-bold text-slate-800">
                          {reqData.paymentInvoiceNo}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>
              <Link
                href={`/requests/${reqData.id}/invoice`}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#182A36] hover:bg-slate-800 text-white text-xs font-bold transition"
              >
                <FileText className="w-4 h-4" />
                <span>طباعة الفاتورة الضريبية</span>
              </Link>
            </div>
          )}

          {/* EXTERNAL BENEFICIARY: COMPLETED CARD (Sub-status + Final Approver Message ONLY) */}
          {!isAdmin && benStatus === "COMPLETED" && (
            <div
              className={`rounded-xl border-2 p-6 space-y-3 ${
                reqData.finalOutcomeLabel === "مرفوض"
                  ? "bg-rose-50 border-rose-200"
                  : reqData.finalOutcomeLabel === "مغلق"
                    ? "bg-slate-50 border-slate-300"
                    : "bg-[#F0F7F4] border-[#1B8354]/40"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  {reqData.finalOutcomeLabel === "مرفوض" ? (
                    <XCircle className="w-6 h-6 text-rose-600 shrink-0" />
                  ) : (
                    <CheckCircle2 className="w-6 h-6 text-[#1B8354] shrink-0" />
                  )}
                  <h2 className="text-base font-extrabold text-slate-900">
                    تم الانتهاء من معالجة الطلب
                  </h2>
                </div>
                {reqData.finalOutcomeLabel && (
                  <span
                    className={`px-3.5 py-1 rounded-full text-xs font-bold ${
                      reqData.finalOutcomeLabel === "مرفوض"
                        ? "bg-rose-600 text-white"
                        : reqData.finalOutcomeLabel === "مغلق"
                          ? "bg-slate-700 text-white"
                          : "bg-[#1B8354] text-white"
                    }`}
                  >
                    النتيجة: {reqData.finalOutcomeLabel}
                  </span>
                )}
              </div>

              {reqData.finalDecisionMessage ? (
                <div className="p-4 rounded-lg bg-white border border-slate-200 text-xs space-y-1">
                  <div className="font-bold text-slate-600">
                    {reqData.finalOutcomeLabel === "مرفوض"
                      ? "سبب الرفض / رسالة الاعتماد النهائي:"
                      : "رسالة الاعتماد النهائي:"}
                  </div>
                  <p className="text-slate-900 text-sm leading-relaxed whitespace-pre-wrap">
                    {reqData.finalDecisionMessage}
                  </p>
                </div>
              ) : (
                <p className="text-xs text-slate-600">
                  تم إغلاق الطلب وإتمام كافة الإجراءات لدى الجهة المختصة.
                </p>
              )}
            </div>
          )}

          {/* OFFICIAL CERTIFICATE / PERMIT + QR VERIFICATION CARD (Both Admin & Beneficiary) */}
          {reqData.certificateNumber && (
            <div className="bg-white rounded-xl border-2 border-[#1B8354]/40 p-5 flex flex-wrap items-center justify-between gap-4 shadow-xs">
              <div className="flex items-start gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-[#E6F4EC] text-[#1B8354] flex items-center justify-center shrink-0">
                  <QrCode className="w-6 h-6" />
                </div>
                <div className="space-y-1 text-xs">
                  <h3 className="text-sm font-extrabold text-slate-900">
                    الشهادة / التصريح الإلكتروني الموثق
                  </h3>
                  <div className="flex flex-wrap items-center gap-3 text-slate-600">
                    <span>
                      رقم الوثيقة:{" "}
                      <strong className="font-mono text-[#146C43]">
                        {reqData.certificateNumber}
                      </strong>
                    </span>
                    {reqData.certificateIssuedAt && (
                      <span>
                        • الإصدار:{" "}
                        <strong className="font-mono">
                          {new Date(reqData.certificateIssuedAt).toLocaleDateString("ar-SA")}
                        </strong>
                      </span>
                    )}
                    {reqData.certificateExpiresAt && (
                      <span>
                        • الانتهاء:{" "}
                        <strong className="font-mono">
                          {new Date(reqData.certificateExpiresAt).toLocaleDateString("ar-SA")}
                        </strong>
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/verify/${encodeURIComponent(reqData.certificateNumber)}`}
                  target="_blank"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-emerald-300 bg-[#F0F7F4] hover:bg-emerald-100 text-[#146C43] text-xs font-bold transition"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  التحقق الفوري (QR)
                </Link>
                <Link
                  href={`/requests/${reqData.id}/certificate`}
                  target="_blank"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1B8354] hover:bg-[#146C43] text-white text-xs font-bold transition"
                >
                  <FileText className="w-3.5 h-3.5" />
                  عرض وتحميل الشهادة (PDF)
                </Link>
              </div>
            </div>
          )}

          {/* EXTERNAL BENEFICIARY: UNDER REVIEW CARD (No internal stages or logs shown) */}
          {!isAdmin && benStatus === "UNDER_REVIEW" && (
            <div className="bg-sky-50 border border-sky-200 rounded-xl p-5 flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-sky-700 shrink-0 mt-0.5" />
              <div className="text-xs space-y-1">
                <h2 className="text-sm font-extrabold text-sky-950">
                  طلبك تحت الإجراء حالياً
                </h2>
                <p className="text-sky-900 leading-relaxed">
                  يخضع الطلب حالياً للدراسة والمعالجة لدى الجهة المختصة، وسيتم إشعارك فور صدور القرار
                  النهائي أو في حال الحاجة لأي تعديل أو سداد رسوم من طرفك.
                </p>
              </div>
            </div>
          )}

          {/* WSO2 INTEGRATION OUTPUTS CARD — Admin Only */}
          {isAdmin && integrationEntries.length > 0 && (
            <div className="bg-white rounded-xl border border-indigo-200 overflow-hidden">
              <div className="bg-indigo-50 px-5 py-3.5 border-b border-indigo-100 flex items-center gap-2">
                <Cpu className="w-4 h-4 text-indigo-700" />
                <h2 className="text-sm font-bold text-indigo-900">
                  مخرجات التكامل الآلي عبر WSO2
                </h2>
              </div>
              <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                {integrationEntries.map(([key, item]) => (
                  <div
                    key={key}
                    className="p-3.5 rounded-lg bg-slate-50 border border-slate-200"
                  >
                    <div className="text-slate-500">{item.label}</div>
                    <div className="font-extrabold text-slate-900 text-sm mt-1">
                      {String(item.value)}
                    </div>
                    <div className="text-[10px] text-indigo-600 mt-1">{item.stepName}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* COMPLETED STAGE FORMS (Internal Employee Forms / Visit Reports) — Admin Only */}
          {isAdmin && (() => {
            const submissions = Object.values(reqData.stageFormData || {})
              .filter((sub) => sub.fields.length > 0);

            if (submissions.length === 0) return null;

            return (
              <div className="bg-white rounded-xl border border-emerald-200 overflow-hidden">
                <div className="bg-[#F0F7F4] px-5 py-3.5 border-b border-emerald-200 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ClipboardList className="w-4 h-4 text-[#1B8354]" />
                    <h2 className="text-sm font-bold text-[#146C43]">
                      {isAdmin
                        ? "النماذج والتقارير المعبّأة في مراحل المعالجة"
                        : "تحديثات المعالجة والزيارات الميدانية"}
                    </h2>
                  </div>
                  <span className="text-[11px] font-bold text-[#146C43] bg-white px-2.5 py-0.5 rounded-full border border-emerald-200">
                    {submissions.length} {submissions.length === 1 ? "مرحلة" : "مراحل"}
                  </span>
                </div>
                <div className="p-5 space-y-5 text-xs">
                  {submissions.map((sub) => (
                    <div
                      key={sub.stageCode}
                      className="rounded-xl border border-slate-200 bg-slate-50/60 overflow-hidden"
                    >
                      <div className="px-4 py-2.5 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                        <span className="font-extrabold text-slate-900">{sub.stageName}</span>
                        <div className="flex items-center gap-2 text-[11px] text-slate-500">
                          {isAdmin && <span>بواسطة: {sub.actorName}</span>}
                          {isAdmin && <span>•</span>}
                          <span className="font-mono">
                            {new Date(sub.submittedAt).toLocaleString("ar-SA")}
                          </span>
                        </div>
                      </div>
                      <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {sub.fields.map((fld) => (
                          <div
                            key={fld.key}
                            className={`p-3 rounded-lg bg-white border border-slate-200 ${
                              fld.type === "textarea" || fld.type === "map"
                                ? "sm:col-span-2"
                                : ""
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 mb-1">
                              <span className="text-slate-500 font-semibold">{fld.label}</span>
                              {isAdmin && fld.visibleToBeneficiary && (
                                <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-sky-700 bg-sky-50 px-1.5 py-0.5 rounded">
                                  <Eye className="w-2.5 h-2.5" />
                                  ظاهر للمستفيد
                                </span>
                              )}
                            </div>
                            {fld.type === "map" ? (
                              <MapValueDisplay value={fld.value} />
                            ) : fld.type === "checkbox" ? (
                              <div className="font-bold text-slate-900">
                                {fld.value ? "نعم" : "لا"}
                              </div>
                            ) : fld.type === "datetime" && typeof fld.value === "string" ? (
                              <div className="font-bold text-slate-900 font-mono">
                                {fld.value.replace("T", " ")}
                              </div>
                            ) : (
                              <div className="font-bold text-slate-900 whitespace-pre-wrap">
                                {String(fld.value ?? "—")}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

          {/* SUBMITTED DYNAMIC FORM DATA */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="bg-[#F8FAF9] px-5 py-3.5 border-b border-slate-200 flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#1B8354]" />
              <h2 className="text-sm font-bold text-slate-900">البيانات المدخلة في الطلب</h2>
            </div>
            <div className="p-5 space-y-6 text-xs">
              {(() => {
                const rulesEval = evaluateBusinessRules(
                  reqData.businessRulesSnapshot,
                  reqData.formData,
                  reqData.applicantType
                );
                return reqData.formSchemaSnapshot
                  .filter((fStep) => !rulesEval.hiddenSteps.has(fStep.id))
                  .map((fStep) => (
                    <div key={fStep.id} className="space-y-3">
                      <h3 className="font-bold text-[#1B8354] border-b border-slate-100 pb-1.5">
                        {fStep.title}
                      </h3>
                      {fStep.sections
                        .filter((sec) => !rulesEval.hiddenSections.has(sec.id))
                        .map((sec) => {
                          const visibleFields = sec.fields.filter(
                            (fld) => !fld.hidden && !rulesEval.hiddenFields.has(fld.key)
                          );
                          if (sec.isRepeatable) {
                            const rows = Array.isArray(reqData.formData[sec.id])
                              ? (reqData.formData[sec.id] as Array<Record<string, unknown>>)
                              : [];
                            return (
                              <div key={sec.id} className="space-y-2">
                                <div className="font-bold text-slate-800 flex items-center justify-between">
                                  <span>{sec.title}</span>
                                  <span className="text-[11px] text-[#1B8354]">
                                    ({rows.length} سجلات)
                                  </span>
                                </div>
                                <div className="overflow-x-auto border border-slate-200 rounded-lg">
                                  <table className="w-full text-right text-xs">
                                    <thead className="bg-[#F4F6F5] border-b border-slate-200 text-slate-600">
                                      <tr>
                                        <th className="py-2 px-3 font-bold">#</th>
                                        {visibleFields.map((fld) => (
                                          <th key={fld.id} className="py-2 px-3 font-bold">
                                            {fld.label}
                                          </th>
                                        ))}
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                      {rows.length === 0 ? (
                                        <tr>
                                          <td
                                            colSpan={visibleFields.length + 1}
                                            className="py-4 text-center text-slate-400"
                                          >
                                            لا توجد سجلات مضافة
                                          </td>
                                        </tr>
                                      ) : (
                                        rows.map((row, rIdx) => (
                                          <tr key={rIdx}>
                                            <td className="py-2.5 px-3 font-mono text-slate-500">
                                              {rIdx + 1}
                                            </td>
                                            {visibleFields.map((fld) => {
                                              const val = row[fld.key];
                                              if (fld.type === "map") {
                                                return (
                                                  <td
                                                    key={fld.id}
                                                    className="py-2.5 px-3 font-semibold text-slate-800"
                                                  >
                                                    <MapValueDisplay value={val} />
                                                  </td>
                                                );
                                              }
                                              const display =
                                                fld.type === "checkbox"
                                                  ? val
                                                    ? "نعم"
                                                    : "لا"
                                                  : val !== undefined && val !== ""
                                                    ? String(val)
                                                    : "—";
                                              return (
                                                <td
                                                  key={fld.id}
                                                  className="py-2.5 px-3 font-semibold text-slate-800"
                                                >
                                                  {display}
                                                </td>
                                              );
                                            })}
                                          </tr>
                                        ))
                                      )}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            );
                          }

                          return (
                            <div key={sec.id} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                              {visibleFields.map((fld) => {
                                const val = reqData.formData[fld.key];
                                if (fld.type === "map") {
                                  return (
                                    <div
                                      key={fld.id}
                                      className="sm:col-span-2 p-3 rounded-lg bg-slate-50"
                                    >
                                      <div className="text-slate-500 font-semibold">
                                        {fld.label}
                                      </div>
                                      <MapValueDisplay value={val} />
                                    </div>
                                  );
                                }
                                const display =
                                  fld.type === "checkbox"
                                    ? val
                                      ? "نعم"
                                      : "لا"
                                    : val !== undefined && val !== ""
                                      ? String(val)
                                      : "—";
                                return (
                                  <div key={fld.id} className="p-3 rounded-lg bg-slate-50">
                                    <div className="text-slate-500">{fld.label}</div>
                                    <div className="font-bold text-slate-900 mt-0.5">{display}</div>
                                  </div>
                                );
                              })}
                            </div>
                          );
                        })}
                    </div>
                  ));
              })()}
            </div>
          </div>
        </div>

        {/* Left 4 cols: Chronological Audit & WSO2 Logs Timeline — Admin Only */}
        {isAdmin && (
          <aside className="lg:col-span-4 bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="bg-[#F8FAF9] px-5 py-3.5 border-b border-slate-200 flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#1B8354]" />
              <h2 className="text-sm font-bold text-slate-900">
                سجل الحركات وتكاملات WSO2 ({reqData.logs?.length || 0})
              </h2>
            </div>
            <div className="p-5 space-y-4">
              {(reqData.logs || []).map((log) => {
                const hasPayload = Boolean(log.payloadSnapshot);
                const isOpen = expandedLogId === log.id;
                return (
                  <div
                    key={log.id}
                    className="border-r-2 border-[#1B8354] pr-3.5 pb-1 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">{log.stepName}</span>
                      <span className="text-[10px] text-slate-400 font-mono">
                        {new Date(log.createdAt).toLocaleTimeString("ar-SA", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-600">
                      {log.actorName} — <span className="text-slate-400">{log.actorRole}</span>
                    </div>
                    {log.comment && <p className="text-slate-700 leading-relaxed">{log.comment}</p>}

                    {hasPayload && (
                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={() => setExpandedLogId(isOpen ? null : log.id)}
                          className="inline-flex items-center gap-1 text-[11px] text-indigo-700 font-bold hover:underline cursor-pointer"
                        >
                          {isOpen ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                          عرض سجل WSO2 (Request / Response)
                        </button>
                        {isOpen && (
                          <pre
                            dir="ltr"
                            className="mt-2 p-2.5 rounded-lg bg-[#182A36] text-emerald-200 text-[10px] overflow-x-auto"
                          >
                            {JSON.stringify(JSON.parse(log.payloadSnapshot!), null, 2)}
                          </pre>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </aside>
        )}
      </section>
    </div>
  );
}
