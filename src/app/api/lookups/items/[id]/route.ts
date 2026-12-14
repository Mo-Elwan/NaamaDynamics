import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const updated = await prisma.lookupItem.update({
      where: { id },
      data: {
        label: String(body.label || "").trim(),
        code: String(body.code || "").trim(),
        parentCode: body.parentCode ? String(body.parentCode).trim() : null,
        sortOrder: Number(body.sortOrder) || 0,
      },
    });
    return NextResponse.json(updated);
  } catch (err) {
    console.error("Update LookupItem error:", err);
    return NextResponse.json({ error: "تعذر تعديل العنصر" }, { status: 400 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    await prisma.lookupItem.delete({ where: { id } });
    return NextResponse.json({ deleted: true });
  } catch (err) {
    console.error("Delete LookupItem error:", err);
    return NextResponse.json({ error: "تعذر حذف العنصر" }, { status: 400 });
  }
}
