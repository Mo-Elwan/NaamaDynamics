"use client";

import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  CreditCard,
  PauseCircle,
  PlayCircle,
  RotateCcw,
  UserCheck,
  XCircle,
  Cpu,
} from "lucide-react";
import { isForwardWorkflowStage } from "@/lib/workflow-utils";

export interface FlowchartTransition {
  id: string;
  order?: number;
  actionCode: string;
  actionNameAr: string;
  actionColor: string;
  toStageCode: string;
  toStageNameAr?: string;
  isActive?: boolean;
}

export interface FlowchartStage {
  id: string;
  order: number;
  code: string;
  nameAr: string;
  actorType: string;
  isStart: boolean;
  isEnd: boolean;
  beneficiaryStatus?: string;
  transitions?: FlowchartTransition[];
}

interface WorkflowVisualFlowchartProps {
  stages: FlowchartStage[];
  selectedStageId: string;
  onSelectStage: (stageId: string) => void;
}

function getStageVisualMeta(st: FlowchartStage) {
  const code = st.code.toLowerCase();
  const name = st.nameAr || "";
  if (
    st.beneficiaryStatus === "AWAITING_PAYMENT" ||
    code.includes("payment") ||
    name.includes("سداد") ||
    name.includes("دفع")
  ) {
    return {
      cardCls: "bg-violet-50/90 border-violet-300 text-violet-950",
      badgeCls: "bg-violet-600 text-white",
      icon: CreditCard,
      tag: "بانتظار الدفع",
    };
  }
  if (
    st.actorType === "BENEFICIARY" ||
    code.includes("return") ||
    name.includes("معاد") ||
    name.includes("إرجاع")
  ) {
    return {
      cardCls: "bg-amber-50/95 border-amber-300 text-amber-950",
      badgeCls: "bg-amber-500 text-white",
      icon: RotateCcw,
      tag: "إرجاع للمستفيد",
    };
  }
  if (code.includes("reject") || name.includes("مرفوض") || name.includes("رفض")) {
    return {
      cardCls: "bg-rose-50/95 border-rose-300 text-rose-950",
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
      cardCls: "bg-[#F0F7F4] border-[#1B8354]/60 text-[#146C43]",
      badgeCls: "bg-[#1B8354] text-white",
      icon: CheckCircle2,
      tag: "نهاية المسار",
    };
  }
  if (st.isStart) {
    return {
      cardCls: "bg-[#F0F7F4] border-[#1B8354]/70 text-slate-900",
      badgeCls: "bg-[#1B8354] text-white",
      icon: PlayCircle,
      tag: "بداية المسار",
    };
  }
  if (st.actorType === "WSO2") {
    return {
      cardCls: "bg-indigo-50/80 border-indigo-300 text-indigo-950",
      badgeCls: "bg-indigo-600 text-white",
      icon: Cpu,
      tag: "تكامل آلي",
    };
  }
  return {
    cardCls: "bg-sky-50/80 border-sky-200 text-slate-900",
    badgeCls: "bg-sky-600 text-white",
    icon: UserCheck,
    tag: "معالجة موظف",
  };
}

type EdgeKind = "main" | "return" | "payment" | "reject" | "hold" | "back";

