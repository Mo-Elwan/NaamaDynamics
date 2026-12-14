import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureEnterpriseSeeded } from "@/lib/bootstrap-seed";

export async function GET() {
  try {
    await ensureEnterpriseSeeded();
    const systems = await prisma.ministrySystem.findMany({
      include: {
        subGroups: {
          orderBy: { sortOrder: "asc" },
          include: { _count: { select: { services: true } } },
        },
        _count: {
          select: {
            services: true,
            lookupTables: true,
            employeeGroups: true,
          },
        },
      },
      orderBy: { sortOrder: "asc" },
    });

    return NextResponse.json(
      systems.map((s) => ({
        ...s,
        settings: JSON.parse(s.settings || "{}"),
      }))
    );
  } catch (err) {
    console.error("GET /api/systems error:", err);
    return NextResponse.json({ error: "تعذر جلب الأنظمة" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await ensureEnterpriseSeeded();
    const body = await request.json();
    const rawCode = String(body.code || "")
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_]/g, "_");
    const code = rawCode || `SYS_${Math.floor(100 + Math.random() * 899)}`;
    const nameAr = String(body.nameAr || "").trim();
    if (!nameAr) {
      return NextResponse.json({ error: "اسم النظام مطلوب" }, { status: 400 });
    }

    const created = await prisma.ministrySystem.create({
      data: {
        code,
        nameAr,
        nameEn: String(body.nameEn || "").trim(),
        description: String(body.description || "").trim(),
        icon: body.icon || "Layers",
        settings: JSON.stringify(body.settings || { defaultSla: "3-5 أيام" }),
        sortOrder: Number(body.sortOrder) || 99,
      },
      include: {
        subGroups: true,
        _count: { select: { services: true, lookupTables: true, employeeGroups: true } },
      },
    });

    return NextResponse.json(
      { ...created, settings: JSON.parse(created.settings || "{}") },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/systems error:", err);
    return NextResponse.json({ error: "تعذر إنشاء النظام، تأكد من عدم تكرار الرمز" }, { status: 400 });
  }
}
