import type {
  BeneficiaryType,
  BusinessRule,
  BusinessRuleCondition,
  FormStep,
  RuleActionType,
  RuleOperator,
  RuleTargetType,
  RuleTrigger,
} from "./types";

export const RULE_TRIGGER_LABELS: Record<RuleTrigger, string> = {
  ON_LOAD: "عند فتح الشاشة (On Load)",
  ON_FIELD_CHANGE: "أثناء التعبئة / تغيير الحقول (On Change)",
  ON_STEP_NEXT: "عند الضغط على التالي (On Step Next)",
  BEFORE_SUBMIT: "قبل الحفظ والإرسال (Before Submit)",
  AFTER_SUBMIT: "بعد الحفظ والإرسال (After Submit)",
};

export const RULE_OPERATOR_LABELS: Record<RuleOperator, string> = {
  equals: "يساوي (=)",
  not_equals: "لا يساوي (≠)",
  contains: "يحتوي على",
  not_contains: "لا يحتوي على",
  in: "أحد القيم (بفاصلة)",
  gt: "أكبر من (>)",
  gte: "أكبر من أو يساوي (≥)",
  lt: "أصغر من (<)",
  lte: "أصغر من أو يساوي (≤)",
  is_empty: "فارغ",
  is_not_empty: "غير فارغ",
};

export const RULE_ACTION_LABELS: Record<RuleActionType, string> = {
  SHOW: "إظهار",
  HIDE: "إخفاء",
  SET_REQUIRED: "جعل الحقل إلزامياً",
  SET_OPTIONAL: "جعل الحقل اختيارياً",
  DISABLE: "تعطيل الحقل (للقراءة فقط)",
  ENABLE: "تفعيل الحقل",
  SET_VALUE: "تعيين قيمة ثابتة",
  CALCULATE: "حساب قيمة بمعادلة",
  CLEAR_VALUE: "مسح قيمة الحقل",
  SHOW_ERROR: "إظهار خطأ ومنع المتابعة",
  SHOW_WARNING: "إظهار تنبيه إرشادي",
  CALL_API: "استدعاء API خارجي (WSO2)",
};

export const RULE_TARGET_LABELS: Record<RuleTargetType, string> = {
  SECTION: "قسم كامل",
  FIELD: "حقل محدد",
  STEP: "خطوة Wizard كاملة",
};

export interface RulesEvaluationResult {
  hiddenSteps: Set<string>;
  hiddenSections: Set<string>;
  hiddenFields: Set<string>;
  requiredOverrides: Record<string, boolean>;
  disabledFields: Set<string>;
  computedValues: Record<string, string>;
  clearedFields: Set<string>;
  errors: Array<{
    ruleId: string;
    ruleName: string;
    targetType: RuleTargetType;
    targetId: string;
    message: string;
  }>;
  warnings: Array<{
    ruleId: string;
    ruleName: string;
    targetType: RuleTargetType;
    targetId: string;
    message: string;
  }>;
  matchedRuleIds: string[];
}

/**
 * Packs FormStep[] and BusinessRule[] into a backwards-compatible JSON string
 * stored in Service.formSchema and ServiceRequest.formSchemaSnapshot (zero DB migrations).
 */
export function packFormSchema(steps: FormStep[], businessRules?: BusinessRule[]): string {
  const cleanRules = Array.isArray(businessRules) ? businessRules : [];
  if (cleanRules.length === 0) {
    return JSON.stringify(steps || []);
  }
  return JSON.stringify({
    steps: steps || [],
    businessRules: cleanRules,
  });
}

/**
 * Unpacks Service.formSchema or ServiceRequest.formSchemaSnapshot supporting both
 * legacy FormStep[] arrays and the extended { steps, businessRules } format.
 */
