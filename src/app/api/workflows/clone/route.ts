import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const sourceWorkflowId = String(body.sourceWorkflowId || "").trim();
    const nameAr = String(body.nameAr || "").trim();
    const description = String(body.description || "").trim();
    const includeActors = body.includeActors !== false;

    if (!sourceWorkflowId || !nameAr) {
      return NextResponse.json(
        { error: "يرجى اختيار المسار المصدر وإدخال اسم المسار الجديد" },
        { status: 400 }
      );
    }

    const source = await prisma.workflow.findUnique({
      where: { id: sourceWorkflowId },
      include: {
        stages: {
          orderBy: { order: "asc" },
          include: {
            transitions: { orderBy: { order: "asc" } },
            actors: true,
          },
        },
      },
    });

    if (!source) {
      return NextResponse.json({ error: "مسار العمل المصدر غير موجود" }, { status: 404 });
    }

    const newCode = `${source.code}_Copy_${Math.floor(100 + Math.random() * 899)}`;

    const cloned = await prisma.workflow.create({
      data: {
        code: newCode,
        nameAr,
        nameEn: `${source.nameEn || source.code} (Copy)`,
        description: description || source.description,
        isDefault: false,
        isActive: true,
      },
    });

    for (const st of source.stages) {
      const createdStage = await prisma.workflowStage.create({
        data: {
          workflowId: cloned.id,
          order: st.order,
          code: st.code,
          nameAr: st.nameAr,
          nameEn: st.nameEn,
          actorType: st.actorType,
          statusName: st.statusName,
          isStart: st.isStart,
          isEnd: st.isEnd,
          allowApplicantCancel: st.allowApplicantCancel,
          isActive: st.isActive,
          wso2ConnectorId: st.wso2ConnectorId,
          wso2EndpointPath: st.wso2EndpointPath,
          wso2RequestTemplate: st.wso2RequestTemplate,
          wso2ResponseMapping: st.wso2ResponseMapping,
        },
      });

      for (const tr of st.transitions) {
        await prisma.stageTransition.create({
          data: {
            fromStageId: createdStage.id,
            order: tr.order,
            actionCode: tr.actionCode,
            actionNameAr: tr.actionNameAr,
            actionColor: tr.actionColor,
            toStageCode: tr.toStageCode,
            toStageNameAr: tr.toStageNameAr,
            requiresComment: tr.requiresComment,
            allowedGroupIds: tr.allowedGroupIds,
            isActive: tr.isActive,
          },
        });
      }

      if (includeActors) {
        for (const act of st.actors) {
          await prisma.stageActor.create({
            data: {
              stageId: createdStage.id,
              groupId: act.groupId,
            },
          });
        }
      }
    }

    const fullCloned = await prisma.workflow.findUnique({
      where: { id: cloned.id },
      include: {
        _count: { select: { services: true } },
        stages: {
          orderBy: { order: "asc" },
          include: {
            transitions: { orderBy: { order: "asc" } },
            actors: {
              include: {
                group: { select: { id: true, code: true, nameAr: true, nameEn: true, scope: true } },
              },
            },
          },
        },
      },
    });

    return NextResponse.json(fullCloned, { status: 201 });
  } catch (err) {
    console.error("Clone workflow error:", err);
    return NextResponse.json({ error: "تعذر نسخ مسار العمل" }, { status: 500 });
  }
}
