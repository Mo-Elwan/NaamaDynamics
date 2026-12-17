import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { serializeService } from "@/lib/serializers";
import { ensureEnterpriseSeeded } from "@/lib/bootstrap-seed";
import { packFormSchema } from "@/lib/rules-engine";
import { recordAuditLog } from "@/lib/audit-logger";
import type { BeneficiaryType } from "@/lib/types";

export async function GET(request: NextRequest) {
  await ensureEnterpriseSeeded();
  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status");
  const beneficiary = searchParams.get("beneficiary");
  const systemId = searchParams.get("systemId");
  const subGroupId = searchParams.get("subGroupId");
  const q = searchParams.get("q")?.trim().toLowerCase();

  const services = await prisma.service.findMany({
    where: {
      ...(status ? { status } : {}),
      ...(systemId && systemId !== "ALL" ? { systemId } : {}),
      ...(subGroupId && subGroupId !== "ALL" ? { subGroupId } : {}),
    },
    include: {
      _count: { select: { requests: true } },
      system: { select: { id: true, code: true, nameAr: true } },
      subGroup: { select: { id: true, code: true, nameAr: true } },
      workflow: { select: { id: true, code: true, nameAr: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  let parsed = services.map(serializeService);

  if (beneficiary && beneficiary !== "ALL") {
    parsed = parsed.filter((s) =>
      s.beneficiaryTypes.includes(beneficiary as BeneficiaryType)
    );
  }

  if (q) {
    parsed = parsed.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.code.toLowerCase().includes(q) ||
        s.tags.some((t) => t.toLowerCase().includes(q))
    );
  }

  return NextResponse.json(parsed);
}

export async function POST(request: NextRequest) {
  try {
    await ensureEnterpriseSeeded();
    const body = await request.json();
    let code =
      body.code?.trim() ||
      `SRV-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;

    const existing = await prisma.service.findUnique({ where: { code } });
    if (existing) {
      code = `${code}-${Math.floor(100 + Math.random() * 899)}`;
    }

    const created = await prisma.service.create({
      data: {
        code,
        name: body.name || "خدمة إلكترونية جديدة",
        nameEn: body.nameEn || "",
        description: body.description || "",
        overview: body.overview || body.description || "",
        processingMechanism:
          body.processingMechanism ||
          "يتم مراجعة الطلب إلكترونياً عبر مسار العمل المعتمد وإشعار المستفيد بحالة الطلب.",
        beneficiaryTypes: JSON.stringify(body.beneficiaryTypes || ["INDIVIDUAL"]),
        tags: JSON.stringify(body.tags || ["خدمات إلكترونية"]),
        slaDuration: body.slaDuration || "3-5 أيام",
        responseTime: body.responseTime || "فوري",
        fees: body.fees || "مجاناً",
        launchDate: body.launchDate || "1448/06/01",
        requiredDocs: JSON.stringify(body.requiredDocs || []),
        terms: JSON.stringify(
          body.terms && body.terms.length > 0
            ? body.terms
            : ["أتعهد بصحة جميع البيانات والمستندات المدخلة في هذا الطلب."]
        ),
        formSchema: packFormSchema(body.formSchema || [], body.businessRules || []),
        workflowSteps: JSON.stringify(body.workflowSteps || []),
        systemId: body.systemId || null,
        subGroupId: body.subGroupId || null,
        workflowId: body.workflowId || null,
        issueCertificate: body.issueCertificate !== undefined ? Boolean(body.issueCertificate) : true,
        eligibilityRules: JSON.stringify(body.eligibilityRules || { generalRules: [] }),
        status: body.status || "PUBLISHED",
        version: 1,
      },
      include: {
        _count: { select: { requests: true } },
        system: { select: { id: true, code: true, nameAr: true } },
        subGroup: { select: { id: true, code: true, nameAr: true } },
        workflow: { select: { id: true, code: true, nameAr: true } },
      },
    });

    const stepCount = Array.isArray(body.formSchema) ? body.formSchema.length : 0;
    const ruleCount = Array.isArray(body.businessRules) ? body.businessRules.length : 0;
    await recordAuditLog({
      entityType: "SERVICE",
      entityId: created.id,
      entityName: created.name,
      action: "CREATE",
      actorName: body.actorName,
      actorEmail: body.actorEmail,
      summary: `إنشاء خدمة ونموذج جديد «${created.name}» (${created.code})`,
      details: [
        `رمز الخدمة: ${created.code}`,
        `حالة النشر: ${created.status === "PUBLISHED" ? "منشورة" : "مسودة"}`,
        `عدد خطوات النموذج: ${stepCount} • عدد قواعد الأعمال: ${ruleCount}`,
      ],
    });

    return NextResponse.json(serializeService(created), { status: 201 });
  } catch (error: unknown) {
    console.error("Create service error:", error);
    const prismaErr = error as { code?: string; message?: string };
    if (prismaErr?.code === "P2021") {
      return NextResponse.json(
        { error: "قاعدة البيانات غير مهيأة بعد. يرجى تنفيذ الأمر: npx prisma db push" },
        { status: 500 }
      );
    }
    return NextResponse.json(
      {
        error: `تعذر إنشاء الخدمة: ${prismaErr?.message?.split("\n").pop() || "خطأ غير متوقع في الخادم"}`,
      },
      { status: 500 }
    );
  }
}
