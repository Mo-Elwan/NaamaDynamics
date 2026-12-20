import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { ServiceEligibilityConfig } from "@/lib/types";

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Evaluates DRAFT_EXPIRATION_POLICY across all services:
 * 1) Deletes DRAFT requests whose age (from updatedAt) >= draftExpireDays.
 * 2) When notifyBeforeDraftDelete is enabled, sends a one-time warning
 *    NotificationLog (IN_APP, SMS, EMAIL) to the beneficiary once the draft
 *    reaches (draftExpireDays - notifyBeforeDraftDeleteDays).
 */
export async function POST() {
  try {
    const services = await prisma.service.findMany({
      select: { id: true, name: true, eligibilityRules: true },
    });

    const now = Date.now();
    let checkedDrafts = 0;
    let deletedCount = 0;
    let notifiedCount = 0;

    for (const service of services) {
      let config: ServiceEligibilityConfig = { generalRules: [] };
      try {
        config = JSON.parse(service.eligibilityRules || "{}") as ServiceEligibilityConfig;
      } catch {
        continue;
      }

      const policy = (config.generalRules || []).find(
        (r) => r.ruleCode === "DRAFT_EXPIRATION_POLICY" && r.enabled
      );
      if (!policy) continue;

      const expireDays = Math.max(1, Number(policy.draftExpireDays ?? 30) || 30);
      const notifyBefore = policy.notifyBeforeDraftDelete !== false;
      const notifyDays = Math.max(
        1,
        Math.min(
          Math.max(1, expireDays - 1),
          Number(policy.notifyBeforeDraftDeleteDays ?? 3) || 3
        )
      );

      const drafts = await prisma.serviceRequest.findMany({
        where: {
          serviceId: service.id,
          status: "DRAFT",
        },
        select: {
          id: true,
          requestNumber: true,
          applicantName: true,
          applicantEmail: true,
          applicantPhone: true,
          updatedAt: true,
        },
      });

      for (const draft of drafts) {
        checkedDrafts += 1;
        const ageDays = (now - draft.updatedAt.getTime()) / DAY_MS;

        if (ageDays >= expireDays) {
          await prisma.serviceRequest.delete({ where: { id: draft.id } });
          deletedCount += 1;
          continue;
        }

        if (notifyBefore && expireDays > 1 && ageDays >= expireDays - notifyDays) {
          const existingWarn = await prisma.notificationLog.findFirst({
            where: {
              requestId: draft.id,
              stageCode: "DRAFT_EXPIRATION_WARNING",
            },
            select: { id: true },
          });
          if (existingWarn) continue;

          const remainingDays = Math.max(1, Math.ceil(expireDays - ageDays));
          const title = "تنبيه قبل حذف المسودة";
          const message = `عزيزي ${draft.applicantName}، مسودتك رقم (${draft.requestNumber}) لخدمة "${service.name}" لم تُرسل بعد. سيتم حذفها تلقائياً خلال ${remainingDays} يوم ما لم تقم باستكمالها وإرسالها.`;

          const targets: Array<{
            channel: "IN_APP" | "SMS" | "EMAIL";
            target: string;
            status: "SENT" | "SIMULATED";
          }> = [
            { channel: "IN_APP", target: draft.applicantEmail || draft.applicantName, status: "SENT" },
            { channel: "SMS", target: draft.applicantPhone || "0500000000", status: "SIMULATED" },
            { channel: "EMAIL", target: draft.applicantEmail || "user@naama.sa", status: "SIMULATED" },
          ];

          await prisma.notificationLog.createMany({
            data: targets.map((t) => ({
              requestId: draft.id,
              requestNumber: draft.requestNumber,
              audience: "BENEFICIARY",
              recipientName: draft.applicantName,
              recipientTarget: t.target,
              channel: t.channel,
              title,
              message,
              stageCode: "DRAFT_EXPIRATION_WARNING",
              stageName: "حذف المسودة تلقائياً",
              isRead: false,
              status: t.status,
            })),
          });
          notifiedCount += 1;
        }
      }
    }

    return NextResponse.json({
      checkedDrafts,
      deletedCount,
      notifiedCount,
      executedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error("Draft cleanup error:", err);
    return NextResponse.json(
      { error: "تعذر تنفيذ مهمة تنظيف المسودات المنتهية" },
      { status: 500 }
    );
  }
}
