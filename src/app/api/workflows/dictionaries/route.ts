import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureEnterpriseSeeded } from "@/lib/bootstrap-seed";

export async function GET(request: NextRequest) {
  await ensureEnterpriseSeeded();
  const { searchParams } = new URL(request.url);
  const dictType = searchParams.get("dictType");
  const items = await prisma.workflowDictItem.findMany({
    where: dictType ? { dictType } : undefined,
    orderBy: { code: "asc" },
  });
  return NextResponse.json(items);
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const dictType = String(body.dictType || "ACTION");
    const nameAr = String(body.nameAr || "").trim();
    const rawCode = String(body.code || "").trim().replace(/[^A-Za-z0-9_]/g, "");
    const code = rawCode || `${dictType}_${Math.floor(100 + Math.random() * 899)}`;

    if (!nameAr) {
      return NextResponse.json({ error: "الاسم العربي مطلوب" }, { status: 400 });
    }

    const created = await prisma.workflowDictItem.create({
      data: {
        dictType,
        code,
        nameAr,
        nameEn: String(body.nameEn || code).trim(),
        color: body.color || "green",
        isActive: true,
      },
    });
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    console.error("POST dictionary error:", err);
    return NextResponse.json({ error: "تعذر إضافة العنصر، تأكد من عدم تكرار الرمز" }, { status: 400 });
  }
}

export async function DELETE(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
  await prisma.workflowDictItem.delete({ where: { id } });
  return NextResponse.json({ deleted: true });
}
