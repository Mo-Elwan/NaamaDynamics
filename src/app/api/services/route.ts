import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { serializeService } from "@/lib/serializers";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status");
  const beneficiary = searchParams.get("beneficiary");
  const q = searchParams.get("q")?.trim().toLowerCase();

  const services = await prisma.service.findMany({
    where: status ? { status } : undefined,
    include: { _count: { select: { requests: true } } },
    orderBy: { createdAt: "desc" },
  });

  let parsed = services.map(serializeService);

  if (beneficiary && beneficiary !== "ALL") {
    parsed = parsed.filter((s) =>
      s.beneficiaryTypes.includes(beneficiary as "INDIVIDUAL" | "BUSINESS" | "GOVERNMENT")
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
    const body = await request.json();
    let code =
      body.code?.trim() ||
      `SRV-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;

    // Automatically ensure code uniqueness so admins are never blocked by random code collisions
    const existing = await prisma.service.findUnique({ where: { code } });
    if (existing) {
      code = `${code}-${Math.floor(100 + Math.random() * 899)}`;
    }

    const created = await prisma.service.create({
      data: {
        code,
        name: body.name || "خدمة إلكترونية جديدة",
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
        formSchema: JSON.stringify(body.formSchema || []),
        workflowSteps: JSON.stringify(body.workflowSteps || []),
        status: body.status || "PUBLISHED",
        version: 1,
      },
      include: { _count: { select: { requests: true } } },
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
    if (prismaErr?.code === "P2002") {
      return NextResponse.json(
        { error: "رمز الخدمة مستخدم مسبقاً، يرجى تغييره برمز آخر." },
        { status: 400 }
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
