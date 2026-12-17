import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureGeneralRulesSeeded } from "@/lib/general-rules-seed";
import { ALL_BENEFICIARY_TYPES, type BeneficiaryType, type GeneralRuleTypeConfig } from "@/lib/types";

function parseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function serializeRule(r: {
  id: string;
  code: string;
  nameAr: string;
  nameEn: string;
  description: string;
  category: string;
  beneficiaryScope: string;
  allowedBeneficiaries: string;
  typeConfigs: string;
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
  const defaultParams = parseJson<Record<string, unknown>>(r.defaultParams, {});
  let allowedBeneficiaries = parseJson<BeneficiaryType[]>(
    r.allowedBeneficiaries,
    []
  );
  if (!Array.isArray(allowedBeneficiaries) || allowedBeneficiaries.length === 0) {
    if (r.beneficiaryScope === "INDIVIDUAL") allowedBeneficiaries = ["INDIVIDUAL"];
    else if (r.beneficiaryScope === "BUSINESS") allowedBeneficiaries = ["BUSINESS"];
    else allowedBeneficiaries = [...ALL_BENEFICIARY_TYPES];
  }

  const typeConfigs = parseJson<Partial<Record<BeneficiaryType, GeneralRuleTypeConfig>>>(
    r.typeConfigs,
    {}
  );

  // Hydrate typeConfigs from legacy columns if missing
  if (
    allowedBeneficiaries.includes("INDIVIDUAL") &&
    !typeConfigs.INDIVIDUAL &&
    (r.individualConditionAr || r.individualWso2Endpoint)
  ) {
    typeConfigs.INDIVIDUAL = {
      conditionAr: r.individualConditionAr || "",
      wso2Endpoint: r.individualWso2Endpoint || null,
    };
  }
  if (
    allowedBeneficiaries.includes("BUSINESS") &&
    !typeConfigs.BUSINESS &&
    (r.businessConditionAr || r.businessWso2Endpoint)
  ) {
    typeConfigs.BUSINESS = {
      conditionAr: r.businessConditionAr || "",
      wso2Endpoint: r.businessWso2Endpoint || null,
    };
  }

  return {
    ...r,
    allowedBeneficiaries,
    typeConfigs,
    defaultParams,
  };
}

function summarizeScope(allowed: BeneficiaryType[]): string {
  if (allowed.length === ALL_BENEFICIARY_TYPES.length) return "ALL";
  if (allowed.length === 1) return allowed[0];
  return "CUSTOM";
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

    const allowedBeneficiaries: BeneficiaryType[] =
      Array.isArray(body.allowedBeneficiaries) && body.allowedBeneficiaries.length > 0
        ? body.allowedBeneficiaries
        : [...ALL_BENEFICIARY_TYPES];

    const typeConfigs =
      (body.typeConfigs as Partial<Record<BeneficiaryType, GeneralRuleTypeConfig>>) || {};

    const maxSort = await prisma.generalRule.aggregate({ _max: { sortOrder: true } });

    const created = await prisma.generalRule.create({
      data: {
        code,
        nameAr,
        nameEn: String(body.nameEn || code).trim(),
        description: String(body.description || "").trim(),
        category: String(body.category || "ELIGIBILITY"),
        beneficiaryScope: summarizeScope(allowedBeneficiaries),
        allowedBeneficiaries: JSON.stringify(allowedBeneficiaries),
        typeConfigs: JSON.stringify(typeConfigs),
        paramType: String(body.paramType || "NONE"),
        defaultParams: JSON.stringify(body.defaultParams || {}),
        individualConditionAr: typeConfigs.INDIVIDUAL?.conditionAr || "",
        businessConditionAr: typeConfigs.BUSINESS?.conditionAr || "",
        individualWso2Endpoint: typeConfigs.INDIVIDUAL?.wso2Endpoint || null,
        businessWso2Endpoint: typeConfigs.BUSINESS?.wso2Endpoint || null,
        isBuiltIn: false,
        isActive: body.isActive ?? true,
        sortOrder: (maxSort._max.sortOrder || 0) + 1,
      },
    });
    return NextResponse.json(serializeRule(created), { status: 201 });
  } catch (err) {
    console.error("POST /api/general-rules error:", err);
    return NextResponse.json(
      { error: "تعذر إنشاء القاعدة، تأكد من عدم تكرار الرمز" },
      { status: 400 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const id = String(body.id || "");
    if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

    const allowedBeneficiaries: BeneficiaryType[] | undefined = Array.isArray(
      body.allowedBeneficiaries
    )
      ? body.allowedBeneficiaries
      : undefined;

    const typeConfigs = body.typeConfigs as
      | Partial<Record<BeneficiaryType, GeneralRuleTypeConfig>>
      | undefined;

    const updated = await prisma.generalRule.update({
      where: { id },
      data: {
        nameAr: body.nameAr,
        nameEn: body.nameEn,
        description: body.description,
        category: body.category,
        ...(allowedBeneficiaries
          ? {
              beneficiaryScope: summarizeScope(allowedBeneficiaries),
              allowedBeneficiaries: JSON.stringify(allowedBeneficiaries),
            }
          : {}),
        ...(typeConfigs !== undefined
          ? {
              typeConfigs: JSON.stringify(typeConfigs),
              individualConditionAr: typeConfigs.INDIVIDUAL?.conditionAr ?? "",
              businessConditionAr: typeConfigs.BUSINESS?.conditionAr ?? "",
              individualWso2Endpoint: typeConfigs.INDIVIDUAL?.wso2Endpoint ?? null,
              businessWso2Endpoint: typeConfigs.BUSINESS?.wso2Endpoint ?? null,
            }
          : {}),
        paramType: body.paramType,
        defaultParams:
          body.defaultParams !== undefined
            ? typeof body.defaultParams === "string"
              ? body.defaultParams
              : JSON.stringify(body.defaultParams)
            : undefined,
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
