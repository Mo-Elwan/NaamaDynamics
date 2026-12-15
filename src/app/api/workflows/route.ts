import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureEnterpriseSeeded } from "@/lib/bootstrap-seed";
import { recordAuditLog } from "@/lib/audit-logger";

export async function GET() {
  try {
    await ensureEnterpriseSeeded();
    const [workflows, dictionaries] = await Promise.all([
      prisma.workflow.findMany({
        include: {
          _count: { select: { services: true } },
          stages: {
            orderBy: { order: "asc" },
            include: {
              transitions: { orderBy: { order: "asc" } },
              actors: {
                include: {
                  group: { select: { id: true, code: true, nameAr: true, nameEn: true, scope: true } },
                },
              },
            },
          },
        },
        orderBy: { createdAt: "asc" },
      }),
      prisma.workflowDictItem.findMany({
        orderBy: { code: "asc" },
      }),
    ]);

    return NextResponse.json({ workflows, dictionaries });
  } catch (err) {
    console.error("GET /api/workflows error:", err);
    return NextResponse.json({ error: "تعذر جلب مسارات العمل" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await ensureEnterpriseSeeded();
    const body = await request.json();
    const rawCode = String(body.code || "")
      .trim()
      .replace(/[^A-Za-z0-9_]/g, "");
    const code = rawCode || `Workflow_${Math.floor(100 + Math.random() * 899)}`;
    const nameAr = String(body.nameAr || "").trim();
    if (!nameAr) {
      return NextResponse.json({ error: "الاسم العربي لمسار العمل مطلوب" }, { status: 400 });
    }

    const created = await prisma.workflow.create({
      data: {
        code,
        nameAr,
        nameEn: String(body.nameEn || code).trim(),
        description: String(body.description || "").trim(),
        isDefault: Boolean(body.isDefault),
        isActive: body.isActive ?? true,
      },
      include: {
        _count: { select: { services: true } },
        stages: { include: { transitions: true, actors: { include: { group: true } } } },
      },
    });
    await recordAuditLog({
      entityType: "WORKFLOW",
      entityId: created.id,
      entityName: created.nameAr,
      action: "CREATE",
      summary: `إنشاء مسار عمل جديد «${created.nameAr}» (${created.code})`,
      details: [`رمز المسار: ${created.code}`],
    });

    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    console.error("POST /api/workflows error:", err);
    return NextResponse.json({ error: "تعذر إنشاء مسار العمل، تأكد من عدم تكرار الرمز" }, { status: 400 });
  }
}
