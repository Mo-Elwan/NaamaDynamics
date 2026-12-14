import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const updated = await prisma.ministrySystem.update({
      where: { id },
      data: {
        nameAr: body.nameAr,
        nameEn: body.nameEn,
        description: body.description,
        isActive: body.isActive ?? true,
        settings: body.settings ? JSON.stringify(body.settings) : undefined,
      },
    });
    return NextResponse.json({ ...updated, settings: JSON.parse(updated.settings || "{}") });
  } catch (err) {
    console.error("PUT /api/systems/[id] error:", err);
    return NextResponse.json({ error: "تعذر تحديث النظام" }, { status: 400 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  await prisma.ministrySystem.delete({ where: { id } });
  return NextResponse.json({ deleted: true });
}
