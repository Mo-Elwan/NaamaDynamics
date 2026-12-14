import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const updated = await prisma.lookupTable.update({
      where: { id },
      data: {
        name: String(body.name || "").trim(),
        description: String(body.description || "").trim(),
        parentTableCode: body.parentTableCode ? String(body.parentTableCode).trim() : null,
      },
    });
    return NextResponse.json(updated);
  } catch (err) {
    console.error("Update LookupTable error:", err);
    return NextResponse.json({ error: "تعذر تحديث جدول الـ Lookup" }, { status: 400 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const table = await prisma.lookupTable.findUnique({ where: { id } });
    if (!table) {
      return NextResponse.json({ error: "الجدول غير موجود" }, { status: 404 });
    }
    await prisma.lookupItem.deleteMany({ where: { category: table.code } });
    await prisma.lookupTable.delete({ where: { id } });
    return NextResponse.json({ deleted: true });
  } catch (err) {
    console.error("Delete LookupTable error:", err);
    return NextResponse.json({ error: "تعذر حذف جدول الـ Lookup" }, { status: 400 });
  }
}
