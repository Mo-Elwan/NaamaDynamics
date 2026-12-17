import type {
  BeneficiaryType,
  GeneralRuleItem,
  ServiceEligibilityConfig,
  ServiceGeneralRuleBinding,
} from "./types";

export const NATIONALITY_OPTIONS: Array<{ code: string; label: string }> = [
  { code: "SA", label: "سعودي" },
  { code: "GCC", label: "مواطنو دول مجلس التعاون الخليجي" },
  { code: "RESIDENT", label: "مقيم (إقامة نظامية سارية)" },
];

export const COMMON_ISIC_PRESETS: Array<{ code: string; label: string }> = [
  { code: "0141", label: "0141 - تربية الأبقار والماشية" },
  { code: "0146", label: "0146 - تربية الدواجن وإنتاج البيض" },
  { code: "0161", label: "0161 - الأنشطة الداعمة للإنتاج الزراعي" },
  { code: "22003", label: "22003 - جمع وتقطيع المخلفات الشجرية" },
  { code: "712041", label: "712041 - اختبار وقياس المؤشرات البيئية" },
  { code: "7500", label: "7500 - الأنشطة البيطرية" },
];

export function nationalityCodesToLabel(codes?: string[]): string {
  if (!codes || codes.length === 0) return "جميع الجنسيات";
  return codes
    .map((c) => NATIONALITY_OPTIONS.find((n) => n.code === c)?.label || c)
    .join(" / ");
}

export function ruleAppliesToBeneficiary(
  rule: Pick<GeneralRuleItem, "beneficiaryScope" | "allowedBeneficiaries">,
  beneficiaryType: BeneficiaryType
): boolean {
  if (Array.isArray(rule.allowedBeneficiaries) && rule.allowedBeneficiaries.length > 0) {
    return rule.allowedBeneficiaries.includes(beneficiaryType);
  }
  if (rule.beneficiaryScope === "ALL") return true;
  if (rule.beneficiaryScope === "INDIVIDUAL") return beneficiaryType === "INDIVIDUAL";
  if (rule.beneficiaryScope === "BUSINESS") return beneficiaryType === "BUSINESS";
  return true;
}

export function formatRuleConditionText(
  rule: GeneralRuleItem,
  binding: ServiceGeneralRuleBinding | undefined,
  beneficiaryType: BeneficiaryType
): string {
  if (binding?.customConditionAr?.trim()) {
    return binding.customConditionAr.trim();
  }

  const perTypeTemplate = rule.typeConfigs?.[beneficiaryType]?.conditionAr;
  const legacyTemplate =
    beneficiaryType === "BUSINESS"
      ? rule.businessConditionAr || rule.individualConditionAr
      : rule.individualConditionAr || rule.businessConditionAr;
  const template = perTypeTemplate || legacyTemplate;

  if (!template) return rule.nameAr;

  const minAge =
    binding?.minAge ??
    (typeof rule.defaultParams?.minAge === "number"
      ? rule.defaultParams.minAge
      : 18);

  const natMode =
    binding?.nationalityMode ??
    (typeof rule.defaultParams?.nationalityMode === "string"
      ? rule.defaultParams.nationalityMode
      : "ALL");

  const allowedNats =
    natMode === "ALL"
      ? "جميع الجنسيات (لا يشترط جنسية محددة)"
      : nationalityCodesToLabel(binding?.allowedNationalities);

  const isicText =
    binding?.allowedIsicCodes && binding.allowedIsicCodes.length > 0
      ? binding.allowedIsicCodes.join("، ")
      : "النشاط المحدد للخدمة";

  const allowConcurrent = Boolean(binding?.allowConcurrentInProgress);
  const concurrentPolicyText = allowConcurrent
    ? "يُسمح بتسجيل طلب جديد حتى مع وجود طلب آخر قيد المعالجة على نفس الخدمة."
    : "عدم وجود طلب قائم قيد المعالجة على نفس الخدمة (لا يُسمح بتكرار الطلب قبل البت في الطلب الحالي).";

  const allowDrafts = Boolean(binding?.allowMultipleDrafts);
  const draftPolicyText = allowDrafts
    ? "يُسمح بتسجيل وحفظ أكثر من مسودة لنفس الخدمة."
    : "يُسمح بحفظ مسودة واحدة فقط لنفس الخدمة في الوقت نفسه.";

  return template
    .replace(/\{\{minAge\}\}/g, String(minAge))
    .replace(/\{\{nationalities\}\}/g, allowedNats)
    .replace(/\{\{isicCodes\}\}/g, isicText)
    .replace(/\{\{concurrentPolicyText\}\}/g, concurrentPolicyText)
    .replace(/\{\{draftPolicyText\}\}/g, draftPolicyText);
}

export function buildServiceConditionLines(
  config: ServiceEligibilityConfig | undefined,
  allRules: GeneralRuleItem[],
  beneficiaryType: BeneficiaryType,
  allServices: Array<{ id: string; name: string }> = []
): string[] {
  if (!config) return [];
  const lines: string[] = [];

  for (const binding of config.generalRules || []) {
    if (!binding.enabled) continue;
    const rule = allRules.find((r) => r.code === binding.ruleCode && r.isActive);
    if (!rule) continue;
    if (!ruleAppliesToBeneficiary(rule, beneficiaryType)) continue;
    if (
      rule.code === "CR_ACTIVITY" &&
      binding.requireCrActivity === false
    ) {
      continue;
    }
    if (
      rule.code === "NATIONALITY" &&
      binding.nationalityMode === "ALL"
    ) {
      lines.push("التقديم متاح لجميع الجنسيات (لا يشترط جنسية محددة).");
      continue;
    }
    lines.push(formatRuleConditionText(rule, binding, beneficiaryType));
  }

  if (
    config.prerequisiteService?.enabled &&
    config.prerequisiteService.requiredServiceIds.length > 0
  ) {
    if (config.prerequisiteService.customConditionAr?.trim()) {
      lines.push(config.prerequisiteService.customConditionAr.trim());
    } else {
      const names = config.prerequisiteService.requiredServiceIds
        .map((id) => allServices.find((s) => s.id === id)?.name || id)
        .join(config.prerequisiteService.matchMode === "ALL" ? " و " : " أو ");
      lines.push(`يشترط وجود ترخيص ساري مسبق لخدمة: ${names}.`);
    }
  }

  return lines;
}