function getEdgeStyle(
  tr: FlowchartTransition,
  fromRow: number,
  toRow: number,
  fromCol: number,
  toCol: number,
  toStage: FlowchartStage
): {
  kind: EdgeKind;
  stroke: string;
  markerId: string;
  dashed: boolean;
  pillCls: string;
} {
  const action = (tr.actionCode || "").toLowerCase();
  const toCode = (toStage.code || "").toLowerCase();
  const toName = toStage.nameAr || "";

  if (
    toStage.beneficiaryStatus === "AWAITING_PAYMENT" ||
    action.includes("payment") ||
    toCode.includes("payment") ||
    toName.includes("سداد") ||
    toName.includes("دفع")
  ) {
    return {
      kind: "payment",
      stroke: "#7c3aed",
      markerId: "arrow-violet",
      dashed: true,
      pillCls: "bg-violet-50 border-violet-300 text-violet-800",
    };
  }

  if (
    tr.actionColor === "rose" ||
    action.includes("reject") ||
    toCode.includes("reject") ||
    toName.includes("رفض") ||
    toName.includes("مرفوض")
  ) {
    return {
      kind: "reject",
      stroke: "#e11d48",
      markerId: "arrow-rose",
      dashed: true,
      pillCls: "bg-rose-50 border-rose-300 text-rose-800",
    };
  }

  if (
    action.includes("hold") ||
    toCode.includes("hold") ||
    toName.includes("معلق")
  ) {
    return {
      kind: "hold",
      stroke: "#64748b",
      markerId: "arrow-slate",
      dashed: true,
      pillCls: "bg-slate-100 border-slate-300 text-slate-700",
    };
  }

  if (
    tr.actionColor === "amber" ||
    action.includes("return") ||
    toStage.actorType === "BENEFICIARY" ||
    toCode.includes("return") ||
    toName.includes("معاد")
  ) {
    return {
      kind: "return",
      stroke: "#d97706",
      markerId: "arrow-amber",
      dashed: true,
      pillCls: "bg-amber-50 border-amber-300 text-amber-800",
    };
  }

  // Returning from a branch stage back to main path (e.g. resubmit or payment done)
  if (fromRow === 1 && toRow === 0) {
    return {
      kind: "main",
      stroke: "#0284c7",
      markerId: "arrow-sky",
      dashed: true,
      pillCls: "bg-sky-50 border-sky-300 text-sky-800",
    };
  }

  // Moving backward on main path
  if (fromRow === 0 && toRow === 0 && toCol < fromCol) {
    return {
      kind: "back",
      stroke: "#d97706",
      markerId: "arrow-amber",
      dashed: true,
      pillCls: "bg-amber-50 border-amber-300 text-amber-800",
    };
  }

  // Forward main path
  return {
    kind: "main",
    stroke: "#1B8354",
    markerId: "arrow-emerald",
    dashed: false,
    pillCls: "bg-emerald-50 border-emerald-300 text-[#146C43]",
  };
}

const NODE_W = 192;
const NODE_H = 74;
const COL_GAP = 86;
const PAD_X = 36;
const TOP_ARC_SPACE = 52;
const ROW_0_Y = TOP_ARC_SPACE;
const ROW_GAP = 108;
const ROW_1_Y = ROW_0_Y + NODE_H + ROW_GAP;
const BOTTOM_PAD = 42;

