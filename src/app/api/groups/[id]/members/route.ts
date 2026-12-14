import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: groupId } = await context.params;
    const body = await request.json();
    const username = String(body.username || "").trim();
    if (!username) {
      return NextResponse.json({ error: "اسم المستخدم أو البريد مطلوب" }, { status: 400 });
    }
    const created = await prisma.groupMember.create({
      data: {
        groupId,
        username,
        displayName: String(body.displayName || username).trim(),
        isActive: body.isActive ?? true,
      },
    });
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    console.error("Add member error:", err);
    return NextResponse.json({ error: "العضو مضاف مسبقاً لهذه المجموعة" }, { status: 400 });
  }
}

export async function DELETE(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const memberId = searchParams.get("memberId");
  if (!memberId) return NextResponse.json({ error: "memberId required" }, { status: 400 });
  await prisma.groupMember.delete({ where: { id: memberId } });
  return NextResponse.json({ deleted: true });
}
