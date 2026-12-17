"use client";

import React, { useMemo, useState } from "react";
import {
  Check,
  CreditCard,
  FileText,
  Flag,
  Pause,
  RotateCcw,
  Search,
  Settings,
  Target,
  X,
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
  actors?: Array<{ group?: { nameAr?: string } }>;
}

interface WorkflowVisualFlowchartProps {
  stages: FlowchartStage[];
  selectedStageId: string;
  onSelectStage: (stageId: string) => void;
}

type StageThemeKind =
  | "start"
  | "processing_first"
  | "processing"
  | "wso2"
  | "accepted"
  | "return"
  | "payment"
  | "hold"
  | "reject";

function classifyStageTheme(
  st: FlowchartStage,
  lane: -1 | 0 | 1,
  mainIdx: number
): {
  kind: StageThemeKind;
  cardCls: string;
  numBadgeCls: string;
  topIconWrapCls?: string;
  iconColorCls: string;
  Icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  subtitle: string;
} {
  const code = (st.code || "").toLowerCase();
  const name = st.nameAr || "";
  const groupName = st.actors?.[0]?.group?.nameAr;

  if (
    st.beneficiaryStatus === "AWAITING_PAYMENT" ||
    code.includes("payment") ||
    name.includes("سداد") ||
    name.includes("دفع")
  ) {
    return {
      kind: "payment",
      cardCls: "bg-[#FAF8FF] border-[#C4B5FD]",
      numBadgeCls: "bg-violet-600 text-white",
      topIconWrapCls: "bg-violet-100 text-violet-700 border border-violet-200",
      iconColorCls: "text-violet-700",
      Icon: CreditCard,
      subtitle: "سداد الرسوم",
    };
  }

  if (
    st.actorType === "BENEFICIARY" ||
    st.beneficiaryStatus === "RETURNED_TO_BENEFICIARY" ||
    code.includes("return") ||
    name.includes("معاد") ||
    name.includes("إرجاع")
  ) {
    return {
      kind: "return",
      cardCls: "bg-[#FFFDF4] border-[#FCD34D]",
      numBadgeCls: "bg-[#F59E0B] text-white",
      topIconWrapCls: "bg-[#FEF3C7] text-[#D97706] border border-amber-200",
      iconColorCls: "text-[#D97706]",
      Icon: RotateCcw,
      subtitle: "للاستكمال",
    };
  }

  if (code.includes("reject") || name.includes("مرفوض") || name.includes("رفض")) {
    return {
      kind: "reject",
      cardCls: "bg-[#FFF5F5] border-[#FDA4AF]",
      numBadgeCls: "bg-[#DC2626] text-white",
      topIconWrapCls: "bg-[#FFE4E6] text-[#DC2626] border border-rose-200",
      iconColorCls: "text-[#DC2626]",
      Icon: X,
      subtitle: groupName || "موظفو الإدارة",
    };
  }

  if (code.includes("hold") || name.includes("معلق") || lane !== 0) {
    return {
      kind: "hold",
      cardCls: "bg-[#FFFDF4] border-[#FCD34D]",
      numBadgeCls: "bg-[#F59E0B] text-white",
      topIconWrapCls: "bg-[#FEF3C7] text-[#D97706] border border-amber-200",
      iconColorCls: "text-[#D97706]",
      Icon: Pause,
      subtitle: groupName || "موظفو الإدارة",
    };
  }

  if (st.isStart) {
    return {
      kind: "start",
      cardCls: "bg-[#F2FAF6] border-[#34D399]",
      numBadgeCls: "bg-[#1B8354] text-white",
      iconColorCls: "text-[#1B8354]",
      Icon: FileText,
      subtitle: groupName || "بانتظار المراجعة",
    };
  }

  if (st.isEnd) {
    return {
      kind: "accepted",
      cardCls: "bg-[#F2FAF6] border-[#86EFAC]",
      numBadgeCls: "bg-[#1B8354] text-white",
      iconColorCls: "text-[#1B8354]",
      Icon: Check,
      subtitle: groupName || "موظفو الإدارة",
    };
  }

  if (st.actorType === "WSO2") {
    return {
      kind: "wso2",
      cardCls: "bg-indigo-50/70 border-indigo-300",
      numBadgeCls: "bg-indigo-600 text-white",
      iconColorCls: "text-indigo-600",
      Icon: Cpu,
      subtitle: "تكامل آلي WSO2",
    };
  }

  return {
    kind: mainIdx <= 1 ? "processing_first" : "processing",
    cardCls: "bg-[#F4F8FD] border-[#93C5FD]",
    numBadgeCls: "bg-[#0B6BCB] text-white",
    iconColorCls: "text-[#0B6BCB]",
    Icon: mainIdx <= 1 ? Search : Settings,
    subtitle: groupName || "موظفو الإدارة",
  };
}

/**
 * Builds an SVG orthogonal polyline with smooth rounded 90-degree corners.
 */
