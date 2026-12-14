import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const stageId = String(body.stageId || "");
    const groupId = String(body.groupId || "");
    if (!stageId || !groupId) {
      return NextResponse.json({ error: "stageId and groupId required" }, { status: 400 });
    }

    const created = await prisma.stageActor.upsert({
      where: { stageId_groupId: { stageId, groupId } },
      update: {},
      create: { stageId, groupId },
      include: { group: true },
    });
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    console.error("POST stage actor error:", err);
    return NextResponse.json({ error: "تعذر ربط المجموعة بالمرحلة" }, { status: 400 });
  }
}

export async function DELETE(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
  await prisma.stageActor.delete({ where: { id } });
  return NextResponse.json({ deleted: true });
}
