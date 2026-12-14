import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { serializeRequest } from "@/lib/serializers";
import { advanceWorkflow } from "@/lib/workflow-engine";
import type { WorkflowStepDef } from "@/lib/types";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const { action, comment, actorName, actorRole, updatedFormData } = body;

    const reqRecord = await prisma.serviceRequest.findUnique({ where: { id } });
    if (!reqRecord) {
      return NextResponse.json({ error: "الطلب غير موجود" }, { status: 404 });
    }

    const steps = JSON.parse(reqRecord.workflowSnapshot || "[]") as WorkflowStepDef[];
    const currentStep = steps[reqRecord.currentStepIndex];

    if (action === "APPROVE") {
      await prisma.requestLog.create({
        data: {
          requestId: id,
          stepIndex: reqRecord.currentStepIndex,
          stepName: currentStep?.name || "خطوة مراجعة",
          stepType: "HUMAN",
          actorName: actorName || "موظف المعالجة",
          actorRole: actorRole || currentStep?.assignedRole || "مراجع",
          action: "APPROVED",
          comment: comment || "تمت الموافقة وإحالة الطلب للخطوة التالية.",
        },
      });

      await prisma.serviceRequest.update({
        where: { id },
        data: {
          currentStepIndex: reqRecord.currentStepIndex + 1,
          returnReason: null,
        },
      });

      const advanced = await advanceWorkflow(id);
      return NextResponse.json(serializeRequest(advanced!));
    }

    if (action === "REJECT") {
      await prisma.requestLog.create({
        data: {
          requestId: id,
          stepIndex: reqRecord.currentStepIndex,
          stepName: currentStep?.name || "خطوة مراجعة",
          stepType: "HUMAN",
          actorName: actorName || "موظف المعالجة",
          actorRole: actorRole || currentStep?.assignedRole || "مراجع",
          action: "REJECTED",
          comment: comment || "تم رفض الطلب.",
        },
      });

      const updated = await prisma.serviceRequest.update({
        where: { id },
        data: {
          status: "REJECTED",
          returnReason: comment || "تم رفض الطلب",
        },
        include: { logs: { orderBy: { createdAt: "asc" } } },
      });

      return NextResponse.json(serializeRequest(updated));
    }

    if (action === "RETURN") {
      await prisma.requestLog.create({
        data: {
          requestId: id,
          stepIndex: reqRecord.currentStepIndex,
          stepName: currentStep?.name || "خطوة مراجعة",
          stepType: "HUMAN",
          actorName: actorName || "موظف المعالجة",
          actorRole: actorRole || currentStep?.assignedRole || "مراجع",
          action: "RETURNED",
          comment: comment || "يرجى استكمال النواقص وتعديل البيانات وإعادة الإرسال.",
        },
      });

      const updated = await prisma.serviceRequest.update({
        where: { id },
        data: {
          status: "RETURNED_FOR_EDIT",
          returnReason: comment || "يرجى تعديل البيانات المطلوبة وإعادة الإرسال.",
        },
        include: { logs: { orderBy: { createdAt: "asc" } } },
      });

      return NextResponse.json(serializeRequest(updated));
    }

    if (action === "RESUBMIT") {
      await prisma.serviceRequest.update({
        where: { id },
        data: {
          formData: JSON.stringify(updatedFormData || JSON.parse(reqRecord.formData || "{}")),
          status: "IN_PROGRESS",
          returnReason: null,
        },
      });

      await prisma.requestLog.create({
        data: {
          requestId: id,
          stepIndex: reqRecord.currentStepIndex,
          stepName: currentStep?.name || "إعادة تقديم الطلب",
          stepType: "RESUBMIT",
          actorName: reqRecord.applicantName,
          actorRole: "المستفيد",
          action: "RESUBMITTED",
          comment: comment || "قام المستفيد بتعديل البيانات وإعادة إرسال الطلب.",
        },
      });

      const refreshed = await prisma.serviceRequest.findUnique({
        where: { id },
        include: { logs: { orderBy: { createdAt: "asc" } } },
      });

      return NextResponse.json(serializeRequest(refreshed!));
    }

    if (action === "RETRY_WSO2") {
      const advanced = await advanceWorkflow(id);
      return NextResponse.json(serializeRequest(advanced!));
    }

    return NextResponse.json({ error: "إجراء غير مدعوم" }, { status: 400 });
  } catch (error) {
    console.error("Action error:", error);
    return NextResponse.json({ error: "تعذر تنفيذ الإجراء" }, { status: 400 });
  }
}
