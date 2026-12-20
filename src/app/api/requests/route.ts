import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { serializeRequest } from "@/lib/serializers";
import { advanceWorkflow } from "@/lib/workflow-engine";
import { unpackFormSchema } from "@/lib/rules-engine";
import { executeServerApiRules } from "@/lib/server-api-rules";
import { dispatchStageNotifications } from "@/lib/notification-engine";
import { calculateServiceFeeServer } from "@/lib/fee-calculator";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status");
  const beneficiaryStatus = searchParams.get("beneficiaryStatus");
  const includeDrafts = searchParams.get("includeDrafts") === "1";
  const applicantType = searchParams.get("applicantType");
  const q = searchParams.get("q")?.trim().toLowerCase();

  const requests = await prisma.serviceRequest.findMany({
    where: {
      ...(status && status !== "ALL"
        ? { status }
        : !includeDrafts
          ? { status: { not: "DRAFT" } }
          : {}),
      ...(beneficiaryStatus && beneficiaryStatus !== "ALL" ? { beneficiaryStatus } : {}),
      ...(applicantType && applicantType !== "ALL" ? { applicantType } : {}),
    },
    orderBy: { createdAt: "desc" },
  });

  let parsed = requests.map((r) => serializeRequest(r));

  if (q) {
    parsed = parsed.filter(
      (r) =>
        r.requestNumber.toLowerCase().includes(q) ||
        r.serviceName.toLowerCase().includes(q) ||
        r.applicantName.toLowerCase().includes(q) ||
        r.applicantNationalId.includes(q)
    );
  }

  return NextResponse.json(parsed);
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { serviceId, applicant, formData, isDraft, draftId, prePaymentConfirmed, paymentMethod } = body;

    const service = await prisma.service.findUnique({
      where: { id: serviceId },
      include: {
        workflow: {
          include: {
            stages: {
              orderBy: { order: "asc" },
              include: { transitions: { orderBy: { order: "asc" } } },
            },
          },
        },
      },
    });
    if (!service) {
      return NextResponse.json({ error: "الخدمة غير موجودة" }, { status: 404 });
    }

    let eligibilityRules: {
      generalRules?: Array<{
        ruleCode: string;
        enabled: boolean;
        allowConcurrentInProgress?: boolean;
        allowMultipleDrafts?: boolean;
      }>;
    } = {};
    try {
      eligibilityRules = JSON.parse(service.eligibilityRules || "{}");
    } catch {
      eligibilityRules = {};
    }

    const applicantMatchWhere =
      applicant?.accountType === "BUSINESS" && applicant?.crNumber
        ? {
            OR: [
              { applicantCrNumber: String(applicant.crNumber) },
              ...(applicant?.nationalId
                ? [{ applicantNationalId: String(applicant.nationalId) }]
                : []),
            ],
          }
        : applicant?.nationalId
          ? { applicantNationalId: String(applicant.nationalId) }
          : {};

    // Save or update as DRAFT (invisible to Admin, resumable from /my-requests)
    if (isDraft) {
      if (draftId) {
        const existingDraft = await prisma.serviceRequest.findUnique({
          where: { id: String(draftId) },
        });
        if (existingDraft && existingDraft.status === "DRAFT") {
          const updatedDraft = await prisma.serviceRequest.update({
            where: { id: existingDraft.id },
            data: {
              formData: JSON.stringify(formData || {}),
            },
          });
          return NextResponse.json(serializeRequest(updatedDraft));
        }
      }

      const draftPolicy = (eligibilityRules.generalRules || []).find(
        (r) => r.ruleCode === "MULTIPLE_DRAFTS_POLICY" && r.enabled
      );
      if (draftPolicy && !draftPolicy.allowMultipleDrafts) {
        const existingDraft = await prisma.serviceRequest.findFirst({
          where: {
            serviceId: service.id,
            status: "DRAFT",
            ...applicantMatchWhere,
          },
          select: { requestNumber: true },
        });
        if (existingDraft) {
          return NextResponse.json(
            {
              error: `لا يمكن حفظ أكثر من مسودة لنفس الخدمة. لديك مسودة قائمة برقم (${existingDraft.requestNumber}) يمكنك استكمالها من صفحة طلباتي.`,
            },
            { status: 400 }
          );
        }
      }

      const draftNumber = String(Math.floor(100000 + Math.random() * 899999));
      const createdDraft = await prisma.serviceRequest.create({
        data: {
          requestNumber: draftNumber,
          serviceId: service.id,
          serviceName: service.name,
          serviceVersion: service.version,
          systemId: service.systemId || null,
          applicantName: applicant.fullName,
          applicantNationalId: applicant.nationalId,
          applicantType: applicant.accountType,
          applicantEmail: applicant.email || "user@naama.sa",
          applicantPhone: applicant.phone || "0500000000",
          applicantOrgName: applicant.orgName || null,
          applicantCrNumber: applicant.crNumber || null,
          applicantAddress: applicant.address || null,
          formData: JSON.stringify(formData || {}),
          formSchemaSnapshot: service.formSchema,
          workflowSnapshot: service.workflowSteps,
          currentStepIndex: 0,
          status: "DRAFT",
          beneficiaryStatus: "DRAFT",
        },
      });
      return NextResponse.json(serializeRequest(createdDraft), { status: 201 });
    }

    const concurrentPolicy = (eligibilityRules.generalRules || []).find(
      (r) => r.ruleCode === "CONCURRENT_IN_PROGRESS_POLICY" && r.enabled
    );
    if (concurrentPolicy && !concurrentPolicy.allowConcurrentInProgress) {
      const activeReq = await prisma.serviceRequest.findFirst({
        where: {
          serviceId: service.id,
          status: {
            in: ["IN_PROGRESS", "RETURNED_FOR_EDIT", "ON_HOLD", "INTEGRATION_FAILED"],
          },
          ...applicantMatchWhere,
        },
        select: { requestNumber: true },
      });
      if (activeReq) {
        return NextResponse.json(
          {
            error: `لا يمكن تسجيل طلب جديد لوجود طلب قائم برقم (${activeReq.requestNumber}) ما زال قيد المعالجة على هذه الخدمة.`,
          },
          { status: 400 }
        );
      }
    }

    const { businessRules } = unpackFormSchema(service.formSchema);

    // 1. Server-side BEFORE_SUBMIT API Gate (blocks saving if API returns error)
    const beforeApiRes = await executeServerApiRules({
      rules: businessRules,
      trigger: "BEFORE_SUBMIT",
      formData: formData || {},
      applicant,
    });
    if (beforeApiRes.blocked) {
      return NextResponse.json(
        { error: beforeApiRes.errorMessage || "تعذر حفظ الطلب بناءً على نتيجة التحقق الخارجي." },
        { status: 400 }
      );
    }

    // 1b. Service Fee Rule Check (PAY_BEFORE_SUBMIT vs PAY_AFTER_SUBMIT)
    const feeResult = await calculateServiceFeeServer({
      service,
      formData: formData || {},
      applicant: applicant || {},
    });
    const hasBillableFee = feeResult.enabled && feeResult.isPaid && feeResult.amount > 0;
    if (
      hasBillableFee &&
      feeResult.paymentTiming === "PAY_BEFORE_SUBMIT" &&
      !prePaymentConfirmed
    ) {
      return NextResponse.json(
        {
          error: `لا يمكن إرسال الطلب إلا بعد سداد رسوم الخدمة (${feeResult.amount} ر.س).`,
        },
        { status: 400 }
      );
    }

    const generatedInvoiceNo = hasBillableFee
      ? `SDD-${new Date().getFullYear()}-${Math.floor(100000 + Math.random() * 899999)}`
      : null;
    const generatedPaymentRef =
      hasBillableFee && feeResult.paymentTiming === "PAY_BEFORE_SUBMIT" && prePaymentConfirmed
        ? `PAY-${Math.floor(10000000 + Math.random() * 89999999)}`
        : null;
    const paidAtDate = generatedPaymentRef ? new Date() : null;
    const initialBeneficiaryStatus =
      hasBillableFee && feeResult.paymentTiming === "PAY_AFTER_SUBMIT"
        ? "AWAITING_PAYMENT"
        : "UNDER_REVIEW";

    const requestNumber = String(Math.floor(100000 + Math.random() * 899999));

    // If service uses a State-Machine Workflow, initialize at its start stage
    const smStages = service.workflow?.stages || [];
    const startStage = smStages.find((s) => s.isStart) || smStages[0];

    const paymentDbFields = hasBillableFee
      ? {
          paymentAmount: feeResult.amount,
          paymentInvoiceNo: generatedInvoiceNo,
          paymentStatus: generatedPaymentRef ? "PAID" : "UNPAID",
          paymentRef: generatedPaymentRef,
          paidAt: paidAtDate,
        }
      : {};

    const created = draftId
      ? await prisma.serviceRequest.update({
          where: { id: String(draftId) },
          data: {
            formData: JSON.stringify(formData || {}),
            formSchemaSnapshot: service.formSchema,
            workflowSnapshot: service.workflowSteps,
            integrationOutputs: JSON.stringify(beforeApiRes.integrationOutputsPatch || {}),
            currentStepIndex: 0,
            currentStageCode: startStage?.code || null,
            currentStageName: startStage?.nameAr || null,
            status: "IN_PROGRESS",
            beneficiaryStatus: initialBeneficiaryStatus,
            termsAcceptedAt: new Date(),
            ...paymentDbFields,
          },
        })
      : await prisma.serviceRequest.create({
          data: {
            requestNumber,
            serviceId: service.id,
            serviceName: service.name,
            serviceVersion: service.version,
            systemId: service.systemId || null,
            applicantName: applicant.fullName,
            applicantNationalId: applicant.nationalId,
            applicantType: applicant.accountType,
            applicantEmail: applicant.email || "user@naama.sa",
            applicantPhone: applicant.phone || "0500000000",
            applicantOrgName: applicant.orgName || null,
            applicantCrNumber: applicant.crNumber || null,
            applicantAddress: applicant.address || null,
            formData: JSON.stringify(formData || {}),
            formSchemaSnapshot: service.formSchema,
            workflowSnapshot: service.workflowSteps,
            integrationOutputs: JSON.stringify(beforeApiRes.integrationOutputsPatch || {}),
            currentStepIndex: 0,
            currentStageCode: startStage?.code || null,
            currentStageName: startStage?.nameAr || null,
            status: "IN_PROGRESS",
            beneficiaryStatus: initialBeneficiaryStatus,
            ...paymentDbFields,
          },
        });

    await prisma.requestLog.create({
      data: {
        requestId: created.id,
        stepIndex: -1,
        stepName: "تقديم الطلب",
        stepType: "SUBMIT",
        actorName: applicant.fullName,
        actorRole: `مستفيد (${applicant.accountType})`,
        action: "SUBMITTED",
        comment: "تم تقديم الطلب بنجاح والموافقة على اتفاقية الاستخدام عبر نفاذ.",
      },
    });

    if (hasBillableFee && generatedPaymentRef) {
      await prisma.requestLog.create({
        data: {
          requestId: created.id,
          stepIndex: -1,
          stepName: "سداد رسوم الخدمة (قبل الإرسال)",
          stepType: "WSO2",
          actorName: applicant.fullName,
          actorRole: `مستفيد (${applicant.accountType})`,
          action: "PAYMENT_VERIFIED",
          comment: `تم سداد فاتورة سداد رقم ${generatedInvoiceNo} بمبلغ ${feeResult.amount} ر.س قبل إرسال الطلب (${feeResult.breakdown}).`,
          payloadSnapshot: JSON.stringify({
            invoiceNo: generatedInvoiceNo,
            amount: feeResult.amount,
            paymentRef: generatedPaymentRef,
            paymentMethod: paymentMethod || "MADA",
            mode: feeResult.mode,
            paid: true,
          }),
        },
      });
    }

    // Log BEFORE_SUBMIT API executions
    for (const apiLog of beforeApiRes.logs) {
      await prisma.requestLog.create({
        data: {
          requestId: created.id,
          stepIndex: -1,
          stepName: `قبل الإرسال: ${apiLog.ruleName}`,
          stepType: "WSO2",
          actorName: "محرك قواعد الأعمال (WSO2)",
          actorRole: "تكامل آلي قبل الحفظ",
          action: apiLog.ok ? "WSO2_SUCCESS" : "WSO2_FAILED",
          comment: apiLog.message,
          payloadSnapshot: JSON.stringify({
            endpoint: apiLog.endpointPath,
            gateway: apiLog.gateway,
            request: apiLog.requestPayload,
            response: apiLog.responseBody,
          }),
        },
      });
    }

    // 2. Server-side AFTER_SUBMIT API Hooks (with generated requestNumber!)
    const afterApiRes = await executeServerApiRules({
      rules: businessRules,
      trigger: "AFTER_SUBMIT",
      formData: formData || {},
      applicant,
      requestMeta: {
        id: created.id,
        requestNumber: created.requestNumber,
        serviceCode: service.code,
        serviceName: service.name,
      },
    });

    if (
      Object.keys(afterApiRes.integrationOutputsPatch).length > 0 ||
      afterApiRes.logs.length > 0
    ) {
      const mergedOutputs = {
        ...beforeApiRes.integrationOutputsPatch,
        ...afterApiRes.integrationOutputsPatch,
      };
      await prisma.serviceRequest.update({
        where: { id: created.id },
        data: { integrationOutputs: JSON.stringify(mergedOutputs) },
      });

      for (const apiLog of afterApiRes.logs) {
        await prisma.requestLog.create({
          data: {
            requestId: created.id,
            stepIndex: -1,
            stepName: `بعد الإرسال: ${apiLog.ruleName}`,
            stepType: "WSO2",
            actorName: "محرك قواعد الأعمال (WSO2)",
            actorRole: "تكامل آلي بعد الحفظ",
            action: apiLog.ok ? "WSO2_SUCCESS" : "WSO2_FAILED",
            comment: apiLog.message,
            payloadSnapshot: JSON.stringify({
              endpoint: apiLog.endpointPath,
              gateway: apiLog.gateway,
              request: apiLog.requestPayload,
              response: apiLog.responseBody,
            }),
          },
        });
      }
    }

    // If using State-Machine Workflow, dispatch startStage notifications and return
    if (startStage) {
      await dispatchStageNotifications({
        stageId: startStage.id,
        stageCode: startStage.code,
        stageName: startStage.nameAr,
        notificationsJson: startStage.notifications,
        request: created,
      }).catch((err) => console.error("Start stage notification error:", err));

      const refreshed = await prisma.serviceRequest.findUnique({
        where: { id: created.id },
        include: { logs: { orderBy: { createdAt: "asc" } } },
      });
      return NextResponse.json(serializeRequest(refreshed!), { status: 201 });
    }

    // Legacy sequential workflow advance
    const updated = await advanceWorkflow(created.id);
    return NextResponse.json(serializeRequest(updated!), { status: 201 });
  } catch (error) {
    console.error("Submit request error:", error);
    return NextResponse.json({ error: "تعذر إرسال الطلب" }, { status: 400 });
  }
}
