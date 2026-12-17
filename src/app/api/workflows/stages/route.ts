import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const workflowId = String(body.workflowId || "");
    const nameAr = String(body.nameAr || "").trim();
    const rawCode = String(body.code || "").trim().replace(/[^A-Za-z0-9_]/g, "");
    const code = rawCode || `Stage_${Math.floor(100 + Math.random() * 899)}`;

    if (!workflowId || !nameAr) {
      return NextResponse.json({ error: "اسم المرحلة ومسار العمل مطلوبان" }, { status: 400 });
    }

    const maxOrder = await prisma.workflowStage.aggregate({
      where: { workflowId },
      _max: { order: true },
    });

    const created = await prisma.workflowStage.create({
      data: {
        workflowId,
        order: body.order ? Number(body.order) : (maxOrder._max.order || 0) + 1,
        code,
        nameAr,
        nameEn: String(body.nameEn || code).trim(),
        actorType: body.actorType || "EMPLOYEE_GROUP",
        statusName: String(body.statusName || nameAr).trim(),
        isStart: Boolean(body.isStart),
        isEnd: Boolean(body.isEnd),
        allowApplicantCancel: Boolean(body.allowApplicantCancel),
        isActive: body.isActive ?? true,
        wso2ConnectorId: body.wso2ConnectorId || null,
        wso2EndpointPath: body.wso2EndpointPath || null,
        wso2RequestTemplate: body.wso2RequestTemplate || null,
        stageFormSchema: body.stageFormSchema
          ? JSON.stringify(body.stageFormSchema)
          : "[]",
        notifications: body.notifications
          ? typeof body.notifications === "string"
            ? body.notifications
            : JSON.stringify(body.notifications)
          : "[]",
        beneficiaryStatus: body.beneficiaryStatus || "UNDER_REVIEW",
      },
      include: { transitions: true, actors: { include: { group: true } } },
    });

    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    console.error("POST stage error:", err);
    return NextResponse.json({ error: "تعذر إضافة المرحلة، تأكد من عدم تكرار رمز المرحلة" }, { status: 400 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const id = String(body.id || "");
    const updated = await prisma.workflowStage.update({
      where: { id },
      data: {
        order: body.order !== undefined ? Number(body.order) : undefined,
        nameAr: body.nameAr,
        nameEn: body.nameEn,
        actorType: body.actorType,
        statusName: body.statusName,
        isStart: body.isStart,
        isEnd: body.isEnd,
        allowApplicantCancel: body.allowApplicantCancel,
        isActive: body.isActive,
        beneficiaryStatus: body.beneficiaryStatus ?? undefined,
        wso2ConnectorId: body.wso2ConnectorId ?? undefined,
        wso2EndpointPath: body.wso2EndpointPath ?? undefined,
        wso2RequestTemplate: body.wso2RequestTemplate ?? undefined,
        stageFormSchema:
          body.stageFormSchema !== undefined
            ? typeof body.stageFormSchema === "string"
              ? body.stageFormSchema
              : JSON.stringify(body.stageFormSchema)
            : undefined,
        notifications:
          body.notifications !== undefined
            ? typeof body.notifications === "string"
              ? body.notifications
              : JSON.stringify(body.notifications)
            : undefined,
      },
    });
    if (body.nameAr) {
      await prisma.stageTransition.updateMany({
        where: {
          toStageCode: updated.code,
          fromStage: { workflowId: updated.workflowId },
        },
        data: { toStageNameAr: updated.nameAr },
      });
    }
    return NextResponse.json(updated);
  } catch (err) {
    console.error("PUT stage error:", err);
    return NextResponse.json({ error: "تعذر تحديث المرحلة" }, { status: 400 });
  }
}

export async function DELETE(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
  const existing = await prisma.workflowStage.findUnique({ where: { id } });
  if (existing) {
    await prisma.stageTransition.deleteMany({
      where: {
        toStageCode: existing.code,
        fromStage: { workflowId: existing.workflowId },
      },
    });
    await prisma.workflowStage.delete({ where: { id } });
  }
  return NextResponse.json({ deleted: true });
}
