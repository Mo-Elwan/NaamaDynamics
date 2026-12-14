"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Briefcase, ArrowLeft, UserCheck, AlertTriangle, CheckCircle2 } from "lucide-react";
import type { ParsedRequest } from "@/lib/types";
import { BENEFICIARY_LABELS, REQUEST_STATUS_META } from "@/lib/types";

export default function EmployeeInboxPage() {
  const [requests, setRequests] = useState<ParsedRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterMode, setFilterMode] = useState<"ACTIONABLE" | "ALL">("ACTIONABLE");

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const res = await fetch("/api/requests");
        setRequests((await res.json()) as ParsedRequest[]);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const displayed =
    filterMode === "ACTIONABLE"
      ? requests.filter(
          (r) => r.status === "IN_PROGRESS" || r.status === "INTEGRATION_FAILED"
        )
      : requests;

  const pendingCount = requests.filter(
    (r) => r.status === "IN_PROGRESS" || r.status === "INTEGRATION_FAILED"
  ).length;
  const completedCount = requests.filter((r) => r.status === "COMPLETED").length;

  return (
    <div>
      <section className="bg-[#182A36] text-white border-b border-slate-700">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="text-xs text-slate-300 mb-1.5">منصة نما › بوابة موظف المعالجة</div>
              <h1 className="text-2xl sm:text-3xl font-extrabold flex items-center gap-2.5">
                <Briefcase className="w-7 h-7 text-[#4ADE80]" />
                صندوق مهام المعالجة (Workflow Inbox)
              </h1>
              <p className="text-xs text-slate-300 mt-1.5">
                استعرض الطلبات الواصلة لخطوات المراجعة البشرية، ونفّذ إجراءات الموافقة أو الرفض أو
                الإرجاع للمستفيد مع تشغيل خطوات تكامل WSO2 تلقائياً.
              </p>
            </div>

            <div className="flex items-center gap-3 text-xs">
              <div className="px-4 py-2.5 rounded-lg bg-white/10 border border-white/15">
                <div className="text-slate-300">بانتظار الإجراء</div>
                <div className="text-xl font-extrabold text-[#4ADE80]">{pendingCount}</div>
              </div>
              <div className="px-4 py-2.5 rounded-lg bg-white/10 border border-white/15">
                <div className="text-slate-300">الطلبات المكتملة</div>
                <div className="text-xl font-extrabold text-white">{completedCount}</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setFilterMode("ACTIONABLE")}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
              filterMode === "ACTIONABLE"
                ? "bg-[#1B8354] text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            المهام بانتظار الإجراء ({pendingCount})
          </button>
          <button
            onClick={() => setFilterMode("ALL")}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
              filterMode === "ALL"
                ? "bg-[#1B8354] text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            جميع الطلبات ({requests.length})
          </button>
        </div>

        {loading ? (
          <div className="h-48 bg-slate-100 rounded-xl animate-pulse" />
        ) : displayed.length === 0 ? (
          <div className="text-center py-16 bg-slate-50 rounded-xl border border-dashed border-slate-300 text-sm text-slate-600">
            <CheckCircle2 className="w-10 h-10 text-[#1B8354] mx-auto mb-2" />
            لا توجد مهام معلقة حالياً!
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {displayed.map((r) => {
              const currentStep = r.workflowSnapshot[r.currentStepIndex];
              const meta = REQUEST_STATUS_META[r.status] || REQUEST_STATUS_META.IN_PROGRESS;
              return (
                <div
                  key={r.id}
                  className="bg-white rounded-xl border border-slate-200 hover:border-[#1B8354]/60 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-extrabold text-sm text-slate-900">
                        #{r.requestNumber}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${meta.bg} ${meta.text}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                        {meta.label}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[11px] font-semibold">
                        {BENEFICIARY_LABELS[r.applicantType]}
                      </span>
                    </div>

                    <h2 className="text-base font-bold text-slate-900">{r.serviceName}</h2>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
                      <span>
                        المستفيد: <strong>{r.applicantName}</strong> ({r.applicantNationalId})
                      </span>
                      {currentStep && r.status === "IN_PROGRESS" && (
                        <span className="inline-flex items-center gap-1 text-[#1B8354] font-semibold">
                          <UserCheck className="w-3.5 h-3.5" />
                          المرحلة الحالية ({r.currentStepIndex + 1}/{r.workflowSnapshot.length}):{" "}
                          {currentStep.name} ({currentStep.assignedRole || "مراجع"})
                        </span>
                      )}
                      {r.status === "INTEGRATION_FAILED" && (
                        <span className="inline-flex items-center gap-1 text-rose-600 font-semibold">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          فشل التكامل في خطوة: {currentStep?.name}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="shrink-0">
                    <Link
                      href={`/requests/${r.id}`}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#1B8354] hover:bg-[#146C43] text-white text-xs font-bold transition"
                    >
                      <span>معالجة وعرض التفاصيل</span>
                      <ArrowLeft className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
