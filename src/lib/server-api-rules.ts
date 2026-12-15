import { prisma } from "./prisma";
import { dispatchMockWso2 } from "./mock-wso2";
import { interpolateTemplate } from "./workflow-engine";
import { evaluateRuleConditions, getJsonByPath } from "./rules-engine";
import type { BeneficiaryType, BusinessRule, RuleTrigger } from "./types";

export interface ServerApiExecLog {
  ruleName: string;
  endpointPath: string;
  ok: boolean;
  message: string;
  requestPayload: Record<string, unknown>;
  responseBody: Record<string, unknown>;
  gateway: string;
}

export interface ServerApiRulesResult {
  blocked: boolean;
  errorMessage: string | null;
  integrationOutputsPatch: Record<string, { label: string; value: unknown; stepName: string }>;
  logs: ServerApiExecLog[];
}

/**
 * Server-side executor for BEFORE_SUBMIT and AFTER_SUBMIT CALL_API business rules.
 * Runs directly against Prisma Wso2Connector + Mock WSO2 / External HTTP endpoints.
 */
export async function executeServerApiRules(params: {
  rules: BusinessRule[];
  trigger: Extract<RuleTrigger, "BEFORE_SUBMIT" | "AFTER_SUBMIT">;
  formData: Record<string, unknown>;
  applicant: Record<string, unknown>;
  requestMeta?: Record<string, unknown>;
}): Promise<ServerApiRulesResult> {
  const { rules, trigger, formData, applicant, requestMeta } = params;
  const integrationOutputsPatch: Record<
    string,
    { label: string; value: unknown; stepName: string }
  > = {};
  const logs: ServerApiExecLog[] = [];

  const applicantType = applicant.accountType as BeneficiaryType | undefined;

  const matchingRules = (rules || []).filter(
    (r) =>
      r.enabled &&
      r.trigger === trigger &&
      r.actions.some((a) => a.type === "CALL_API" && a.apiConfig?.endpointPath)
  );

  for (const rule of matchingRules) {
    if (!evaluateRuleConditions(rule, formData, applicantType)) {
      continue;
    }

    for (const act of rule.actions) {
      if (act.type !== "CALL_API" || !act.apiConfig?.endpointPath) continue;
      const cfg = act.apiConfig;

      const connector = cfg.connectorId
        ? await prisma.wso2Connector.findUnique({ where: { id: cfg.connectorId } })
        : null;

      const baseUrl = connector?.baseUrl || "INTERNAL_MOCK";
      const endpointPath = cfg.endpointPath || connector?.endpointPath || "";
      const httpMethod = (cfg.httpMethod || connector?.httpMethod || "POST").toUpperCase();
      const templateStr =
        (cfg.requestBodyTemplate && cfg.requestBodyTemplate.trim()) ||
        connector?.requestTemplate ||
        JSON.stringify({
          nationalId: "{{applicant.nationalId}}",
          requestNumber: "{{request.requestNumber}}",
        });

      const context = {
        applicant,
        form: formData,
        request: requestMeta || {},
      };

      const payload = interpolateTemplate(templateStr, context);
      let responseBody: Record<string, unknown> = {};
      let ok = false;
      let gateway = "WSO2 API Manager";

      try {
        if (baseUrl === "INTERNAL_MOCK" || !baseUrl.startsWith("http")) {
          const mockRes = await dispatchMockWso2(endpointPath, payload);
          ok = mockRes.ok;
          responseBody = mockRes.body;
          gateway = mockRes.gateway;
        } else {
          const targetUrl = `${baseUrl.replace(/\/$/, "")}/${endpointPath.replace(/^\//, "")}`;
          const res = await fetch(targetUrl, {
            method: httpMethod,
            headers: { "Content-Type": "application/json" },
            body: httpMethod === "GET" ? undefined : JSON.stringify(payload),
          });
          ok = res.ok;
          responseBody = (await res.json().catch(() => ({}))) as Record<string, unknown>;
          gateway = baseUrl;
        }
      } catch {
        ok = false;
        responseBody = { success: false, message: "فشل الاتصال بالخادم الخارجي" };
      }

      let isSuccess = ok;
      if (isSuccess && cfg.successPath) {
        const actual = getJsonByPath(responseBody, cfg.successPath);
        const expected = (cfg.successValue ?? "true").trim().toLowerCase();
        isSuccess = String(actual ?? "").trim().toLowerCase() === expected;
      }

      if (!isSuccess) {
        const extractedErr = cfg.errorMessagePath
          ? getJsonByPath(responseBody, cfg.errorMessagePath)
          : undefined;
        const errMessage =
          (extractedErr ? String(extractedErr) : null) ||
          (responseBody.message ? String(responseBody.message) : null) ||
          cfg.fallbackErrorMessage ||
          `فشل التحقق عبر API في قاعدة "${rule.name}".`;

        logs.push({
          ruleName: rule.name,
          endpointPath,
          ok: false,
          message: errMessage,
          requestPayload: payload,
          responseBody,
          gateway,
        });

        if (trigger === "BEFORE_SUBMIT" && cfg.onFailurePolicy !== "WARN_ONLY") {
          return {
            blocked: true,
            errorMessage: errMessage,
            integrationOutputsPatch,
            logs,
          };
        }
        continue;
      }

      for (const mapping of cfg.responseMappings || []) {
        if (!mapping.sourcePath || !mapping.targetKey) continue;
        const val = getJsonByPath(responseBody, mapping.sourcePath);
        if (val === undefined) continue;
        integrationOutputsPatch[mapping.targetKey] = {
          label: mapping.label || mapping.targetKey,
          value: val,
          stepName: rule.name,
        };
      }

      logs.push({
        ruleName: rule.name,
        endpointPath,
        ok: true,
        message: `تم تنفيذ تكامل "${rule.name}" بنجاح عبر ${gateway}.`,
        requestPayload: payload,
        responseBody,
        gateway,
      });
    }
  }

  return {
    blocked: false,
    errorMessage: null,
    integrationOutputsPatch,
    logs,
  };
}
