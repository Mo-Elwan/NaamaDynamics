import { prisma } from "./prisma";

export const BUILTIN_GENERAL_RULES = [
  {
    code: "AGRICULTURAL_RECORD",
    nameAr: "التحقق من السجل الزراعي الساري",
    nameEn: "Valid Agricultural Record",
    description:
      "التحقق من وجود سجل زراعي ساري المفعول للمستفيد عبر منظومة السجل الزراعي (ورد في 528 خدمة).",
    category: "ELIGIBILITY",
    beneficiaryScope: "ALL",
    paramType: "NONE",
    defaultParams: "{}",
    individualConditionAr: "وجود سجل زراعي ساري المفعول مسجل باسم المستفيد.",
    businessConditionAr: "وجود سجل زراعي ساري المفعول مسجل باسم المنشأة.",
    individualWso2Endpoint: "/api/mock-wso2/agri-record-verify",
    businessWso2Endpoint: "/api/mock-wso2/agri-record-verify",
    isBuiltIn: true,
    isActive: true,
    sortOrder: 1,
  },
  {
    code: "NO_VIOLATIONS",
    nameAr: "التحقق من عدم وجود مخالفات قائمة",
    nameEn: "No Active Violations",
    description:
      "التأكد من خلو سجل المستفيد أو المنشأة من أي مخالفات أو غرامات غير مسددة (ورد في 439 خدمة).",
    category: "COMPLIANCE",
    beneficiaryScope: "ALL",
    paramType: "NONE",
    defaultParams: "{}",
    individualConditionAr: "عدم وجود مخالفات أو غرامات قائمة بحق المستفيد.",
    businessConditionAr: "عدم وجود مخالفات قائمة بحق المنشأة أو المشروع.",
    individualWso2Endpoint: "/api/mock-wso2/violations-check",
    businessWso2Endpoint: "/api/mock-wso2/violations-check",
    isBuiltIn: true,
    isActive: true,
    sortOrder: 2,
  },
  {
    code: "COMMERCIAL_REGISTER",
    nameAr: "التحقق من السجل التجاري الساري",
    nameEn: "Valid Commercial Registration",
    description:
      "التحقق من سريان السجل التجاري للمنشأة عبر تكامل وزارة التجارة (خاص بالشركات وقطاع الأعمال).",
    category: "COMMERCIAL",
    beneficiaryScope: "BUSINESS",
    paramType: "NONE",
    defaultParams: "{}",
    individualConditionAr: "",
    businessConditionAr: "وجود سجل تجاري ساري المفعول للمنشأة.",
    individualWso2Endpoint: null,
    businessWso2Endpoint: "/api/mock-wso2/cr-verify",
    isBuiltIn: true,
    isActive: true,
    sortOrder: 3,
  },
  {
    code: "CR_ACTIVITY",
    nameAr: "التحقق من نشاط السجل التجاري (ISIC)",
    nameEn: "Commercial Activity (ISIC) Match",
    description:
      "التحقق من أن أنشطة السجل التجاري للشركة تتضمن أحد رموز الأنشطة (ISIC Code) المحددة للخدمة.",
    category: "COMMERCIAL",
    beneficiaryScope: "BUSINESS",
    paramType: "ISIC_CODES",
    defaultParams: JSON.stringify({ requireCrActivity: false, allowedIsicCodes: [] }),
    individualConditionAr: "",
    businessConditionAr:
      "أن يتضمن السجل التجاري للشركة النشاط التجاري المعتمد للخدمة (ISIC: {{isicCodes}}).",
    individualWso2Endpoint: null,
    businessWso2Endpoint: "/api/mock-wso2/cr-verify",
    isBuiltIn: true,
    isActive: true,
    sortOrder: 4,
  },
  {
    code: "MIN_AGE",
    nameAr: "التحقق من عمر المستفيد",
    nameEn: "Minimum Applicant Age",
    description:
      "التحقق من بلوغ المستفيد الفرد الحد الأدنى للعمر المحدد لكل خدمة عبر نفاذ/أبشر.",
    category: "IDENTITY",
    beneficiaryScope: "INDIVIDUAL",
    paramType: "MIN_AGE",
    defaultParams: JSON.stringify({ minAge: 18 }),
    individualConditionAr: "ألا يقل عمر المتقدم عن {{minAge}} سنة.",
    businessConditionAr: "",
    individualWso2Endpoint: "/api/mock-wso2/nafath-profile",
    businessWso2Endpoint: null,
    isBuiltIn: true,
    isActive: true,
    sortOrder: 5,
  },
  {
    code: "NATIONALITY",
    nameAr: "التحقق من جنسية المستفيد",
    nameEn: "Applicant Nationality",
    description:
      "التحقق من توافق جنسية المستفيد مع الجنسيات المسموح لها بالتقديم على الخدمة (أو مفتوح للجميع).",
    category: "IDENTITY",
    beneficiaryScope: "INDIVIDUAL",
    paramType: "NATIONALITIES",
    defaultParams: JSON.stringify({
      nationalityMode: "ALL",
      allowedNationalities: ["SA"],
    }),
    individualConditionAr: "متاح للتقديم للجنسية: {{nationalities}}.",
    businessConditionAr: "",
    individualWso2Endpoint: "/api/mock-wso2/nafath-profile",
    businessWso2Endpoint: null,
    isBuiltIn: true,
    isActive: true,
    sortOrder: 6,
  },
];

let rulesSeeded = false;

export async function ensureGeneralRulesSeeded() {
  if (rulesSeeded) return;
  const count = await prisma.generalRule.count();
  if (count >= BUILTIN_GENERAL_RULES.length) {
    rulesSeeded = true;
    return;
  }

  for (const rule of BUILTIN_GENERAL_RULES) {
    await prisma.generalRule.upsert({
      where: { code: rule.code },
      update: {},
      create: rule,
    });
  }
  rulesSeeded = true;
}