function buildRoundedPolyline(
  pts: Array<{ x: number; y: number }>,
  radius = 10
): string {
  // Filter consecutive duplicate points
  const clean: Array<{ x: number; y: number }> = [];
  for (const p of pts) {
    const prev = clean[clean.length - 1];
    if (!prev || Math.hypot(p.x - prev.x, p.y - prev.y) > 0.5) {
      clean.push(p);
    }
  }
  if (clean.length === 0) return "";
  if (clean.length === 1) return `M ${clean[0].x} ${clean[0].y}`;
  if (clean.length === 2) {
    return `M ${clean[0].x} ${clean[0].y} L ${clean[1].x} ${clean[1].y}`;
  }

  let d = `M ${clean[0].x} ${clean[0].y}`;
  for (let i = 1; i < clean.length - 1; i++) {
    const prev = clean[i - 1];
    const curr = clean[i];
    const next = clean[i + 1];

    const v1x = curr.x - prev.x;
    const v1y = curr.y - prev.y;
    const len1 = Math.hypot(v1x, v1y);

    const v2x = next.x - curr.x;
    const v2y = next.y - curr.y;
    const len2 = Math.hypot(v2x, v2y);

    // Check if collinear
    const cross = Math.abs(v1x * v2y - v1y * v2x);
    if (len1 < 1 || len2 < 1 || cross < 0.01) {
      d += ` L ${curr.x} ${curr.y}`;
      continue;
    }

    const r = Math.min(radius, len1 / 2, len2 / 2);
    const startCornerX = curr.x - (v1x / len1) * r;
    const startCornerY = curr.y - (v1y / len1) * r;
    const endCornerX = curr.x + (v2x / len2) * r;
    const endCornerY = curr.y + (v2y / len2) * r;

    d += ` L ${startCornerX} ${startCornerY} Q ${curr.x} ${curr.y} ${endCornerX} ${endCornerY}`;
  }

  const last = clean[clean.length - 1];
  d += ` L ${last.x} ${last.y}`;
  return d;
}

const NODE_W = 166;
const NODE_H = 82;
const COL_GAP = 90;
const PITCH_X = NODE_W + COL_GAP;
const LANE_GAP_Y = 92;
const START_PILL_SIZE = 44;
const START_GAP = 36;
const END_BOX_W = 122;
const END_BOX_H = 74;
const END_GAP = 42;
const CANVAS_PAD_X = 30;
const CANVAS_PAD_TOP = 38;
const CANVAS_PAD_BOTTOM = 26;

function isUpperLoopCandidate(
  st: FlowchartStage,
  mainCodes: Set<string>
): boolean {
  const code = (st.code || "").toLowerCase();
  const name = st.nameAr || "";
  if (
    st.actorType === "BENEFICIARY" ||
    st.beneficiaryStatus === "RETURNED_TO_BENEFICIARY" ||
    st.beneficiaryStatus === "AWAITING_PAYMENT" ||
    /return|payment|معاد|إرجاع|استكمال|سداد|دفع/i.test(`${code} ${name}`)
  ) {
    return true;
  }
  if (
    !st.isEnd &&
    !/hold|reject|معلق|رفض|مرفوض/i.test(`${code} ${name}`) &&
    (st.transitions || []).some(
      (t) => t.isActive !== false && mainCodes.has(t.toStageCode)
    )
  ) {
    return true;
  }
  return false;
}

/**
 * Resolves horizontal overlaps for cards in the same lane (sorted right-to-left).
 */
function resolveHorizontalOverlaps(
  items: Array<{ id: string; desiredX: number }>,
  minDistance: number
): Map<string, number> {
  const result = new Map<string, number>();
  if (items.length === 0) return result;

  const ordered = [...items].sort((a, b) => b.desiredX - a.desiredX);
  const xs = ordered.map((it) => it.desiredX);

  // Push leftwards if too close
  for (let i = 1; i < xs.length; i++) {
    if (xs[i - 1] - xs[i] < minDistance) {
      xs[i] = xs[i - 1] - minDistance;
    }
  }

  // Re-center group slightly towards original mean
  const origMean =
    ordered.reduce((acc, it) => acc + it.desiredX, 0) / ordered.length;
  const newMean = xs.reduce((acc, v) => acc + v, 0) / xs.length;
  const delta = origMean - newMean;

  ordered.forEach((it, idx) => {
    result.set(it.id, xs[idx] + delta);
  });
  return result;
}

