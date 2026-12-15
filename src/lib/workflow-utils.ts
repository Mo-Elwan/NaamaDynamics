/**
 * Determines whether a workflow stage belongs to the direct forward path
 * (happy path from start to completion), excluding return-to-beneficiary,
 * rejection, hold, or cancellation exception stages.
 */
export function isForwardWorkflowStage(stage: {
  code?: string | null;
  nameAr?: string | null;
  name?: string | null;
  actorType?: string | null;
  isStart?: boolean;
}): boolean {
  const actor = (stage.actorType || "").toUpperCase();
  if ((actor === "BENEFICIARY" || actor === "APPLICANT") && !stage.isStart) {
    return false;
  }

  const code = (stage.code || "").toLowerCase();
  if (
    code.includes("return") ||
    code.includes("reject") ||
    code.includes("hold") ||
    code.includes("cancel")
  ) {
    return false;
  }

  const name = stage.nameAr || stage.name || "";
  if (
    name.includes("معاد") ||
    name.includes("مُعاد") ||
    name.includes("إرجاع") ||
    name.includes("ارجاع") ||
    name.includes("معلق") ||
    name.includes("مرفوض") ||
    name.includes("رفض")
  ) {
    return false;
  }

  return true;
}
