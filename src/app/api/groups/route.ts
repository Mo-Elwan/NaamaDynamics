import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureEnterpriseSeeded } from "@/lib/bootstrap-seed";

export async function GET(request: NextRequest) {
  try {
    await ensureEnterpriseSeeded();
    const { searchParams } = new URL(request.url);
    const systemId = searchParams.get("systemId");

    const groups = await prisma.employeeGroup.findMany({
      where: systemId ? { systemId } : undefined,
      include: {
        system: { select: { id: true, code: true, nameAr: true } },
        members: { orderBy: { createdAt: "desc" } },
        stageActors: {
          include: {
            stage: {
              select: {
                id: true,
                code: true,
                nameAr: true,
                workflow: { select: { id: true, nameAr: true, code: true } },
              },
            },
          },
        },
      },
      orderBy: { createdAt: "asc" },
    });

    return NextResponse.json(groups);
  } catch (err) {
    console.error("GET /api/groups error:", err);
    return NextResponse.json({ error: "تعذر جلب المجموعات" }, { status: 500 });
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
    const code = rawCode || `GRP_${Math.floor(1000 + Math.random() * 8999)}`;
    const nameAr = String(body.nameAr || "").trim();
    if (!nameAr) {
      return NextResponse.json({ error: "الاسم العربي للمجموعة مطلوب" }, { status: 400 });
    }

    const created = await prisma.employeeGroup.create({
      data: {
        code,
        nameAr,
        nameEn: String(body.nameEn || "").trim(),
        scope: body.scope || "ALL_BRANCHES",
        systemId: body.systemId || null,
        isActive: body.isActive ?? true,
      },
      include: {
        system: { select: { id: true, code: true, nameAr: true } },
        members: true,
        stageActors: true,
      },
    });
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    console.error("POST /api/groups error:", err);
    return NextResponse.json({ error: "تعذر إنشاء المجموعة، تأكد من عدم تكرار الرمز" }, { status: 400 });
  }
}