export function WorkflowVisualFlowchart({
  stages,
  selectedStageId,
  onSelectStage,
}: WorkflowVisualFlowchartProps) {
  const [hoveredStageId, setHoveredStageId] = useState<string | null>(null);
  const activeFocusId = hoveredStageId;

  const graph = useMemo(() => {
    const sorted = [...stages].sort((a, b) => a.order - b.order);
    let mainStages = sorted.filter((st) => isForwardWorkflowStage(st));
    if (mainStages.length === 0 && sorted.length > 0) {
      mainStages = [sorted[0]];
    }

    const mainIds = new Set(mainStages.map((s) => s.id));
    const mainCodes = new Set(mainStages.map((s) => s.code));

    const branchStages = sorted.filter((s) => !mainIds.has(s.id));
    const upperStages = branchStages.filter((s) =>
      isUpperLoopCandidate(s, mainCodes)
    );
    const upperIds = new Set(upperStages.map((s) => s.id));
    const lowerStages = branchStages.filter((s) => !upperIds.has(s.id));

    const stageByCode = new Map<string, FlowchartStage>();
    sorted.forEach((s) => stageByCode.set(s.code, s));

    // Relative X coordinates before shifting:
    // Main spine col 0 (rightmost) -> (M - 1) * PITCH_X, col (M - 1) (leftmost) -> 0
    const M = mainStages.length;
    const relMainX = new Map<string, number>();
    const mainColById = new Map<string, number>();
    mainStages.forEach((st, col) => {
      relMainX.set(st.id, (M - 1 - col) * PITCH_X);
      mainColById.set(st.id, col);
    });

    // Desired X for Upper Lane stages: align above innermost incoming main stage (or average connected main stage)
    const upperDesired = upperStages.map((ust) => {
      const incomingMain = mainStages.filter((ms) =>
        (ms.transitions || []).some(
          (t) => t.isActive !== false && t.toStageCode === ust.code
        )
      );
      if (incomingMain.length > 0) {
        // Innermost incoming (largest col index) gives clean vertical arrow from inner stage + 90° elbow from earlier stages
        const anchor = incomingMain[incomingMain.length - 1];
        return { id: ust.id, desiredX: relMainX.get(anchor.id) ?? 0 };
      }
      const outgoingMain = (ust.transitions || [])
        .filter((t) => t.isActive !== false && mainCodes.has(t.toStageCode))
        .map((t) => stageByCode.get(t.toStageCode))
        .filter((s): s is FlowchartStage => Boolean(s));
      if (outgoingMain.length > 0) {
        const avg =
          outgoingMain.reduce(
            (sum, s) => sum + (relMainX.get(s.id) ?? 0),
            0
          ) / outgoingMain.length;
        return { id: ust.id, desiredX: avg };
      }
      return { id: ust.id, desiredX: ((M - 1) * PITCH_X) / 2 };
    });
    const relUpperX = resolveHorizontalOverlaps(upperDesired, NODE_W + 44);

    // Desired X for Lower Lane stages: group by anchor source X and spread symmetrically if multiple share the same parent
    const lowerRawAnchors = lowerStages.map((lst) => {
      const incomingSources = sorted.filter((src) =>
        (src.transitions || []).some(
          (t) => t.isActive !== false && t.toStageCode === lst.code
        )
      );
      const mainSources = incomingSources.filter((s) => mainIds.has(s.id));
      if (mainSources.length > 0) {
        // Use the innermost main source (or average if spread)
        const anchor = mainSources[mainSources.length - 1];
        return {
          stage: lst,
          anchorKey: anchor.id,
          anchorX: relMainX.get(anchor.id) ?? 0,
        };
      }
      return {
        stage: lst,
        anchorKey: "__default__",
        anchorX: ((M - 1) * PITCH_X) / 2,
      };
    });

    const groupedByAnchor = new Map<string, typeof lowerRawAnchors>();
    for (const item of lowerRawAnchors) {
      const list = groupedByAnchor.get(item.anchorKey) || [];
      list.push(item);
      groupedByAnchor.set(item.anchorKey, list);
    }

    const lowerDesired: Array<{ id: string; desiredX: number }> = [];
    const LOWER_SPREAD = NODE_W + 34;
    for (const group of groupedByAnchor.values()) {
      const count = group.length;
      group.forEach((item, idx) => {
        // idx 0 on right (+), idx count-1 on left (-) for RTL natural order
        const offset = ((count - 1) / 2 - idx) * LOWER_SPREAD;
        lowerDesired.push({
          id: item.stage.id,
          desiredX: item.anchorX + offset,
        });
      });
    }
    const relLowerX = resolveHorizontalOverlaps(lowerDesired, LOWER_SPREAD);

    // Vertical Y coordinates for lanes
    const hasUpper = upperStages.length > 0;
    const hasLower = lowerStages.length > 0;
    const upperY = CANVAS_PAD_TOP;
    const mainY = hasUpper ? upperY + NODE_H + LANE_GAP_Y : CANVAS_PAD_TOP + 12;
    const lowerY = mainY + NODE_H + LANE_GAP_Y;

    // Bookends (Start pill on right of first main stage; End box on left of last main stage if workflow has an end stage on main spine)
    const firstMain = mainStages[0];
    const lastMain = mainStages[mainStages.length - 1];
    const showEndBookend = Boolean(lastMain?.isEnd);

    const relStartX =
      (relMainX.get(firstMain.id) ?? 0) + NODE_W + START_GAP;
    const relEndX = (relMainX.get(lastMain.id) ?? 0) - END_GAP - END_BOX_W;

    // Compute min & max relative X across all elements to normalize into positive canvas coordinates
    const allLefts: number[] = [];
    const allRights: number[] = [];

    mainStages.forEach((s) => {
      const x = relMainX.get(s.id) ?? 0;
      allLefts.push(x);
      allRights.push(x + NODE_W);
    });
    upperStages.forEach((s) => {
      const x = relUpperX.get(s.id) ?? 0;
      allLefts.push(x - 24);
      allRights.push(x + NODE_W + 24);
    });
    lowerStages.forEach((s) => {
      const x = relLowerX.get(s.id) ?? 0;
      allLefts.push(x - 24);
      allRights.push(x + NODE_W + 24);
    });
    allRights.push(relStartX + START_PILL_SIZE);
    if (showEndBookend) {
      allLefts.push(relEndX);
    }

    const minRelX = Math.min(...allLefts);
    const maxRelX = Math.max(...allRights);
    const shiftX = CANVAS_PAD_X - minRelX;
    const canvasW = Math.ceil(maxRelX - minRelX + CANVAS_PAD_X * 2);
    const canvasH = Math.ceil(
      (hasLower ? lowerY + NODE_H : mainY + NODE_H) + CANVAS_PAD_BOTTOM
    );

    interface PositionedNode {
      stage: FlowchartStage;
      x: number;
      y: number;
      lane: -1 | 0 | 1;
      mainIdx: number;
    }

    const posById = new Map<string, PositionedNode>();
    mainStages.forEach((stage, idx) => {
      posById.set(stage.id, {
        stage,
        x: (relMainX.get(stage.id) ?? 0) + shiftX,
        y: mainY,
        lane: 0,
        mainIdx: idx,
      });
    });
    upperStages.forEach((stage) => {
      posById.set(stage.id, {
        stage,
        x: (relUpperX.get(stage.id) ?? 0) + shiftX,
        y: upperY,
        lane: -1,
        mainIdx: -1,
      });
    });
    lowerStages.forEach((stage) => {
      posById.set(stage.id, {
        stage,
        x: (relLowerX.get(stage.id) ?? 0) + shiftX,
        y: lowerY,
        lane: 1,
        mainIdx: -1,
      });
    });

    const startBookend = {
      x: relStartX + shiftX,
      y: mainY + (NODE_H - START_PILL_SIZE) / 2,
      targetX: (posById.get(firstMain.id)?.x ?? 0) + NODE_W + 5,
      centerY: mainY + NODE_H / 2,
    };

    const endBookend = showEndBookend
      ? {
          x: relEndX + shiftX,
          y: mainY + (NODE_H - END_BOX_H) / 2,
          fromX: posById.get(lastMain.id)?.x ?? 0,
          targetX: relEndX + shiftX + END_BOX_W + 5,
          centerY: mainY + NODE_H / 2,
        }
      : null;

    // Group active transitions by directed pair (fromStageId -> toStageId) so duplicate actions merge labels cleanly
    interface PairEdgeInput {
      key: string;
      fromPos: PositionedNode;
      toPos: PositionedNode;
      labels: string[];
      transitions: FlowchartTransition[];
    }
    const pairMap = new Map<string, PairEdgeInput>();

    for (const fromStage of sorted) {
      const fromPos = posById.get(fromStage.id);
      if (!fromPos) continue;
      for (const tr of fromStage.transitions || []) {
        if (tr.isActive === false) continue;
        const toStage = stageByCode.get(tr.toStageCode);
        if (!toStage || toStage.id === fromStage.id) continue;
        const toPos = posById.get(toStage.id);
        if (!toPos) continue;

        const key = `${fromStage.id}->${toStage.id}`;
        const existing = pairMap.get(key);
        const lbl = (tr.actionNameAr || tr.actionCode || "").trim();
        if (existing) {
          if (lbl && !existing.labels.includes(lbl)) {
            existing.labels.push(lbl);
          }
          existing.transitions.push(tr);
        } else {
          pairMap.set(key, {
            key,
            fromPos,
            toPos,
            labels: lbl ? [lbl] : [],
            transitions: [tr],
          });
        }
      }
    }

    // Pre-compute downward port distributions for Main Spine nodes with multiple lower branches
    const downTargetsByFrom = new Map<string, PairEdgeInput[]>();
    const rightInToUpper = new Map<string, PairEdgeInput[]>();
    const leftOutFromUpper = new Map<string, PairEdgeInput[]>();

    for (const pair of pairMap.values()) {
      if (pair.fromPos.lane === 0 && pair.toPos.lane === 1) {
        const arr = downTargetsByFrom.get(pair.fromPos.stage.id) || [];
        arr.push(pair);
        downTargetsByFrom.set(pair.fromPos.stage.id, arr);
      }
      if (
        pair.fromPos.lane === 0 &&
        pair.toPos.lane === -1 &&
        pair.fromPos.x > pair.toPos.x + 28
      ) {
        const arr = rightInToUpper.get(pair.toPos.stage.id) || [];
        arr.push(pair);
        rightInToUpper.set(pair.toPos.stage.id, arr);
      }
      if (
        pair.fromPos.lane === -1 &&
        pair.toPos.lane === 0 &&
        pair.toPos.x < pair.fromPos.x - 28
      ) {
        const arr = leftOutFromUpper.get(pair.fromPos.stage.id) || [];
        arr.push(pair);
        leftOutFromUpper.set(pair.fromPos.stage.id, arr);
      }
    }

    for (const arr of downTargetsByFrom.values()) {
      arr.sort((a, b) => a.toPos.x - b.toPos.x); // left-to-right so ports never cross!
    }
    for (const arr of rightInToUpper.values()) {
      arr.sort((a, b) => a.fromPos.x - b.fromPos.x);
    }
    for (const arr of leftOutFromUpper.values()) {
      arr.sort((a, b) => b.toPos.x - a.toPos.x);
    }

    interface RenderedEdge {
      id: string;
      fromId: string;
      toId: string;
      path: string;
      dashed: boolean;
      isMainAdjacent: boolean;
      accentColor: string;
      label: string;
      labelX: number;
      labelY: number;
      labelAlign: "center" | "left" | "right";
    }

    const edges: RenderedEdge[] = [];
    let skipTrackCounter = 0;

    for (const pair of pairMap.values()) {
      const { fromPos, toPos, labels, key } = pair;
      const fromCenterX = fromPos.x + NODE_W / 2;
      const fromCenterY = fromPos.y + NODE_H / 2;
      const toCenterX = toPos.x + NODE_W / 2;
      const toCenterY = toPos.y + NODE_H / 2;
      const combinedLabel = labels.join(" / ");
      const hasReversePair = pairMap.has(
        `${toPos.stage.id}->${fromPos.stage.id}`
      );

      let pts: Array<{ x: number; y: number }> = [];
      let dashed = true;
      let isMainAdjacent = false;
      let accentColor = "#475569";
      let labelX = (fromCenterX + toCenterX) / 2;
      let labelY = (fromCenterY + toCenterY) / 2;
      let labelAlign: "center" | "left" | "right" = "center";

      const fromCol = mainColById.get(fromPos.stage.id) ?? -1;
      const toCol = mainColById.get(toPos.stage.id) ?? -1;

      if (fromPos.lane === 0 && toPos.lane === 0) {
        if (toCol === fromCol + 1) {
          // Clean horizontal main-spine arrow (Right -> Left)
          const sx = fromPos.x - 1;
          const ex = toPos.x + NODE_W + 6;
          pts = [
            { x: sx, y: fromCenterY },
            { x: ex, y: toCenterY },
          ];
          dashed = false;
          isMainAdjacent = true;
          accentColor = "#1B8354";
          labelX = (sx + ex) / 2;
          labelY = fromCenterY - 13;
        } else {
          // Non-adjacent main-spine arrow (skip forward or step backward)
          skipTrackCounter += 1;
          const goingForward = toCol > fromCol;
          const trackY = goingForward
            ? fromPos.y + NODE_H + 18 + (skipTrackCounter % 2) * 14
            : fromPos.y - 24 - (skipTrackCounter % 2) * 14;
          const sx = fromCenterX + (goingForward ? -16 : 16);
          const sy = goingForward ? fromPos.y + NODE_H + 2 : fromPos.y - 16;
          const ex = toCenterX + (goingForward ? 16 : -16);
          const ey = goingForward ? toPos.y + NODE_H + 6 : toPos.y - 16;
          pts = [
            { x: sx, y: sy },
            { x: sx, y: trackY },
            { x: ex, y: trackY },
            { x: ex, y: ey },
          ];
          dashed = !goingForward;
          accentColor = goingForward ? "#0B6BCB" : "#D97706";
          labelX = (sx + ex) / 2;
          labelY = goingForward ? trackY + 11 : trackY - 10;
        }
      } else if (fromPos.lane === 0 && toPos.lane === -1) {
        // Main Spine -> Upper Lane (e.g. Return to Beneficiary / Send to Payment)
        accentColor = "#D97706";
        if (Math.abs(fromCenterX - toCenterX) <= 28) {
          const x = hasReversePair ? toCenterX - 20 : toCenterX;
          const sy = fromPos.y - 16;
          const ey = toPos.y + NODE_H + 6;
          pts = [
            { x, y: sy },
            { x, y: ey },
          ];
          labelX = x - 8;
          labelY = (sy + ey) / 2;
          labelAlign = "right";
        } else if (fromCenterX > toCenterX + 28) {
          // Main card is to the RIGHT of Upper card: go UP then turn LEFT into Upper card's right edge
          const siblings = rightInToUpper.get(toPos.stage.id) || [];
          const sIdx = Math.max(0, siblings.indexOf(pair));
          const portY =
            toPos.y +
            NODE_H / 2 +
            (siblings.length > 1 ? 8 + sIdx * 14 : 6);
          const sx = fromCenterX - 10;
          const sy = fromPos.y - 16;
          const ex = toPos.x + NODE_W + 6;
          pts = [
            { x: sx, y: sy },
            { x: sx, y: portY },
            { x: ex, y: portY },
          ];
          labelX = sx + 8;
          labelY = (sy + portY) / 2 + 4;
          labelAlign = "left";
        } else {
          // Main card is to the LEFT of Upper card: go UP then RIGHT into Upper card's bottom
          const sx = fromCenterX + 10;
          const sy = fromPos.y - 16;
          const elbowY = toPos.y + NODE_H + 26;
          const ex = toCenterX + 14;
          const ey = toPos.y + NODE_H + 6;
          pts = [
            { x: sx, y: sy },
            { x: sx, y: elbowY },
            { x: ex, y: elbowY },
            { x: ex, y: ey },
          ];
          labelX = (sx + ex) / 2;
          labelY = elbowY - 10;
        }
      } else if (fromPos.lane === -1 && toPos.lane === 0) {
        // Upper Lane -> Main Spine (e.g. Resubmit / Payment Completed)
        accentColor = "#0B6BCB";
        if (Math.abs(toCenterX - fromCenterX) <= 28) {
          const x = hasReversePair ? fromCenterX + 20 : fromCenterX;
          const sy = fromPos.y + NODE_H + 2;
          const ey = toPos.y - 18;
          pts = [
            { x, y: sy },
            { x, y: ey },
          ];
          labelX = x + 8;
          labelY = (sy + ey) / 2;
          labelAlign = "left";
        } else if (toCenterX < fromCenterX - 28) {
          // Target Main card is to the LEFT of Upper card: exit LEFT edge horizontally, turn 90° DOWN into Target Main top
          const siblings = leftOutFromUpper.get(fromPos.stage.id) || [];
          const sIdx = Math.max(0, siblings.indexOf(pair));
          const portY = fromPos.y + NODE_H / 2 - sIdx * 14;
          const sx = fromPos.x - 1;
          const ex = toCenterX;
          const ey = toPos.y - 18;
          pts = [
            { x: sx, y: portY },
            { x: ex, y: portY },
            { x: ex, y: ey },
          ];
          labelX = (sx + ex) / 2;
          labelY = portY - 11;
        } else {
          // Target Main card is to the RIGHT of Upper card: exit upper-right port (above any incoming right-side lines!) and drop into Target Main top-right
          const portY = fromPos.y + 18;
          const sx = fromPos.x + NODE_W + 1;
          const ex = toCenterX + 24;
          const ey = toPos.y - 16;
          pts = [
            { x: sx, y: portY },
            { x: ex, y: portY },
            { x: ex, y: ey },
          ];
          labelX = (sx + ex) / 2;
          labelY = portY - 11;
        }
      } else if (fromPos.lane === 0 && toPos.lane === 1) {
        // Main Spine -> Lower Lane (e.g. Hold / Reject)
        const toCode = (toPos.stage.code || "").toLowerCase();
        const isReject =
          toCode.includes("reject") ||
          (toPos.stage.nameAr || "").includes("رفض") ||
          (toPos.stage.nameAr || "").includes("مرفوض");
        accentColor = isReject ? "#DC2626" : "#D97706";

        const siblings = downTargetsByFrom.get(fromPos.stage.id) || [pair];
        const sIdx = Math.max(0, siblings.indexOf(pair));
        const portSpread = 42;
        const exitX =
          siblings.length === 1
            ? fromCenterX
            : fromCenterX +
              (sIdx - (siblings.length - 1) / 2) * portSpread;
        const sy = fromPos.y + NODE_H + 2;
        const ey = toPos.y - 20;

        if (Math.abs(exitX - toCenterX) <= 16) {
          pts = [
            { x: toCenterX, y: sy },
            { x: toCenterX, y: ey },
          ];
          labelX = toCenterX + 8;
          labelY = (sy + ey) / 2;
          labelAlign = "left";
        } else {
          const midY = sy + 28 + (sIdx % 2) * 10;
          pts = [
            { x: exitX, y: sy },
            { x: exitX, y: midY },
            { x: toCenterX, y: midY },
            { x: toCenterX, y: ey },
          ];
          const goingLeft = toCenterX < exitX;
          labelX = goingLeft ? toCenterX - 8 : toCenterX + 8;
          labelY = (midY + ey) / 2;
          labelAlign = goingLeft ? "right" : "left";
        }
      } else if (fromPos.lane === 1 && toPos.lane === 0) {
        // Lower Lane -> Main Spine (e.g. Resume from Hold)
        accentColor = "#0B6BCB";
        const sx = fromCenterX + 32;
        const sy = fromPos.y - 16;
        const ey = toPos.y + NODE_H + 6;
        const ex = toCenterX + 26;
        const midY = (sy + ey) / 2;
        pts = [
          { x: sx, y: sy },
          { x: sx, y: midY },
          { x: ex, y: midY },
          { x: ex, y: ey },
        ];
        labelX = sx + 8;
        labelY = (sy + midY) / 2;
        labelAlign = "left";
      } else {
        // Branch <-> Branch
        accentColor = "#64748B";
        const goingLeft = toCenterX < fromCenterX;
        const sx = goingLeft ? fromPos.x - 1 : fromPos.x + NODE_W + 1;
        const ex = goingLeft ? toPos.x + NODE_W + 6 : toPos.x - 6;
        const midX = (sx + ex) / 2;
        pts = [
          { x: sx, y: fromCenterY },
          { x: midX, y: fromCenterY },
          { x: midX, y: toCenterY },
          { x: ex, y: toCenterY },
        ];
        labelX = midX;
        labelY = (fromCenterY + toCenterY) / 2 - 11;
      }

      edges.push({
        id: key,
        fromId: fromPos.stage.id,
        toId: toPos.stage.id,
        path: buildRoundedPolyline(pts, 11),
        dashed,
        isMainAdjacent,
        accentColor,
        label: combinedLabel,
        labelX,
        labelY,
        labelAlign,
      });
    }

    return {
      canvasW,
      canvasH,
      nodes: Array.from(posById.values()),
      edges,
      startBookend,
      endBookend,
    };
  }, [stages]);

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 px-5 py-4 space-y-2 shadow-2xs">
      {/* Simple Clean Legend (matching reference design) */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-[11px] pb-2 border-b border-slate-100">
        <div className="flex flex-wrap items-center gap-4 text-slate-600 font-semibold">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#1B8354]" />
            مسار رئيسي
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 border-t-[1.75px] border-dashed border-slate-500 inline-block" />
            تحتاج استكمال
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B]" />
            مراجعة واستكمال
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#0B6BCB]" />
            معالجة موظف
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#16A34A]" />
            قبول
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#DC2626]" />
            رفض
          </span>
        </div>
        <span className="text-[11px] text-slate-400 font-medium">
          اضغط على أي مرحلة لتعديلها مباشرة — يتحدث المخطط تلقائياً مع الإضافة والتعديل
        </span>
      </div>

      {/* Scrollable Diagram Viewport */}
      <div className="overflow-x-auto py-1" dir="ltr">
        <div
          className="relative mx-auto select-none"
          style={{ width: graph.canvasW, height: graph.canvasH }}
        >
          {/* SVG Orthogonal Arrows Layer */}
          <svg
            width={graph.canvasW}
            height={graph.canvasH}
            className="absolute inset-0 pointer-events-none"
          >
            <defs>
              {[
                { id: "wf-arrow-slate", color: "#475569" },
                { id: "wf-arrow-green", color: "#1B8354" },
                { id: "wf-arrow-blue", color: "#0B6BCB" },
                { id: "wf-arrow-amber", color: "#D97706" },
                { id: "wf-arrow-red", color: "#DC2626" },
              ].map((m) => (
                <marker
                  key={m.id}
                  id={m.id}
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="5.5"
                  markerHeight="5.5"
                  orient="auto-start-reverse"
                >
                  <path
                    d="M 1 1.5 L 8.5 5 L 1 8.5"
                    fill="none"
                    stroke={m.color}
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </marker>
              ))}
            </defs>

            {/* Start Pill -> Stage 1 dashed green arrow */}
            <line
              x1={graph.startBookend.x}
              y1={graph.startBookend.centerY}
              x2={graph.startBookend.targetX}
              y2={graph.startBookend.centerY}
              stroke="#1B8354"
              strokeWidth="1.75"
              strokeDasharray="4 3"
              markerEnd="url(#wf-arrow-green)"
            />

            {/* Last Accepted Stage -> End Box solid arrow */}
            {graph.endBookend && (
              <line
                x1={graph.endBookend.fromX}
                y1={graph.endBookend.centerY}
                x2={graph.endBookend.targetX}
                y2={graph.endBookend.centerY}
                stroke="#475569"
                strokeWidth="1.75"
                markerEnd="url(#wf-arrow-slate)"
              />
            )}

            {/* Dynamic Stage Transitions */}
            {graph.edges.map((edge) => {
              const highlighted =
                activeFocusId &&
                (edge.fromId === activeFocusId || edge.toId === activeFocusId);
              const dimmed = activeFocusId && !highlighted;

              let marker = "wf-arrow-slate";
              let stroke = "#475569";
              if (highlighted) {
                stroke = edge.accentColor;
                if (edge.accentColor === "#1B8354") marker = "wf-arrow-green";
                else if (edge.accentColor === "#0B6BCB") marker = "wf-arrow-blue";
                else if (edge.accentColor === "#D97706") marker = "wf-arrow-amber";
                else if (edge.accentColor === "#DC2626") marker = "wf-arrow-red";
              }

              return (
                <path
                  key={edge.id}
                  d={edge.path}
                  fill="none"
                  stroke={stroke}
                  strokeWidth={highlighted ? 2.1 : 1.65}
                  strokeDasharray={edge.dashed ? "5 4" : undefined}
                  markerEnd={`url(#${marker})`}
                  opacity={dimmed ? 0.25 : 0.9}
                  className="transition-all duration-150"
                />
              );
            })}
          </svg>

          {/* Clean Unboxed Action Labels */}
          {graph.edges.map((edge) => {
            if (!edge.label) return null;
            // Keep adjacent main-path labels subtle unless hovered/selected or custom
            const highlighted =
              activeFocusId &&
              (edge.fromId === activeFocusId || edge.toId === activeFocusId);
            const dimmed = activeFocusId && !highlighted;
            const translate =
              edge.labelAlign === "left"
                ? "translate(0%, -50%)"
                : edge.labelAlign === "right"
                  ? "translate(-100%, -50%)"
                  : "translate(-50%, -50%)";

            return (
              <div
                key={`lbl-${edge.id}`}
                dir="rtl"
                style={{
                  left: edge.labelX,
                  top: edge.labelY,
                  transform: translate,
                }}
                className={`absolute z-10 px-1.5 py-0.5 rounded bg-white/90 text-[10px] font-semibold whitespace-nowrap pointer-events-none transition-opacity duration-150 ${
                  highlighted ? "text-slate-800 font-bold" : "text-slate-500"
                } ${dimmed ? "opacity-25" : "opacity-100"}`}
              >
                {edge.label}
              </div>
            );
          })}

          {/* Right Bookend: Start Circle */}
          <div
            dir="rtl"
            style={{
              left: graph.startBookend.x,
              top: graph.startBookend.y,
              width: START_PILL_SIZE,
              height: START_PILL_SIZE,
            }}
            className="absolute rounded-full bg-[#EAF7F0] border border-emerald-200 text-[#1B8354] text-[11px] font-extrabold flex items-center justify-center"
          >
            بداية
          </div>

          {/* Left Bookend: End of Workflow Card */}
          {graph.endBookend && (
            <div
              dir="rtl"
              style={{
                left: graph.endBookend.x,
                top: graph.endBookend.y,
                width: END_BOX_W,
                height: END_BOX_H,
              }}
              className="absolute rounded-2xl bg-slate-50/70 border border-slate-200 flex flex-col items-center justify-center text-center px-2 pt-2"
            >
              <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-lg bg-white border border-slate-200 flex items-center gap-1 shadow-2xs">
                <Flag className="w-3.5 h-3.5 text-[#1B8354]" />
                <Target className="w-3.5 h-3.5 text-slate-700" />
              </div>
              <div className="font-extrabold text-[11px] text-slate-800">
                نهاية المسار
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">
                إنهاء الطلب
              </div>
            </div>
          )}

          {/* Stage Cards */}
          {graph.nodes.map(({ stage, x, y, lane, mainIdx }) => {
            const theme = classifyStageTheme(stage, lane, mainIdx);
            const Icon = theme.Icon;
            const isSelected = stage.id === selectedStageId;
            const isBranchStyle = Boolean(theme.topIconWrapCls);

            return (
              <button
                key={stage.id}
                type="button"
                dir="rtl"
                onClick={() => onSelectStage(stage.id)}
                onMouseEnter={() => setHoveredStageId(stage.id)}
                onMouseLeave={() => setHoveredStageId(null)}
                style={{ left: x, top: y, width: NODE_W, height: NODE_H }}
                className={`absolute z-20 rounded-2xl border-[1.5px] px-3 pt-4 pb-2 flex flex-col items-center justify-center text-center transition cursor-pointer ${
                  theme.cardCls
                } ${
                  isSelected
                    ? "ring-2 ring-[#1B8354] ring-offset-1 shadow-md"
                    : "hover:shadow-sm hover:brightness-[0.985]"
                }`}
              >
                {/* Optional "بداية" tag above Stage 1 */}
                {stage.isStart && lane === 0 && (
                  <span className="absolute -top-9 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-md bg-white border border-emerald-200 text-[#1B8354] text-[9px] font-bold shadow-2xs pointer-events-none">
                    بداية
                  </span>
                )}

                {isBranchStyle ? (
                  <>
                    {/* Branch Card: Number Circle Top-Left + Soft Icon Circle Top-Center */}
                    <span
                      className={`absolute -top-3 left-3 w-6 h-6 rounded-full text-[11px] font-extrabold flex items-center justify-center shadow-xs ${theme.numBadgeCls}`}
                    >
                      {stage.order}
                    </span>
                    <span
                      className={`absolute -top-4 left-1/2 -translate-x-1/2 w-8 h-8 rounded-full flex items-center justify-center shadow-2xs ${theme.topIconWrapCls}`}
                    >
                      <Icon className="w-4 h-4" strokeWidth={2.2} />
                    </span>
                  </>
                ) : (
                  <>
                    {/* Main Spine Card: Number Circle Top-Center + Crisp Icon Inside */}
                    <span
                      className={`absolute -top-3.5 left-1/2 -translate-x-1/2 w-7 h-7 rounded-full text-xs font-extrabold flex items-center justify-center shadow-xs ${theme.numBadgeCls}`}
                    >
                      {stage.order}
                    </span>
                    <Icon
                      className={`w-4 h-4 mb-1 shrink-0 ${theme.iconColorCls}`}
                      strokeWidth={2.25}
                    />
                  </>
                )}

                <div className="font-extrabold text-[11px] text-slate-900 leading-tight line-clamp-1 w-full">
                  {stage.nameAr}
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5 line-clamp-1 w-full">
                  {theme.subtitle}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
