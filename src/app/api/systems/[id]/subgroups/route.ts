import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: systemId } = await context.params;
    const body = await request.json();
    const nameAr = String(body.nameAr || "").trim();
    if (!nameAr) {
      return NextResponse.json({ error: "اسم المجموعة الفرعية مطلوب" }, { status: 400 });
    }
    const rawCode = String(body.code || "")
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_]/g, "_");
    const code = rawCode || `SG_${Math.floor(1000 + Math.random() * 8999)}`;

    const created = await prisma.systemSubGroup.create({
      data: {
        systemId,
        code,
        nameAr,
        nameEn: String(body.nameEn || "").trim(),
        sortOrder: Number(body.sortOrder) || 10,
      },
    });
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    console.error("POST subGroup error:", err);
    return NextResponse.json({ error: "تعذر إضافة المجموعة الفرعية" }, { status: 400 });
  }
}

export async function DELETE(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const subGroupId = searchParams.get("subGroupId");
  if (!subGroupId) return NextResponse.json({ error: "subGroupId required" }, { status: 400 });
  await prisma.systemSubGroup.delete({ where: { id: subGroupId } });
  return NextResponse.json({ deleted: true });
}
