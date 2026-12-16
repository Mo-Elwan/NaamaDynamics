"use client";

import React from "react";
import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Flag,
  PauseCircle,
  PlayCircle,
  RotateCcw,
  UserCheck,
  XCircle,
  Cpu,
} from "lucide-react";
import { isForwardWorkflowStage } from "@/lib/workflow-utils";

export interface FlowchartStage {
  id: string;
  order: number;
  code: string;
  nameAr: string;
  actorType: string;
  isStart: boolean;
  isEnd: boolean;
  beneficiaryStatus?: string;
}

interface WorkflowVisualFlowchartProps {
  stages: FlowchartStage[];
  selectedStageId: string;
  onSelectStage: (stageId: string) => void;
}

function getStageVisualMeta(st: FlowchartStage) {
  const code = st.code.toLowerCase();
  const name = st.nameAr || "";
  if (st.beneficiaryStatus === "AWAITING_PAYMENT" || code.includes("payment") || name.includes("سداد") || name.includes("دفع")) {
    return {
      cardCls: "bg-violet-50/80 border-violet-300 text-violet-950",
      badgeCls: "bg-violet-600 text-white",
      icon: CreditCard,
      tag: "بانتظار الدفع",
    };
  }
  if (st.actorType === "BENEFICIARY" || code.includes("return") || name.includes("معاد") || name.includes("إرجاع")) {
    return {
      cardCls: "bg-amber-50/90 border-amber-300 text-amber-950",
      badgeCls: "bg-amber-500 text-white",
      icon: RotateCcw,
      tag: "إرجاع للمستفيد",
    };
  }
  if (code.includes("reject") || name.includes("مرفوض") || name.includes("رفض")) {
    return {
      cardCls: "bg-rose-50/90 border-rose-300 text-rose-950",
      badgeCls: "bg-rose-600 text-white",
      icon: XCircle,
      tag: "رفض نهائي",
    };
  }
  if (code.includes("hold") || name.includes("معلق")) {
    return {
      cardCls: "bg-slate-100 border-slate-300 text-slate-800",
      badgeCls: "bg-slate-600 text-white",
      icon: PauseCircle,
      tag: "تعليق مؤقت",
    };
  }
  if (st.isEnd) {
    return {
      cardCls: "bg-[#F0F7F4] border-[#1B8354]/50 text-[#146C43]",
      badgeCls: "bg-[#1B8354] text-white",
      icon: CheckCircle2,
      tag: "نهاية المسار",
    };
  }
  if (st.isStart) {
    return {
      cardCls: "bg-[#F0F7F4] border-[#1B8354]/60 text-slate-900",
      badgeCls: "bg-[#1B8354] text-white",
      icon: PlayCircle,
      tag: "بداية المسار",
    };
  }
  if (st.actorType === "WSO2") {
    return {
      cardCls: "bg-indigo-50/70 border-indigo-300 text-indigo-950",
      badgeCls: "bg-indigo-600 text-white",
      icon: Cpu,
      tag: "تكامل آلي",
    };
  }
  return {
    cardCls: "bg-sky-50/60 border-sky-200 text-slate-900",
    badgeCls: "bg-sky-600 text-white",
    icon: UserCheck,
    tag: "معالجة موظف",
  };
}

export function WorkflowVisualFlowchart({
  stages,
  selectedStageId,
  onSelectStage,
}: WorkflowVisualFlowchartProps) {
  const forwardStages = stages.filter((st) => isForwardWorkflowStage(st));
  const branchStages = stages.filter((st) => !isForwardWorkflowStage(st));

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-4">
      {/* Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] border-b border-slate-100 pb-2.5">
        <span className="font-bold text-slate-600">
          المخطط التفاعلي لمسار العمل (اضغط على أي مرحلة لتحريرها):
        </span>
        <div className="flex flex-wrap items-center gap-3 text-slate-500">
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#1B8354]" />
            بداية / نهاية
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-sky-600" />
            معالجة موظف
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-violet-600" />
            دفع رسوم
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
            إرجاع للمستفيد
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-600" />
            رفض
          </span>
        </div>
      </div>

      {/* Main Forward Flow */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {forwardStages.map((st, idx) => {
          const meta = getStageVisualMeta(st);
          const Icon = meta.icon;
          const active = st.id === selectedStageId;
          return (
            <React.Fragment key={st.id}>
              <button
                type="button"
                onClick={() => onSelectStage(st.id)}
                className={`relative shrink-0 min-w-[155px] max-w-[205px] px-3.5 py-2.5 rounded-xl border-2 text-right transition cursor-pointer ${
                  active
                    ? "ring-2 ring-[#1B8354] border-[#1B8354] bg-[#F0F7F4] shadow-sm"
                    : `${meta.cardCls} hover:border-[#1B8354]/70`
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span
                    className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-extrabold ${meta.badgeCls}`}
                  >
                    {st.order}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold opacity-80">
                    <Icon className="w-3 h-3" />
                    {meta.tag}
                  </span>
                </div>
                <div className="font-extrabold text-xs leading-snug line-clamp-2">
                  {st.nameAr}
                </div>
              </button>
              {idx < forwardStages.length - 1 && (
                <ArrowLeft className="w-4 h-4 text-[#1B8354] shrink-0" />
              )}
            </React.Fragment>
          );
        })}

        {forwardStages.length > 0 && (
          <>
            <ArrowLeft className="w-4 h-4 text-slate-300 shrink-0" />
            <div className="shrink-0 px-3 py-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 text-slate-500 text-[11px] font-bold flex items-center gap-1.5">
              <Flag className="w-3.5 h-3.5 text-[#1B8354]" />
              نهاية المسار
            </div>
          </>
        )}
      </div>

      {/* Exception / Branch Stages (Return, Payment, Hold, Reject) */}
      {branchStages.length > 0 && (
        <div className="pt-2 border-t border-dashed border-slate-200 flex flex-wrap items-center gap-2.5">
          <span className="text-[11px] font-bold text-slate-400 ml-1">
            تفرعات المسار (إرجاع / تعليق / رفض):
          </span>
          {branchStages.map((st) => {
            const meta = getStageVisualMeta(st);
            const Icon = meta.icon;
            const active = st.id === selectedStageId;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => onSelectStage(st.id)}
                className={`px-3 py-2 rounded-xl border-2 text-right transition cursor-pointer flex items-center gap-2 ${
                  active
                    ? "ring-2 ring-[#1B8354] border-[#1B8354] shadow-sm"
                    : `${meta.cardCls} hover:opacity-90`
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-extrabold shrink-0 ${meta.badgeCls}`}
                >
                  {st.order}
                </span>
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <div>
                  <div className="font-bold text-[11px] leading-tight">{st.nameAr}</div>
                  <div className="text-[9px] opacity-75">{meta.tag}</div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
