import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { serializeRequest } from "@/lib/serializers";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const reqRecord = await prisma.serviceRequest.findUnique({
    where: { id },
    include: {
      logs: { orderBy: { createdAt: "asc" } },
      service: {
        include: {
          workflow: {
            include: {
              stages: {
                orderBy: { order: "asc" },
                include: {
                  transitions: { where: { isActive: true }, orderBy: { order: "asc" } },
                },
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

  const currentSmStage = reqRecord.currentStageCode
    ? reqRecord.service.workflow?.stages.find((s) => s.code === reqRecord.currentStageCode)
    : null;

  let currentStageFormSchema: unknown[] = [];
  if (currentSmStage?.stageFormSchema) {
    try {
      const parsed = JSON.parse(currentSmStage.stageFormSchema);
      if (Array.isArray(parsed)) currentStageFormSchema = parsed;
    } catch {
      currentStageFormSchema = [];
    }
  }

  const employeeGroups = await prisma.employeeGroup.findMany({
    where: { isActive: true },
    include: { members: { where: { isActive: true } } },
    orderBy: { nameAr: "asc" },
  });

  return NextResponse.json({
    ...serializeRequest(reqRecord),
    activeTransitions: currentSmStage?.transitions || [],
    currentStageFormSchema,
    employeeGroups: employeeGroups.map((g) => ({
      id: g.id,
      code: g.code,
      nameAr: g.nameAr,
      members: g.members.map((m) => ({
        username: m.username,
        displayName: m.displayName || m.username,
      })),
    })),
    stateMachineStages:
      reqRecord.service.workflow?.stages.map((st) => ({
        id: st.id,
        order: st.order,
        code: st.code,
        nameAr: st.nameAr,
        actorType: st.actorType,
        isEnd: st.isEnd,
        beneficiaryStatus: st.beneficiaryStatus,
      })) || [],
  });
}