export function WorkflowVisualFlowchart({
  stages,
  selectedStageId,
  onSelectStage,
}: WorkflowVisualFlowchartProps) {
  const [hoveredStageId, setHoveredStageId] = useState<string | null>(null);
  const focusStageId = hoveredStageId || selectedStageId;

  const layout = useMemo(() => {
    const sorted = [...stages].sort((a, b) => a.order - b.order);
    const forwardStages = sorted.filter((st) => isForwardWorkflowStage(st));
    const branchStages = sorted.filter((st) => !isForwardWorkflowStage(st));

    const stageByCode = new Map<string, FlowchartStage>();
    for (const st of sorted) {
      stageByCode.set(st.code, st);
    }

    // Assign column indices to forward stages (0 = rightmost in RTL)
    const forwardColById = new Map<string, number>();
    forwardStages.forEach((st, idx) => {
      forwardColById.set(st.id, idx);
    });

    // Determine preferred column for each branch stage based on incoming forward stage
    const branchPreferredCol = new Map<string, number>();
    for (const br of branchStages) {
      let bestCol = 0;
      let found = false;
      for (const fw of forwardStages) {
        const hasEdge = (fw.transitions || []).some(
          (t) => t.isActive !== false && t.toStageCode === br.code
        );
        if (hasEdge) {
          bestCol = forwardColById.get(fw.id) ?? 0;
          found = true;
          break;
        }
      }
      if (!found) {
        bestCol = branchStages.indexOf(br);
      }
      branchPreferredCol.set(br.id, bestCol);
    }

    // Sort branch stages by preferred col so they line up cleanly under their source stage
    const orderedBranches = [...branchStages].sort(
      (a, b) =>
        (branchPreferredCol.get(a.id) ?? 0) -
        (branchPreferredCol.get(b.id) ?? 0)
    );

    const usedBranchCols = new Set<number>();
    const branchColById = new Map<string, number>();
    for (const br of orderedBranches) {
      let col = branchPreferredCol.get(br.id) ?? 0;
      while (usedBranchCols.has(col)) {
        col += 1;
      }
      usedBranchCols.add(col);
      branchColById.set(br.id, col);
    }

    const maxBranchCol =
      orderedBranches.length > 0
        ? Math.max(...Array.from(branchColById.values()))
        : -1;
    const totalCols = Math.max(forwardStages.length, maxBranchCol + 1, 1);
    const canvasW =
      PAD_X * 2 + totalCols * NODE_W + Math.max(0, totalCols - 1) * COL_GAP;
    const canvasH =
      branchStages.length > 0
        ? ROW_1_Y + NODE_H + BOTTOM_PAD
        : ROW_0_Y + NODE_H + BOTTOM_PAD;

    const posById = new Map<
      string,
      { x: number; y: number; row: number; col: number; stage: FlowchartStage }
    >();

    // RTL X coordinate: col 0 is on the rightmost side
    const colToX = (col: number) =>
      canvasW - PAD_X - NODE_W - col * (NODE_W + COL_GAP);

    forwardStages.forEach((st, idx) => {
      posById.set(st.id, {
        x: colToX(idx),
        y: ROW_0_Y,
        row: 0,
        col: idx,
        stage: st,
      });
    });

    orderedBranches.forEach((st) => {
      const col = branchColById.get(st.id) ?? 0;
      posById.set(st.id, {
        x: colToX(col),
        y: ROW_1_Y,
        row: 1,
        col,
        stage: st,
      });
    });

    // Build all directed edges from actual transitions
    interface BuiltEdge {
      id: string;
      fromId: string;
      toId: string;
      label: string;
      path: string;
      labelX: number;
      labelY: number;
      stroke: string;
      markerId: string;
      dashed: boolean;
      pillCls: string;
      isMainForward: boolean;
    }

    const edges: BuiltEdge[] = [];
    const pairCounts = new Map<string, number>();

    for (const fromStage of sorted) {
      const fromPos = posById.get(fromStage.id);
      if (!fromPos) continue;
      const activeTransitions = (fromStage.transitions || []).filter(
        (t) => t.isActive !== false
      );

      for (const tr of activeTransitions) {
        const toStage = stageByCode.get(tr.toStageCode);
        if (!toStage || toStage.id === fromStage.id) continue;
        const toPos = posById.get(toStage.id);
        if (!toPos) continue;

        const pairKey = `${fromStage.id}->${toStage.id}`;
        const dupIdx = pairCounts.get(pairKey) ?? 0;
        pairCounts.set(pairKey, dupIdx + 1);
        const dupOffset = dupIdx * 18;

        const style = getEdgeStyle(
          tr,
          fromPos.row,
          toPos.row,
          fromPos.col,
          toPos.col,
          toStage
        );

        let path = "";
        let labelX = 0;
        let labelY = 0;
        let isMainForward = false;

        if (fromPos.row === 0 && toPos.row === 0) {
          if (toPos.col === fromPos.col + 1 && dupIdx === 0) {
            // Direct adjacent step on main path (Right -> Left)
            const sx = fromPos.x;
            const sy = fromPos.y + NODE_H / 2;
            const ex = toPos.x + NODE_W + 6;
            const ey = toPos.y + NODE_H / 2;
            path = `M ${sx} ${sy} L ${ex} ${ey}`;
            labelX = (sx + ex) / 2;
            labelY = sy - 16;
            isMainForward = true;
          } else {
            // Skip-stage forward or backward curve above Row 0
            const sx = fromPos.x + NODE_W / 2 + dupOffset;
            const sy = fromPos.y;
            const ex = toPos.x + NODE_W / 2 + dupOffset;
            const ey = toPos.y - 6;
            const span = Math.abs(toPos.col - fromPos.col);
            const arcY = Math.max(10, ROW_0_Y - 26 - span * 8 - dupOffset);
            path = `M ${sx} ${sy} C ${sx} ${arcY}, ${ex} ${arcY}, ${ex} ${ey}`;
            labelX = (sx + ex) / 2;
            labelY = arcY + 4;
            isMainForward = toPos.col > fromPos.col;
          }
        } else if (fromPos.row === 0 && toPos.row === 1) {
          // Branching down from Main Path -> Alternative Path
          const sx = fromPos.x + NODE_W / 2 - 14 - dupOffset;
          const sy = fromPos.y + NODE_H;
          const ex = toPos.x + NODE_W / 2 - 14 - dupOffset;
          const ey = toPos.y - 6;
          const midY = (sy + ey) / 2;
          path = `M ${sx} ${sy} C ${sx} ${midY}, ${ex} ${midY}, ${ex} ${ey}`;
          labelX = (sx + ex) / 2 - (fromPos.col === toPos.col ? 26 : 0);
          labelY = midY - 4;
        } else if (fromPos.row === 1 && toPos.row === 0) {
          // Returning up from Alternative Path -> Main Path
          const sx = fromPos.x + NODE_W / 2 + 18 + dupOffset;
          const sy = fromPos.y;
          const ex = toPos.x + NODE_W / 2 + 18 + dupOffset;
          const ey = toPos.y + NODE_H + 6;
          const midY = (sy + ey) / 2;
          path = `M ${sx} ${sy} C ${sx} ${midY}, ${ex} ${midY}, ${ex} ${ey}`;
          labelX = (sx + ex) / 2 + (fromPos.col === toPos.col ? 30 : 0);
          labelY = midY + 12;
        } else {
          // Branch -> Branch (curve below Row 1)
          const sx = fromPos.x + NODE_W / 2;
          const sy = fromPos.y + NODE_H;
          const ex = toPos.x + NODE_W / 2;
          const ey = toPos.y + NODE_H + 6;
          const arcY = ROW_1_Y + NODE_H + 34 + dupOffset;
          path = `M ${sx} ${sy} C ${sx} ${arcY}, ${ex} ${arcY}, ${ex} ${ey}`;
          labelX = (sx + ex) / 2;
          labelY = arcY - 6;
        }

        edges.push({
          id: tr.id,
          fromId: fromStage.id,
          toId: toStage.id,
          label: tr.actionNameAr || tr.actionCode,
          path,
          labelX,
          labelY,
          stroke: style.stroke,
          markerId: style.markerId,
          dashed: style.dashed,
          pillCls: style.pillCls,
          isMainForward,
        });
      }
    }

    return {
      canvasW,
      canvasH,
      nodes: Array.from(posById.values()),
      edges,
      hasBranches: branchStages.length > 0,
    };
  }, [stages]);

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
      {/* Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] border-b border-slate-100 pb-2.5">
        <span className="font-bold text-slate-700">
          المخطط التفاعلي لمسار العمل (اضغط على أي مرحلة لعرض مساراتها وتحريرها):
        </span>
        <div className="flex flex-wrap items-center gap-3.5 text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-5 h-0.5 bg-[#1B8354] inline-block" />
            المسار الأساسي
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-5 border-t-2 border-dashed border-amber-600 inline-block" />
            إرجاع / مسار بديل
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-5 border-t-2 border-dashed border-violet-600 inline-block" />
            سداد رسوم
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-5 border-t-2 border-dashed border-sky-600 inline-block" />
            عودة للمسار
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-5 border-t-2 border-dashed border-rose-600 inline-block" />
            رفض
          </span>
        </div>
      </div>

      {/* Directed Graph Canvas */}
      <div className="overflow-x-auto pb-1" dir="ltr">
        <div
          className="relative mx-auto select-none"
          style={{ width: layout.canvasW, height: layout.canvasH }}
        >
          {/* Row Band Labels */}
          <div
            dir="rtl"
            className="absolute right-2 top-1 text-[10px] font-extrabold text-[#1B8354] bg-emerald-50/80 border border-emerald-200 px-2 py-0.5 rounded-md"
          >
            المسار الأساسي
          </div>
          {layout.hasBranches && (
            <div
              dir="rtl"
              style={{ top: ROW_1_Y - 26 }}
              className="absolute right-2 text-[10px] font-extrabold text-amber-800 bg-amber-50/90 border border-amber-200 px-2 py-0.5 rounded-md"
            >
              المسارات البديلة والاستثنائية (إرجاع / دفع / تعليق / رفض)
            </div>
          )}

          {/* SVG Arrows Layer */}
          <svg
            width={layout.canvasW}
            height={layout.canvasH}
            className="absolute inset-0 pointer-events-none"
          >
            <defs>
              {[
                { id: "arrow-emerald", color: "#1B8354" },
                { id: "arrow-amber", color: "#d97706" },
                { id: "arrow-violet", color: "#7c3aed" },
                { id: "arrow-rose", color: "#e11d48" },
                { id: "arrow-slate", color: "#64748b" },
                { id: "arrow-sky", color: "#0284c7" },
              ].map((m) => (
                <marker
                  key={m.id}
                  id={m.id}
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill={m.color} />
                </marker>
              ))}
            </defs>

            {layout.edges.map((edge) => {
              const isRelated =
                !focusStageId ||
                edge.fromId === focusStageId ||
                edge.toId === focusStageId;
              return (
                <path
                  key={edge.id}
                  d={edge.path}
                  fill="none"
                  stroke={edge.stroke}
                  strokeWidth={isRelated ? (edge.isMainForward ? 2.5 : 2) : 1.5}
                  strokeDasharray={edge.dashed ? "6 4" : undefined}
                  markerEnd={`url(#${edge.markerId})`}
                  opacity={isRelated ? 0.95 : 0.25}
                  className="transition-opacity duration-150"
                />
              );
            })}
          </svg>

          {/* Edge Action Labels */}
          {layout.edges.map((edge) => {
            const isRelated =
              !focusStageId ||
              edge.fromId === focusStageId ||
              edge.toId === focusStageId;
            return (
              <div
                key={`lbl-${edge.id}`}
                dir="rtl"
                style={{
                  left: edge.labelX,
                  top: edge.labelY,
                  transform: "translate(-50%, -50%)",
                }}
                className={`absolute z-10 px-1.5 py-0.5 rounded-full border text-[9px] font-bold whitespace-nowrap shadow-xs pointer-events-none transition-opacity duration-150 ${
                  edge.pillCls
                } ${isRelated ? "opacity-100" : "opacity-30"}`}
              >
                {edge.label}
              </div>
            );
          })}

          {/* Stage Nodes */}
          {layout.nodes.map(({ x, y, stage }) => {
            const meta = getStageVisualMeta(stage);
            const Icon = meta.icon;
            const active = stage.id === selectedStageId;
            return (
              <button
                key={stage.id}
                type="button"
                dir="rtl"
                onClick={() => onSelectStage(stage.id)}
                onMouseEnter={() => setHoveredStageId(stage.id)}
                onMouseLeave={() => setHoveredStageId(null)}
                style={{ left: x, top: y, width: NODE_W, height: NODE_H }}
                className={`absolute z-20 px-3 py-2 rounded-xl border-2 text-right transition cursor-pointer flex flex-col justify-between ${
                  active
                    ? "ring-2 ring-[#1B8354] border-[#1B8354] bg-[#F0F7F4] shadow-md"
                    : `${meta.cardCls} hover:border-[#1B8354]/80 hover:shadow-sm`
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span
                    className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-extrabold shrink-0 ${meta.badgeCls}`}
                  >
                    {stage.order}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold opacity-85 truncate">
                    <Icon className="w-3 h-3 shrink-0" />
                    {meta.tag}
                  </span>
                </div>
                <div className="font-extrabold text-[11px] leading-snug line-clamp-2">
                  {stage.nameAr}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
