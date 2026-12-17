import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureGeneralRulesSeeded } from "@/lib/general-rules-seed";

function serializeRule(r: {
  id: string;
  code: string;
  nameAr: string;
  nameEn: string;
  description: string;
  category: string;
  beneficiaryScope: string;
  paramType: string;
  defaultParams: string;
  individualConditionAr: string;
  businessConditionAr: string;
  individualWso2Endpoint: string | null;
  businessWso2Endpoint: string | null;
  isBuiltIn: boolean;
  isActive: boolean;
  sortOrder: number;
}) {
  let parsedParams: Record<string, unknown> = {};
  try {
    parsedParams = JSON.parse(r.defaultParams || "{}") as Record<string, unknown>;
  } catch {
    parsedParams = {};
  }
  return {
    ...r,
    defaultParams: parsedParams,
  };
}

export async function GET() {
  try {
    await ensureGeneralRulesSeeded();
    const rules = await prisma.generalRule.findMany({
      orderBy: { sortOrder: "asc" },
    });
    return NextResponse.json(rules.map(serializeRule));
  } catch (err) {
    console.error("GET /api/general-rules error:", err);
    return NextResponse.json({ error: "تعذر جلب القواعد العامة" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await ensureGeneralRulesSeeded();
    const body = await request.json();
    const nameAr = String(body.nameAr || "").trim();
    if (!nameAr) {
      return NextResponse.json({ error: "اسم القاعدة مطلوب" }, { status: 400 });
    }
    const rawCode = String(body.code || "")
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_]/g, "");
    const code = rawCode || `RULE_${Math.floor(100 + Math.random() * 899)}`;

    const maxSort = await prisma.generalRule.aggregate({ _max: { sortOrder: true } });

    const created = await prisma.generalRule.create({
      data: {
        code,
        nameAr,
        nameEn: String(body.nameEn || code).trim(),
        description: String(body.description || "").trim(),
        category: String(body.category || "ELIGIBILITY"),
        beneficiaryScope: String(body.beneficiaryScope || "ALL"),
        paramType: String(body.paramType || "NONE"),
        defaultParams: JSON.stringify(body.defaultParams || {}),
        individualConditionAr: String(body.individualConditionAr || "").trim(),
        businessConditionAr: String(body.businessConditionAr || "").trim(),
        individualWso2Endpoint: body.individualWso2Endpoint || null,
        businessWso2Endpoint: body.businessWso2Endpoint || null,
        isBuiltIn: false,
        isActive: body.isActive ?? true,
        sortOrder: (maxSort._max.sortOrder || 0) + 1,
      },
    });
    return NextResponse.json(serializeRule(created), { status: 201 });
  } catch (err) {
    console.error("POST /api/general-rules error:", err);
    return NextResponse.json({ error: "تعذر إنشاء القاعدة، تأكد من عدم تكرار الرمز" }, { status: 400 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const id = String(body.id || "");
    if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

    const updated = await prisma.generalRule.update({
      where: { id },
      data: {
        nameAr: body.nameAr,
        nameEn: body.nameEn,
        description: body.description,
        category: body.category,
        beneficiaryScope: body.beneficiaryScope,
        paramType: body.paramType,
        defaultParams:
          body.defaultParams !== undefined
            ? typeof body.defaultParams === "string"
              ? body.defaultParams
              : JSON.stringify(body.defaultParams)
            : undefined,
        individualConditionAr: body.individualConditionAr,
        businessConditionAr: body.businessConditionAr,
        individualWso2Endpoint: body.individualWso2Endpoint ?? undefined,
        businessWso2Endpoint: body.businessWso2Endpoint ?? undefined,
        isActive: body.isActive,
      },
    });
    return NextResponse.json(serializeRule(updated));
  } catch (err) {
    console.error("PUT /api/general-rules error:", err);
    return NextResponse.json({ error: "تعذر تحديث القاعدة العامة" }, { status: 400 });
  }
}

export async function DELETE(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

  const existing = await prisma.generalRule.findUnique({ where: { id } });
  if (existing?.isBuiltIn) {
    return NextResponse.json(
      { error: "لا يمكن حذف قاعدة أساسية مدمجة، يمكنك تعطيلها بدلاً من ذلك." },
      { status: 400 }
    );
  }
  await prisma.generalRule.delete({ where: { id } });
  return NextResponse.json({ deleted: true });
}