export function unpackFormSchema(raw: string | null | undefined): {
  steps: FormStep[];
  businessRules: BusinessRule[];
} {
  if (!raw) return { steps: [], businessRules: [] };
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) {
      return { steps: parsed as FormStep[], businessRules: [] };
    }
    if (parsed && typeof parsed === "object") {
      const obj = parsed as { steps?: unknown; businessRules?: unknown };
      return {
        steps: Array.isArray(obj.steps) ? (obj.steps as FormStep[]) : [],
        businessRules: Array.isArray(obj.businessRules)
          ? (obj.businessRules as BusinessRule[])
          : [],
      };
    }
    return { steps: [], businessRules: [] };
  } catch {
    return { steps: [], businessRules: [] };
  }
}

function isEmptyValue(val: unknown): boolean {
  if (val === undefined || val === null) return true;
  if (typeof val === "string") return val.trim() === "";
  if (Array.isArray(val)) return val.length === 0;
  return false;
}

function evaluateCondition(
  cond: BusinessRuleCondition,
  formData: Record<string, unknown>,
  applicantType?: BeneficiaryType
): boolean {
  const rawVal =
    cond.source === "APPLICANT_TYPE" ? applicantType || "" : formData[cond.fieldKey];

  if (cond.operator === "is_empty") return isEmptyValue(rawVal);
  if (cond.operator === "is_not_empty") return !isEmptyValue(rawVal);

  const strVal = rawVal === undefined || rawVal === null ? "" : String(rawVal).trim();
  const targetVal = (cond.value ?? "").trim();

  switch (cond.operator) {
    case "equals":
      return strVal.toLowerCase() === targetVal.toLowerCase();
    case "not_equals":
      return strVal.toLowerCase() !== targetVal.toLowerCase();
    case "contains":
      return strVal.toLowerCase().includes(targetVal.toLowerCase());
    case "not_contains":
      return !strVal.toLowerCase().includes(targetVal.toLowerCase());
    case "in": {
      const allowed = targetVal
        .split(/[,،]/)
        .map((x) => x.trim().toLowerCase())
        .filter(Boolean);
      return allowed.includes(strVal.toLowerCase());
    }
    case "gt":
    case "gte":
    case "lt":
    case "lte": {
      if (strVal === "" || targetVal === "") return false;
      const numA = Number(strVal);
      const numB = Number(targetVal);
      if (Number.isNaN(numA) || Number.isNaN(numB)) {
        // Fallback for ISO date strings (YYYY-MM-DD)
        if (cond.operator === "gt") return strVal > targetVal;
        if (cond.operator === "gte") return strVal >= targetVal;
        if (cond.operator === "lt") return strVal < targetVal;
        return strVal <= targetVal;
      }
      if (cond.operator === "gt") return numA > numB;
      if (cond.operator === "gte") return numA >= numB;
      if (cond.operator === "lt") return numA < numB;
      return numA <= numB;
    }
    default:
      return false;
  }
}

/**
 * 100% safe arithmetic expression evaluator (NO eval / NO new Function).
 * Supports +, -, *, /, parentheses, decimal numbers, {{field_key}},
 * SUM(sectionId.fieldKey), and COUNT(sectionId).
 */
