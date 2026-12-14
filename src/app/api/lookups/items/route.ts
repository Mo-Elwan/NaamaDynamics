import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const category = String(body.category || "").trim();
    const label = String(body.label || "").trim();
    const rawCode = String(body.code || "").trim();
    const code = rawCode || `ITEM-${Math.floor(1000 + Math.random() * 9000)}`;

    if (!category || !label) {
      return NextResponse.json({ error: "يرجى إدخال اسم العنصر والجدول" }, { status: 400 });
    }

    const existing = await prisma.lookupItem.findUnique({
      where: { category_code: { category, code } },
    });
    const finalCode = existing ? `${code}-${Math.floor(10 + Math.random() * 89)}` : code;

    const created = await prisma.lookupItem.create({
      data: {
        category,
        code: finalCode,
        label,
        parentCode: body.parentCode ? String(body.parentCode).trim() : null,
        sortOrder: Number(body.sortOrder) || 0,
      },
    });
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    console.error("Create LookupItem error:", err);
    return NextResponse.json({ error: "تعذر إضافة العنصر" }, { status: 400 });
  }
}
