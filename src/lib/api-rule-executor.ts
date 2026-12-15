import type {
  BeneficiaryType,
  BusinessRule,
  NafathSession,
  RuleTrigger,
} from "./types";
import { evaluateRuleConditions, getJsonByPath } from "./rules-engine";

export interface ApiRuleExecutionLog {
  ruleId: string;
  ruleName: string;
  trigger: RuleTrigger;
  endpointPath: string;
  ok: boolean;
  blocked: boolean;
  message?: string;
  requestPayload?: Record<string, unknown>;
  responseBody?: Record<string, unknown>;
}

export interface ApiRuleExecutionResult {
  blocked: boolean;
  errorMessage: string | null;
  warnings: string[];
  formDataPatch: Record<string, unknown>;
  integrationOutputsPatch: Record<string, { label: string; value: unknown; stepName: string }>;
  logs: ApiRuleExecutionLog[];
}

/**
 * Client-side executor for lifecycle CALL_API rules:
 * - ON_LOAD
 * - ON_FIELD_CHANGE (when fieldKey matches triggerFieldKey)
 * - ON_STEP_NEXT (when stepId matches triggerStepId or rule applies to all steps)
 * - BEFORE_SUBMIT
 *
 * Executes matching rules sequentially (chained execution). If a rule with
 * onFailurePolicy === "BLOCK" fails, execution stops immediately and returns blocked: true.
 */
export async function executeClientApiRules(params: {
  rules: BusinessRule[] | undefined;
  trigger: RuleTrigger;
  formData: Record<string, unknown>;
  applicant?: Partial<NafathSession>;
  stepId?: string;
  fieldKey?: string;
  requestMeta?: Record<string, unknown>;
}): Promise<ApiRuleExecutionResult> {
  const { rules, trigger, formData, applicant, stepId, fieldKey, requestMeta } = params;
  const warnings: string[] = [];
  const formDataPatch: Record<string, unknown> = {};
  const integrationOutputsPatch: Record<
    string,
    { label: string; value: unknown; stepName: string }
  > = {};
  const logs: ApiRuleExecutionLog[] = [];

  if (!rules || rules.length === 0) {
    return {
      blocked: false,
      errorMessage: null,
      warnings,
      formDataPatch,
      integrationOutputsPatch,
      logs,
    };
  }

  const workingData: Record<string, unknown> = { ...formData };
  const applicantType = applicant?.accountType as BeneficiaryType | undefined;

  const matchingRules = rules.filter((r) => {
    if (!r.enabled) return false;
    const ruleTrigger: RuleTrigger = r.trigger || "ON_FIELD_CHANGE";
    if (ruleTrigger !== trigger) return false;
    if (trigger === "ON_STEP_NEXT" && r.triggerStepId && stepId && r.triggerStepId !== stepId) {
      return false;
    }
    if (trigger === "ON_FIELD_CHANGE" && fieldKey) {
      // Only run CALL_API rules explicitly bound to this fieldKey
      if (r.triggerFieldKey !== fieldKey) return false;
    }
    return r.actions.some((a) => a.type === "CALL_API" && a.apiConfig?.endpointPath);
  });

  for (const rule of matchingRules) {
    if (!evaluateRuleConditions(rule, workingData, applicantType)) {
      continue;
    }

    for (const act of rule.actions) {
      if (act.type !== "CALL_API" || !act.apiConfig?.endpointPath) continue;
      const cfg = act.apiConfig;

      try {
        const res = await fetch("/api/integrations/resolve", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            connectorId: cfg.connectorId || undefined,
            endpointPath: cfg.endpointPath,
            httpMethod: cfg.httpMethod || "POST",
            requestTemplate: cfg.requestBodyTemplate || undefined,
            applicant: applicant || {},
            formData: workingData,
            requestMeta: requestMeta || {},
          }),
        });

        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          raw?: Record<string, unknown>;
          payload?: Record<string, unknown>;
          error?: string;
        };

        const rawBody = data.raw || {};
        let isSuccess = Boolean(res.ok && data.ok);

        // Evaluate custom successPath if specified
        if (isSuccess && cfg.successPath) {
          const actual = getJsonByPath(rawBody, cfg.successPath);
          const expected = (cfg.successValue ?? "true").trim().toLowerCase();
          isSuccess = String(actual ?? "").trim().toLowerCase() === expected;
        }

        if (!isSuccess) {
          const extractedErr = cfg.errorMessagePath
            ? getJsonByPath(rawBody, cfg.errorMessagePath)
            : undefined;
          const errMessage =
            (extractedErr ? String(extractedErr) : null) ||
            (rawBody.message ? String(rawBody.message) : null) ||
            data.error ||
            cfg.fallbackErrorMessage ||
            `فشل التحقق عبر API في قاعدة "${rule.name}".`;

          const shouldBlock = cfg.onFailurePolicy !== "WARN_ONLY";
          logs.push({
            ruleId: rule.id,
            ruleName: rule.name,
            trigger,
            endpointPath: cfg.endpointPath,
            ok: false,
            blocked: shouldBlock,
            message: errMessage,
            requestPayload: data.payload,
            responseBody: rawBody,
          });

          if (shouldBlock) {
            return {
              blocked: true,
              errorMessage: errMessage,
              warnings,
              formDataPatch,
              integrationOutputsPatch,
              logs,
            };
          } else {
            warnings.push(errMessage);
            continue;
          }
        }

        // Apply Response Mappings (FIELD, REPEATABLE_SECTION array, or OUTPUT)
        for (const mapping of cfg.responseMappings || []) {
          if (!mapping.sourcePath || !mapping.targetKey) continue;
          const val = getJsonByPath(rawBody, mapping.sourcePath);
          if (val === undefined) continue;

          if (mapping.targetKind === "OUTPUT") {
            integrationOutputsPatch[mapping.targetKey] = {
              label: mapping.label || mapping.targetKey,
              value: val,
              stepName: rule.name,
            };
          } else if (mapping.targetKind === "REPEATABLE_SECTION") {
            if (Array.isArray(val)) {
              formDataPatch[mapping.targetKey] = val;
              workingData[mapping.targetKey] = val;
            }
          } else {
            formDataPatch[mapping.targetKey] = val;
            workingData[mapping.targetKey] = val;
          }
        }

        logs.push({
          ruleId: rule.id,
          ruleName: rule.name,
          trigger,
          endpointPath: cfg.endpointPath,
          ok: true,
          blocked: false,
          message: "تم تنفيذ التكامل بنجاح",
          requestPayload: data.payload,
          responseBody: rawBody,
        });
      } catch {
        const errMessage =
          cfg.fallbackErrorMessage ||
          `تعذر الاتصال بالخدمة الخارجية (${cfg.endpointPath}) في قاعدة "${rule.name}".`;
        const shouldBlock = cfg.onFailurePolicy !== "WARN_ONLY";
        logs.push({
          ruleId: rule.id,
          ruleName: rule.name,
          trigger,
          endpointPath: cfg.endpointPath,
          ok: false,
          blocked: shouldBlock,
          message: errMessage,
        });

        if (shouldBlock) {
          return {
            blocked: true,
            errorMessage: errMessage,
            warnings,
            formDataPatch,
            integrationOutputsPatch,
            logs,
          };
        } else {
          warnings.push(errMessage);
        }
      }
    }
  }

  return {
    blocked: false,
    errorMessage: null,
    warnings,
    formDataPatch,
    integrationOutputsPatch,
    logs,
  };
}