export function evaluateSafeFormula(
  formula: string,
  formData: Record<string, unknown>
): string | null {
  if (!formula || !formula.trim()) return null;

  let expr = formula.trim();

  // 1. Replace SUM(sectionId.fieldKey)
  expr = expr.replace(
    /SUM\(\s*([a-zA-Z0-9_-]+)\.([a-zA-Z0-9_-]+)\s*\)/gi,
    (_m, secId: string, fldKey: string) => {
      const rows = Array.isArray(formData[secId])
        ? (formData[secId] as Array<Record<string, unknown>>)
        : [];
      const total = rows.reduce((acc, row) => {
        const n = Number(row[fldKey]);
        return acc + (Number.isFinite(n) ? n : 0);
      }, 0);
      return String(total);
    }
  );

  // 2. Replace COUNT(sectionId)
  expr = expr.replace(/COUNT\(\s*([a-zA-Z0-9_-]+)\s*\)/gi, (_m, secId: string) => {
    const rows = Array.isArray(formData[secId]) ? formData[secId] : [];
    return String(rows.length);
  });

  // 3. Replace {{fieldKey}}
  expr = expr.replace(/\{\{\s*([a-zA-Z0-9_-]+)\s*\}\}/g, (_m, key: string) => {
    const n = Number(formData[key]);
    return Number.isFinite(n) ? String(n) : "0";
  });

  // 4. Tokenize safe math expression
  const tokens: string[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if ("+-*/()".includes(ch)) {
      tokens.push(ch);
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let numStr = "";
      while (i < expr.length && /[0-9.]/.test(expr[i])) {
        numStr += expr[i++];
      }
      tokens.push(numStr);
      continue;
    }
    // Unsupported character -> abort safely
    return null;
  }

  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const parseExpression = (): number => {
    let left = parseTerm();
    while (peek() === "+" || peek() === "-") {
      const op = consume();
      const right = parseTerm();
      left = op === "+" ? left + right : left - right;
    }
    return left;
  };

  const parseTerm = (): number => {
    let left = parseFactor();
    while (peek() === "*" || peek() === "/") {
      const op = consume();
      const right = parseFactor();
      if (op === "/") {
        left = right === 0 ? 0 : left / right;
      } else {
        left = left * right;
      }
    }
    return left;
  };

  const parseFactor = (): number => {
    if (peek() === "-") {
      consume();
      return -parseFactor();
    }
    if (peek() === "+") {
      consume();
      return parseFactor();
    }
    if (peek() === "(") {
      consume();
      const val = parseExpression();
      if (peek() === ")") consume();
      return val;
    }
    const tok = consume();
    const num = Number(tok);
    return Number.isFinite(num) ? num : 0;
  };

  try {
    if (tokens.length === 0) return null;
    const result = parseExpression();
    if (!Number.isFinite(result)) return null;
    const rounded = Math.round(result * 100) / 100;
    return String(rounded);
  } catch {
    return null;
  }
}

export function getJsonByPath(obj: unknown, path: string): unknown {
  if (!obj || typeof obj !== "object" || !path) return undefined;
  const clean = path.replace(/^\$\./, "").trim();
  return clean.split(".").reduce<unknown>((acc, key) => {
    if (acc && typeof acc === "object" && key in (acc as Record<string, unknown>)) {
      return (acc as Record<string, unknown>)[key];
    }
    return undefined;
  }, obj);
}

export function evaluateRuleConditions(
  rule: BusinessRule,
  formData: Record<string, unknown>,
  applicantType?: BeneficiaryType
): boolean {
  const conditions = rule.conditions || [];
  if (conditions.length === 0) return true;
  return rule.logic === "OR"
    ? conditions.some((c) => evaluateCondition(c, formData, applicantType))
    : conditions.every((c) => evaluateCondition(c, formData, applicantType));
}

/**
 * Pure central Business Rules Engine.
 * Evaluates all enabled ON_FIELD_CHANGE UI rules against current formData and applicantType.
 *
 * Visibility convention:
 * - Any target referenced by at least one enabled SHOW action starts HIDDEN by default,
 *   and becomes visible when a matching rule executes SHOW on it.
 * - Any target referenced by HIDE starts visible and becomes hidden when matched.
 */
