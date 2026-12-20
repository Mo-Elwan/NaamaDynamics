import { prisma } from "./prisma";
import { ALL_BENEFICIARY_TYPES } from "./types";

export const BUILTIN_GENERAL_RULES = [
  {
    code: "AGRICULTURAL_RECORD",
    nameAr: "التحقق من السجل الزراعي الساري",
    nameEn: "Valid Agricultural Record",
    description:
      "التحقق من وجود سجل زراعي ساري المفعول للمستفيد عبر منظومة السجل الزراعي.",
    category: "ELIGIBILITY",
    beneficiaryScope: "ALL",
    allowedBeneficiaries: JSON.stringify(ALL_BENEFICIARY_TYPES),
    typeConfigs: JSON.stringify({
      INDIVIDUAL: {
        conditionAr: "وجود سجل زراعي ساري المفعول مسجل باسم المستفيد.",
        wso2Endpoint: "/api/mock-wso2/agri-record-verify",
      },
      BUSINESS: {
        conditionAr: "وجود سجل زراعي ساري المفعول مسجل باسم المنشأة.",
        wso2Endpoint: "/api/mock-wso2/agri-record-verify",
      },
      GOVERNMENT: {
        conditionAr: "توفر سجل زراعي أو تفويض قطاعي ساري للجهة الحكومية.",
        wso2Endpoint: "/api/mock-wso2/agri-record-verify",
      },
      VISITOR: {
        conditionAr: "وجود سجل زراعي ساري المفعول مرتبط برقم الزائر.",
        wso2Endpoint: "/api/mock-wso2/agri-record-verify",
      },
      VOLUNTARY: {
        conditionAr: "وجود سجل زراعي أو ترخيص نشاط زراعي ساري للجمعية التطوعية.",
        wso2Endpoint: "/api/mock-wso2/agri-record-verify",
      },
    }),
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
      "التأكد من خلو سجل المستفيد أو الجهة من أي مخالفات أو غرامات غير مسددة.",
    category: "COMPLIANCE",
    beneficiaryScope: "ALL",
    allowedBeneficiaries: JSON.stringify(ALL_BENEFICIARY_TYPES),
    typeConfigs: JSON.stringify({
      INDIVIDUAL: {
        conditionAr: "عدم وجود مخالفات أو غرامات قائمة بحق المستفيد.",
        wso2Endpoint: "/api/mock-wso2/violations-check",
      },
      BUSINESS: {
        conditionAr: "عدم وجود مخالفات قائمة بحق المنشأة أو المشروع.",
        wso2Endpoint: "/api/mock-wso2/violations-check",
      },
      GOVERNMENT: {
        conditionAr: "عدم وجود ملاحظات أو مخالفات قائمة على المشروع الحكومي.",
        wso2Endpoint: "/api/mock-wso2/violations-check",
      },
      VISITOR: {
        conditionAr: "عدم وجود مخالفات قائمة بحق الزائر.",
        wso2Endpoint: "/api/mock-wso2/violations-check",
      },
      VOLUNTARY: {
        conditionAr: "عدم وجود مخالفات قائمة بحق الجمعية التطوعية.",
        wso2Endpoint: "/api/mock-wso2/violations-check",
      },
    }),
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
      "التحقق من سريان السجل التجاري للمنشأة عبر تكامل وزارة التجارة (خاص بقطاع الأعمال).",
    category: "COMMERCIAL",
    beneficiaryScope: "BUSINESS",
    allowedBeneficiaries: JSON.stringify(["BUSINESS"]),
    typeConfigs: JSON.stringify({
      BUSINESS: {
        conditionAr: "وجود سجل تجاري ساري المفعول للمنشأة.",
        wso2Endpoint: "/api/mock-wso2/cr-verify",
      },
    }),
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
    allowedBeneficiaries: JSON.stringify(["BUSINESS"]),
    typeConfigs: JSON.stringify({
      BUSINESS: {
        conditionAr:
          "أن يتضمن السجل التجاري للشركة النشاط التجاري المعتمد للخدمة (ISIC: {{isicCodes}}).",
        wso2Endpoint: "/api/mock-wso2/cr-verify",
      },
    }),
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
      "التحقق من بلوغ المستفيد الحد الأدنى للعمر المحدد لكل خدمة عبر نفاذ/أبشر.",
    category: "IDENTITY",
    beneficiaryScope: "INDIVIDUAL",
    allowedBeneficiaries: JSON.stringify(["INDIVIDUAL", "VISITOR"]),
    typeConfigs: JSON.stringify({
      INDIVIDUAL: {
        conditionAr: "ألا يقل عمر المتقدم عن {{minAge}} سنة.",
        wso2Endpoint: "/api/mock-wso2/nafath-profile",
      },
      VISITOR: {
        conditionAr: "ألا يقل عمر الزائر عن {{minAge}} سنة.",
        wso2Endpoint: "/api/mock-wso2/nafath-profile",
      },
    }),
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
    allowedBeneficiaries: JSON.stringify(["INDIVIDUAL", "VISITOR"]),
    typeConfigs: JSON.stringify({
      INDIVIDUAL: {
        conditionAr: "متاح للتقديم للجنسية: {{nationalities}}.",
        wso2Endpoint: "/api/mock-wso2/nafath-profile",
      },
      VISITOR: {
        conditionAr: "متاح للزوار من الجنسية: {{nationalities}}.",
        wso2Endpoint: "/api/mock-wso2/nafath-profile",
      },
    }),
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
  {
    code: "CONCURRENT_IN_PROGRESS_POLICY",
    nameAr: "تنظيم تكرار الطلبات قيد المعالجة لنفس الخدمة",
    nameEn: "Concurrent In-Progress Requests Policy",
    description:
      "تحديد ما إذا كان يُسمح للمستفيد بتسجيل طلب جديد على نفس الخدمة أثناء وجود طلب آخر له قيد المعالجة.",
    category: "ELIGIBILITY",
    beneficiaryScope: "ALL",
    allowedBeneficiaries: JSON.stringify(ALL_BENEFICIARY_TYPES),
    typeConfigs: JSON.stringify({
      INDIVIDUAL: {
        conditionAr: "{{concurrentPolicyText}}",
        wso2Endpoint: null,
      },
      BUSINESS: {
        conditionAr: "{{concurrentPolicyText}}",
        wso2Endpoint: null,
      },
      GOVERNMENT: {
        conditionAr: "{{concurrentPolicyText}}",
        wso2Endpoint: null,
      },
      VISITOR: {
        conditionAr: "{{concurrentPolicyText}}",
        wso2Endpoint: null,
      },
      VOLUNTARY: {
        conditionAr: "{{concurrentPolicyText}}",
        wso2Endpoint: null,
      },
    }),
    paramType: "ALLOW_BOOLEAN",
    defaultParams: JSON.stringify({ allowConcurrentInProgress: false }),
    individualConditionAr: "{{concurrentPolicyText}}",
    businessConditionAr: "{{concurrentPolicyText}}",
    individualWso2Endpoint: null,
    businessWso2Endpoint: null,
    isBuiltIn: true,
    isActive: true,
    sortOrder: 7,
  },
  {
    code: "MULTIPLE_DRAFTS_POLICY",
    nameAr: "تنظيم تعدد المسودات لنفس الخدمة",
    nameEn: "Multiple Drafts Policy",
    description:
      "تحديد ما إذا كان يُسمح للمستفيد بحفظ أكثر من مسودة لنفس الخدمة في الوقت نفسه، أم الاكتفاء بمسودة واحدة.",
    category: "ELIGIBILITY",
    beneficiaryScope: "ALL",
    allowedBeneficiaries: JSON.stringify(ALL_BENEFICIARY_TYPES),
    typeConfigs: JSON.stringify({
      INDIVIDUAL: {
        conditionAr: "{{draftPolicyText}}",
        wso2Endpoint: null,
      },
      BUSINESS: {
        conditionAr: "{{draftPolicyText}}",
        wso2Endpoint: null,
      },
      GOVERNMENT: {
        conditionAr: "{{draftPolicyText}}",
        wso2Endpoint: null,
      },
      VISITOR: {
        conditionAr: "{{draftPolicyText}}",
        wso2Endpoint: null,
      },
      VOLUNTARY: {
        conditionAr: "{{draftPolicyText}}",
        wso2Endpoint: null,
      },
    }),
    paramType: "ALLOW_BOOLEAN",
    defaultParams: JSON.stringify({ allowMultipleDrafts: false }),
    individualConditionAr: "{{draftPolicyText}}",
    businessConditionAr: "{{draftPolicyText}}",
    individualWso2Endpoint: null,
    businessWso2Endpoint: null,
    isBuiltIn: true,
    isActive: true,
    sortOrder: 8,
  },
  {
    code: "DRAFT_EXPIRATION_POLICY",
    nameAr: "حذف الطلبات المسودة تلقائياً بعد مدة محددة",
    nameEn: "Auto-Delete Expired Draft Requests Policy",
    description:
      "حذف المسودات غير المرسلة تلقائياً في حال تجاوزت عدداً محدداً من الأيام، مع خيار إرسال تنبيه للمستفيد قبل الحذف بعدد أيام محدد.",
    category: "ELIGIBILITY",
    beneficiaryScope: "ALL",
    allowedBeneficiaries: JSON.stringify(ALL_BENEFICIARY_TYPES),
    typeConfigs: JSON.stringify({
      INDIVIDUAL: {
        conditionAr: "{{draftExpirationPolicyText}}",
        wso2Endpoint: null,
      },
      BUSINESS: {
        conditionAr: "{{draftExpirationPolicyText}}",
        wso2Endpoint: null,
      },
      GOVERNMENT: {
        conditionAr: "{{draftExpirationPolicyText}}",
        wso2Endpoint: null,
      },
      VISITOR: {
        conditionAr: "{{draftExpirationPolicyText}}",
        wso2Endpoint: null,
      },
      VOLUNTARY: {
        conditionAr: "{{draftExpirationPolicyText}}",
        wso2Endpoint: null,
      },
    }),
    paramType: "DRAFT_EXPIRATION",
    defaultParams: JSON.stringify({
      draftExpireDays: 30,
      notifyBeforeDraftDelete: true,
      notifyBeforeDraftDeleteDays: 3,
    }),
    individualConditionAr: "{{draftExpirationPolicyText}}",
    businessConditionAr: "{{draftExpirationPolicyText}}",
    individualWso2Endpoint: null,
    businessWso2Endpoint: null,
    isBuiltIn: true,
    isActive: true,
    sortOrder: 9,
  },
];

let rulesSeeded = false;

export async function ensureGeneralRulesSeeded() {
  if (rulesSeeded) return;
  const existing = await prisma.generalRule.findMany({
    select: { id: true, code: true, description: true },
  });

  for (const row of existing) {
    if (row.description && /ورد في\s+\d+\s+خدمة/.test(row.description)) {
      const cleaned = row.description
        .replace(/\s*\(ورد في\s+\d+\s+خدمة\)/g, "")
        .trim();
      await prisma.generalRule.update({
        where: { id: row.id },
        data: { description: cleaned },
      });
    }
  }

  if (existing.length >= BUILTIN_GENERAL_RULES.length) {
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
