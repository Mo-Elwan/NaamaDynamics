import { prisma } from "./prisma";
import type { StageNotificationRule } from "./types";

interface NotificationContextRequest {
  id: string;
  requestNumber: string;
  serviceName: string;
  applicantName: string;
  applicantEmail: string;
  applicantPhone: string;
  returnReason?: string | null;
  finalDecisionMessage?: string | null;
  finalOutcomeLabel?: string | null;
  paymentInvoiceNo?: string | null;
  paymentAmount?: number | null;
  assignedToUser?: string | null;
}

export function interpolateNotificationTemplate(
  template: string,
  req: NotificationContextRequest,
  stageName: string
): string {
  const vars: Record<string, string> = {
    "request.requestNumber": req.requestNumber || "",
    "service.name": req.serviceName || "",
    "applicant.fullName": req.applicantName || "",
    "stage.name": stageName || "",
    "payment.invoiceNo": req.paymentInvoiceNo || "—",
    "payment.amount":
      req.paymentAmount !== null && req.paymentAmount !== undefined
        ? String(req.paymentAmount)
        : "0",
    "request.returnReason": req.returnReason || "",
    "request.finalDecisionMessage": req.finalDecisionMessage || "",
    "request.finalOutcomeLabel": req.finalOutcomeLabel || "",
    "request.assignedToUser": req.assignedToUser || "الموظف المختص",
  };

  return template.replace(/\{\{([^}]+)\}\}/g, (_, rawKey: string) => {
    const key = rawKey.trim();
    return vars[key] ?? "";
  });
}

export async function dispatchStageNotifications(params: {
  stageId?: string | null;
  stageCode?: string | null;
  stageName?: string | null;
  notificationsJson?: string | null;
  request: NotificationContextRequest;
}) {
  const { stageId, stageCode, stageName, notificationsJson, request } = params;
  if (!notificationsJson) return;

  let rules: StageNotificationRule[] = [];
  try {
    const parsed = JSON.parse(notificationsJson);
    if (Array.isArray(parsed)) rules = parsed;
  } catch {
    return;
  }

  const enabledRules = rules.filter((r) => r.enabled && r.channels?.length > 0);
  if (enabledRules.length === 0) return;

  // Fetch stage actor groups only if any rule targets STAGE_GROUP
  let stageGroupNames = "فريق العمل المختص";
  if (stageId && enabledRules.some((r) => r.recipientType === "STAGE_GROUP")) {
    const actors = await prisma.stageActor.findMany({
      where: { stageId },
      include: { group: { select: { nameAr: true } } },
    });
    if (actors.length > 0) {
      stageGroupNames = actors.map((a) => a.group.nameAr).join("، ");
    }
  }

  const records: Array<{
    requestId: string;
    requestNumber: string;
    audience: string;
    recipientName: string;
    recipientTarget: string;
    channel: string;
    title: string;
    message: string;
    stageCode: string | null;
    stageName: string | null;
    isRead: boolean;
    status: string;
  }> = [];

  for (const rule of enabledRules) {
    const title = interpolateNotificationTemplate(
      rule.titleTemplate,
      request,
      stageName || ""
    );
    const message = interpolateNotificationTemplate(
      rule.bodyTemplate,
      request,
      stageName || ""
    );

    const audience =
      rule.recipientType === "BENEFICIARY" ? "BENEFICIARY" : "EMPLOYEE";

    const recipientName =
      rule.recipientType === "BENEFICIARY"
        ? request.applicantName
        : rule.recipientType === "ASSIGNED_USER"
          ? request.assignedToUser || stageGroupNames
          : rule.recipientType === "STAGE_GROUP"
            ? stageGroupNames
            : rule.customTarget || "مستلم مخصص";

    for (const channel of rule.channels) {
      let recipientTarget = recipientName;
      if (rule.recipientType === "BENEFICIARY") {
        recipientTarget =
          channel === "SMS"
            ? request.applicantPhone
            : channel === "EMAIL"
              ? request.applicantEmail
              : request.applicantName;
      } else if (rule.recipientType === "CUSTOM" && rule.customTarget) {
        recipientTarget = rule.customTarget;
      }

      records.push({
        requestId: request.id,
        requestNumber: request.requestNumber,
        audience,
        recipientName,
        recipientTarget,
        channel,
        title,
        message,
        stageCode: stageCode || null,
        stageName: stageName || null,
        isRead: false,
        status: channel === "IN_APP" ? "SENT" : "SIMULATED",
      });
    }
  }

  if (records.length > 0) {
    await prisma.notificationLog.createMany({ data: records });
  }
}
