import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const fromStageId = String(body.fromStageId || "");
    const actionNameAr = String(body.actionNameAr || "").trim();
    const toStageCode = String(body.toStageCode || "").trim();

    if (!fromStageId || !actionNameAr || !toStageCode) {
      return NextResponse.json({ error: "بيانات قاعدة الانتقال غير مكتملة" }, { status: 400 });
    }

    const maxOrder = await prisma.stageTransition.aggregate({
      where: { fromStageId },
      _max: { order: true },
    });

    const allowedGroupIdsStr = Array.isArray(body.allowedGroupIds)
      ? JSON.stringify(body.allowedGroupIds)
      : typeof body.allowedGroupIds === "string"
        ? body.allowedGroupIds
        : "[]";

    const created = await prisma.stageTransition.create({
      data: {
        fromStageId,
        order: (maxOrder._max.order || 0) + 1,
        actionCode: String(body.actionCode || "CUSTOM").toUpperCase(),
        actionNameAr,
        actionColor: body.actionColor || "green",
        toStageCode,
        toStageNameAr: String(body.toStageNameAr || toStageCode),
        requiresComment: Boolean(body.requiresComment),
        allowedGroupIds: allowedGroupIdsStr,
        isActive: body.isActive ?? true,
      },
    });

    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    console.error("POST transition error:", err);
    return NextResponse.json({ error: "تعذر إضافة قاعدة الانتقال" }, { status: 400 });
  }
}

export async function PUT(request: NextRequest) {
  const body = await request.json();
  const allowedGroupIdsStr =
    body.allowedGroupIds !== undefined
      ? Array.isArray(body.allowedGroupIds)
        ? JSON.stringify(body.allowedGroupIds)
        : String(body.allowedGroupIds)
      : undefined;

  const updated = await prisma.stageTransition.update({
    where: { id: String(body.id) },
    data: {
      actionCode: body.actionCode,
      actionNameAr: body.actionNameAr,
      actionColor: body.actionColor,
      toStageCode: body.toStageCode,
      toStageNameAr: body.toStageNameAr,
      requiresComment: Boolean(body.requiresComment),
      ...(allowedGroupIdsStr !== undefined ? { allowedGroupIds: allowedGroupIdsStr } : {}),
      isActive: body.isActive ?? true,
    },
  });
  return NextResponse.json(updated);
}

export async function DELETE(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
  await prisma.stageTransition.delete({ where: { id } });
  return NextResponse.json({ deleted: true });
}
