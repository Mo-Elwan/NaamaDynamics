import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { serializeRequest } from "@/lib/serializers";
import { advanceWorkflow } from "@/lib/workflow-engine";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status");
  const applicantType = searchParams.get("applicantType");
  const q = searchParams.get("q")?.trim().toLowerCase();

  const requests = await prisma.serviceRequest.findMany({
    where: {
      ...(status && status !== "ALL" ? { status } : {}),
      ...(applicantType && applicantType !== "ALL" ? { applicantType } : {}),
    },
    include: { logs: { orderBy: { createdAt: "asc" } } },
    orderBy: { createdAt: "desc" },
  });

  let parsed = requests.map(serializeRequest);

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
    const { serviceId, applicant, formData } = body;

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

    const requestNumber = String(Math.floor(100000 + Math.random() * 899999));

    // If service uses a State-Machine Workflow, initialize at its start stage
    const smStages = service.workflow?.stages || [];
    const startStage = smStages.find((s) => s.isStart) || smStages[0];

    const created = await prisma.serviceRequest.create({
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
        integrationOutputs: JSON.stringify({}),
        currentStepIndex: 0,
        currentStageCode: startStage?.code || null,
        currentStageName: startStage?.nameAr || null,
        status: "IN_PROGRESS",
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

    // If using State-Machine Workflow without leading legacy WSO2 steps, return directly
    if (startStage) {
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
