import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureLookupsSeeded } from "@/lib/lookups-seed";

export async function GET(request: NextRequest) {
  try {
    await ensureLookupsSeeded();
    const { searchParams } = new URL(request.url);
    const category = searchParams.get("category");
    const parent = searchParams.get("parent")?.trim();

    if (!category) {
      const tables = await prisma.lookupTable.findMany({
        orderBy: { createdAt: "asc" },
      });
      const counts = await prisma.lookupItem.groupBy({
        by: ["category"],
        _count: { id: true },
      });
      const countMap = new Map(counts.map((c) => [c.category, c._count.id]));

      return NextResponse.json({
        tables: tables.map((t) => ({
          ...t,
          itemCount: countMap.get(t.code) ?? 0,
        })),
      });
    }

    let items = await prisma.lookupItem.findMany({
      where: { category },
      orderBy: [{ sortOrder: "asc" }, { label: "asc" }],
    });

    if (parent) {
      const parentItem = await prisma.lookupItem.findFirst({
        where: {
          OR: [{ code: parent }, { label: parent }],
        },
      });
      const targetParentCode = parentItem?.code || parent;
      items = items.filter((item) => item.parentCode === targetParentCode);
    }

    return NextResponse.json(items);
  } catch (err) {
    console.error("Lookups API error:", err);
    return NextResponse.json({ error: "تعذر جلب بيانات القائمة" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await ensureLookupsSeeded();
    const body = await request.json();
    const rawCode = String(body.code || "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, "_");
    const code = rawCode || `lookup_${Math.floor(1000 + Math.random() * 9000)}`;
    const name = String(body.name || "").trim();

    if (!name) {
      return NextResponse.json({ error: "يرجى إدخال اسم جدول الـ Lookup" }, { status: 400 });
    }

    const existing = await prisma.lookupTable.findUnique({ where: { code } });
    const finalCode = existing ? `${code}_${Math.floor(100 + Math.random() * 899)}` : code;

    const created = await prisma.lookupTable.create({
      data: {
        code: finalCode,
        name,
        description: String(body.description || "").trim(),
        parentTableCode: body.parentTableCode ? String(body.parentTableCode).trim() : null,
      },
    });

    return NextResponse.json({ ...created, itemCount: 0 }, { status: 201 });
  } catch (err) {
    console.error("Create LookupTable error:", err);
    return NextResponse.json({ error: "تعذر إنشاء جدول الـ Lookup" }, { status: 400 });
  }
}
