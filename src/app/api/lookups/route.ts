import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureLookupsSeeded, LOOKUP_CATEGORIES } from "@/lib/lookups-seed";

export async function GET(request: NextRequest) {
  try {
    await ensureLookupsSeeded();
    const { searchParams } = new URL(request.url);
    const category = searchParams.get("category");
    const parent = searchParams.get("parent")?.trim();

    if (!category) {
      return NextResponse.json({ categories: LOOKUP_CATEGORIES });
    }

    let items = await prisma.lookupItem.findMany({
      where: { category },
      orderBy: [{ sortOrder: "asc" }, { label: "asc" }],
    });

    if (parent) {
      // Match either direct parentCode (e.g. "RIYADH") OR lookup a parent item whose label matches (e.g. "الرياض")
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