export function evaluateBusinessRules(
  rules: BusinessRule[] | undefined,
  formData: Record<string, unknown>,
  applicantType?: BeneficiaryType
): RulesEvaluationResult {
  const hiddenSteps = new Set<string>();
  const hiddenSections = new Set<string>();
  const hiddenFields = new Set<string>();
  const requiredOverrides: Record<string, boolean> = {};
  const disabledFields = new Set<string>();
  const computedValues: Record<string, string> = {};
  const clearedFields = new Set<string>();
  const errors: RulesEvaluationResult["errors"] = [];
  const warnings: RulesEvaluationResult["warnings"] = [];
  const matchedRuleIds: string[] = [];

  if (!rules || rules.length === 0) {
    return {
      hiddenSteps,
      hiddenSections,
      hiddenFields,
      requiredOverrides,
      disabledFields,
      computedValues,
      clearedFields,
      errors,
      warnings,
      matchedRuleIds,
    };
  }

  const activeRules = rules.filter(
    (r) => r.enabled && (!r.trigger || r.trigger === "ON_FIELD_CHANGE")
  );

  // Pre-pass: targets controlled by SHOW rules default to hidden until a SHOW rule matches
  for (const rule of activeRules) {
    for (const act of rule.actions) {
      if (act.type === "SHOW" && act.targetId) {
        if (act.targetType === "STEP") hiddenSteps.add(act.targetId);
        else if (act.targetType === "SECTION") hiddenSections.add(act.targetId);
        else if (act.targetType === "FIELD") hiddenFields.add(act.targetId);
      }
    }
  }

  // Main pass: evaluate each rule in order
  for (const rule of activeRules) {
    const conditions = rule.conditions || [];
    const matched =
      conditions.length === 0
        ? true
        : rule.logic === "OR"
          ? conditions.some((c) => evaluateCondition(c, formData, applicantType))
          : conditions.every((c) => evaluateCondition(c, formData, applicantType));

    if (!matched) continue;
    matchedRuleIds.push(rule.id);

    for (const act of rule.actions) {
      if (!act.targetId && act.type !== "SHOW_ERROR" && act.type !== "SHOW_WARNING") continue;

      switch (act.type) {
        case "SHOW":
          if (act.targetType === "STEP") hiddenSteps.delete(act.targetId);
          else if (act.targetType === "SECTION") hiddenSections.delete(act.targetId);
          else if (act.targetType === "FIELD") hiddenFields.delete(act.targetId);
          break;
        case "HIDE":
          if (act.targetType === "STEP") hiddenSteps.add(act.targetId);
          else if (act.targetType === "SECTION") hiddenSections.add(act.targetId);
          else if (act.targetType === "FIELD") hiddenFields.add(act.targetId);
          break;
        case "SET_REQUIRED":
          if (act.targetType === "FIELD") requiredOverrides[act.targetId] = true;
          break;
        case "SET_OPTIONAL":
          if (act.targetType === "FIELD") requiredOverrides[act.targetId] = false;
          break;
        case "DISABLE":
          if (act.targetType === "FIELD") disabledFields.add(act.targetId);
          break;
        case "ENABLE":
          if (act.targetType === "FIELD") disabledFields.delete(act.targetId);
          break;
        case "SET_VALUE":
          if (act.targetType === "FIELD" && act.value !== undefined) {
            computedValues[act.targetId] = act.value;
          }
          break;
        case "CALCULATE":
          if (act.targetType === "FIELD" && act.value) {
            const calc = evaluateSafeFormula(act.value, formData);
            if (calc !== null) {
              computedValues[act.targetId] = calc;
            }
          }
          break;
        case "CLEAR_VALUE":
          if (act.targetType === "FIELD") {
            clearedFields.add(act.targetId);
            delete computedValues[act.targetId];
          }
          break;
        case "SHOW_ERROR":
          errors.push({
            ruleId: rule.id,
            ruleName: rule.name,
            targetType: act.targetType,
            targetId: act.targetId,
            message: act.value?.trim() || `تعذر استيفاء قاعدة العمل: ${rule.name}`,
          });
          break;
        case "SHOW_WARNING":
          warnings.push({
            ruleId: rule.id,
            ruleName: rule.name,
            targetType: act.targetType,
            targetId: act.targetId,
            message: act.value?.trim() || rule.name,
          });
          break;
      }
    }
  }

  return {
    hiddenSteps,
    hiddenSections,
    hiddenFields,
    requiredOverrides,
    disabledFields,
    computedValues,
    clearedFields,
    errors,
    warnings,
    matchedRuleIds,
  };
}
