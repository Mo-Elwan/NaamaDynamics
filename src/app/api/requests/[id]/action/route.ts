import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { serializeRequest } from "@/lib/serializers";
import { advanceWorkflow } from "@/lib/workflow-engine";
import { unpackFormSchema } from "@/lib/rules-engine";
import { executeServerApiRules } from "@/lib/server-api-rules";
import type {
  WorkflowStepDef,
  StageFormField,
  StageFormSubmission,
} from "@/lib/types";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const {
      action,
      transitionId,
      comment,
      actorName,
      actorRole,
      updatedFormData,
      stageFormValues,
    } = body;

    const reqRecord = await prisma.serviceRequest.findUnique({
      where: { id },
      include: {
        service: {
          include: {
            workflow: {
              include: {
                stages: {
                  orderBy: { order: "asc" },
                  include: { transitions: true },
                },
              },
            },
          },
        },
      },
    });
    if (!reqRecord) {
      return NextResponse.json({ error: "الطلب غير موجود" }, { status: 404 });
    }

    // State-Machine Transition Execution (from Worflow.png rules!)
    if (action === "TRANSITION" && transitionId) {
      const transition = await prisma.stageTransition.findUnique({
        where: { id: transitionId },
        include: { fromStage: true },
      });
      if (!transition) {
        return NextResponse.json({ error: "قاعدة الانتقال غير موجودة" }, { status: 404 });
      }
      if (transition.requiresComment && (!comment || !String(comment).trim())) {
        return NextResponse.json(
          { error: `الإجراء "${transition.actionNameAr}" يتطلب كتابة تعليق للمستفيد.` },
          { status: 400 }
        );
      }

      const targetStage = reqRecord.service.workflow?.stages.find(
        (s) => s.code === transition.toStageCode
      );

      const actionCodeUpper = (transition.actionCode || "").toUpperCase();
      const actionName = transition.actionNameAr || "";
      const targetName = targetStage?.nameAr || transition.toStageNameAr || "";

      const isBeneficiaryTarget =
        targetStage?.actorType === "BENEFICIARY" ||
        targetStage?.actorType === "APPLICANT" ||
        transition.toStageCode === "ReturnedForUpdate" ||
        targetName.includes("للمستفيد") ||
        targetName.includes("مقدم الطلب");

      const isEmployeeTarget =
        Boolean(targetStage) &&
        targetStage?.actorType === "EMPLOYEE_GROUP" &&
        !isBeneficiaryTarget;

      const isReturnToBeneficiaryAction =
        isBeneficiaryTarget ||
        (!isEmployeeTarget &&
          (actionCodeUpper === "RETURN" ||
            actionCodeUpper.includes("RETURN") ||
            actionName.includes("إرجاع") ||
            actionName.includes("ارجاع") ||
            targetName.includes("معاد") ||
            targetName.includes("مُعاد")));

      const isRejectAction =
        transition.toStageCode === "RejectedFinal" ||
        actionCodeUpper === "REJECT" ||
        actionCodeUpper.includes("REJECT") ||
        transition.actionColor === "red" ||
        actionName.includes("رفض");

      const isHoldAction =
        transition.toStageCode === "TemporarilyOnHold" ||
        actionCodeUpper === "HOLD" ||
        actionCodeUpper.includes("HOLD") ||
        actionName.includes("تعليق");

      const isCompleteAction =
        transition.toStageCode === "ApprovedCompleted" ||
        Boolean(targetStage?.isEnd) ||
        actionCodeUpper === "COMPLETE";

      let nextStatus: string = "IN_PROGRESS";
      if (isReturnToBeneficiaryAction) {
        nextStatus = "RETURNED_FOR_EDIT";
      } else if (isRejectAction) {
        nextStatus = "REJECTED";
      } else if (isHoldAction) {
        nextStatus = "ON_HOLD";
      } else if (isCompleteAction) {
        nextStatus = "COMPLETED";
      }

      const isReturnAction = isReturnToBeneficiaryAction;

      let stageFields: StageFormField[] = [];
      try {
        stageFields = JSON.parse(transition.fromStage.stageFormSchema || "[]");
      } catch {
        stageFields = [];
      }

      const incomingStageValues: Record<string, unknown> =
        stageFormValues && typeof stageFormValues === "object"
          ? (stageFormValues as Record<string, unknown>)
          : {};

      // Validate required stage form fields on forward transitions (skip on reject/return/hold)
      if (!isReturnAction && !isRejectAction && !isHoldAction && stageFields.length > 0) {
        for (const fld of stageFields) {
          if (!fld.required) continue;
          const val = incomingStageValues[fld.key];
          const isEmpty =
            val === undefined ||
            val === null ||
            val === "" ||
            (Array.isArray(val) && val.length === 0) ||
            (fld.type === "checkbox" && val !== true);
          if (isEmpty) {
            return NextResponse.json(
              { error: `الحقل "${fld.label}" مطلوب في نموذج هذه المرحلة.` },
              { status: 400 }
            );
          }
        }
      }

      let existingStageFormData: Record<string, StageFormSubmission> = {};
      try {
        existingStageFormData = JSON.parse(reqRecord.stageFormData || "{}");
      } catch {
        existingStageFormData = {};
      }

      let dynamicallyAssignedUser: string | null = null;
      if (stageFields.length > 0) {
        const submittedFields = stageFields
          .filter((fld) => {
            const v = incomingStageValues[fld.key];
            return v !== undefined && v !== null && v !== "" && !(Array.isArray(v) && v.length === 0);
          })
          .map((fld) => {
            const val = incomingStageValues[fld.key];
            if (fld.type === "group_user" && fld.assignNextStage && val) {
              dynamicallyAssignedUser = String(val);
            }
            return {
              key: fld.key,
              label: fld.label,
              type: fld.type,
              value: val,
              visibleToBeneficiary: Boolean(fld.visibleToBeneficiary),
            };
          });

        if (submittedFields.length > 0) {
          existingStageFormData[transition.fromStage.code] = {
            stageCode: transition.fromStage.code,
            stageName: transition.fromStage.nameAr,
            actorName: actorName || "موظف المعالجة",
            submittedAt: new Date().toISOString(),
            fields: submittedFields,
          };
        }
      }

      // Optional dynamic assignment: update if selected on a field with assignNextStage=true,
      // clear when returning to beneficiary / rejecting / completing, otherwise clear previous stage's assignment
      let nextAssignedToUser: string | null = null;
      if (!isReturnAction && !isRejectAction && !isCompleteAction) {
        nextAssignedToUser = dynamicallyAssignedUser || null;
      }

      const logCommentParts: string[] = [];
      if (comment?.trim()) {
        logCommentParts.push(comment.trim());
      } else {
        logCommentParts.push(
          `تم تنفيذ الإجراء "${transition.actionNameAr}" والانتقال إلى "${targetName}".`
        );
      }
      if (dynamicallyAssignedUser) {
        logCommentParts.push(`تم إسناد المرحلة التالية تلقائياً إلى: ${dynamicallyAssignedUser}`);
      }

      await prisma.requestLog.create({
        data: {
          requestId: id,
          stepIndex: transition.fromStage.order,
          stepName: transition.fromStage.nameAr,
          stepType: "HUMAN",
          actorName: actorName || "موظف المعالجة",
          actorRole: actorRole || "مجموعة موظفين",
          action: transition.actionCode,
          comment: logCommentParts.join(" — "),
        },
      });

      const updated = await prisma.serviceRequest.update({
        where: { id },
        data: {
          currentStageCode: targetStage?.code || transition.toStageCode,
          currentStageName: targetName,
          status: nextStatus,
          returnReason: nextStatus === "RETURNED_FOR_EDIT" ? comment || "يرجى استكمال البيانات" : null,
          stageFormData: JSON.stringify(existingStageFormData),
          assignedToUser: nextAssignedToUser,
        },
        include: { logs: { orderBy: { createdAt: "asc" } } },
      });

      return NextResponse.json(serializeRequest(updated));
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
      const nextFormData = updatedFormData || JSON.parse(reqRecord.formData || "{}");
      const { businessRules } = unpackFormSchema(reqRecord.formSchemaSnapshot);

      const beforeRes = await executeServerApiRules({
        rules: businessRules,
        trigger: "BEFORE_SUBMIT",
        formData: nextFormData,
        applicant: {
          fullName: reqRecord.applicantName,
          nationalId: reqRecord.applicantNationalId,
          accountType: reqRecord.applicantType,
          email: reqRecord.applicantEmail,
          phone: reqRecord.applicantPhone,
          orgName: reqRecord.applicantOrgName,
          crNumber: reqRecord.applicantCrNumber,
        },
        requestMeta: {
          id: reqRecord.id,
          requestNumber: reqRecord.requestNumber,
        },
      });

      if (beforeRes.blocked) {
        return NextResponse.json(
          { error: beforeRes.errorMessage || "تعذر إعادة إرسال الطلب بناءً على نتيجة التحقق الخارجي." },
          { status: 400 }
        );
      }

      const stages = reqRecord.service.workflow?.stages || [];
      const currentSmStage = reqRecord.currentStageCode
        ? stages.find((s) => s.code === reqRecord.currentStageCode)
        : null;
      const resubmitTransition = currentSmStage?.transitions.find((t) => t.isActive);
      const nextStageFromTransition = resubmitTransition
        ? stages.find((s) => s.code === resubmitTransition.toStageCode)
        : null;
      const reviewStage =
        nextStageFromTransition ||
        stages.find((s) => s.isStart) ||
        stages.find((s) => s.code === "InitialReview") ||
        stages[0];

      await prisma.serviceRequest.update({
        where: { id },
        data: {
          formData: JSON.stringify(nextFormData),
          status: "IN_PROGRESS",
          returnReason: null,
          ...(reviewStage
            ? { currentStageCode: reviewStage.code, currentStageName: reviewStage.nameAr }
            : {}),
        },
      });

      await prisma.requestLog.create({
        data: {
          requestId: id,
          stepIndex: reqRecord.currentStepIndex,
          stepName: currentStep?.name || reqRecord.currentStageName || "إعادة تقديم الطلب",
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
