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

  return NextResponse.json({
    ...serializeRequest(reqRecord),
    activeTransitions: currentSmStage?.transitions || [],
    stateMachineStages:
      reqRecord.service.workflow?.stages.map((st) => ({
        id: st.id,
        order: st.order,
        code: st.code,
        nameAr: st.nameAr,
        actorType: st.actorType,
        isEnd: st.isEnd,
      })) || [],
  });
}
