import { prisma } from "./prisma";
import { dispatchMockWso2 } from "./mock-wso2";
import { interpolateTemplate } from "./workflow-engine";
import { getJsonByPath } from "./rules-engine";
import {
  computeServiceFeeLocally,
  SERVICE_FEE_MODE_LABELS,
  type ComputedFeeResult,
} from "./general-rules-helper";
import type { ServiceEligibilityConfig, ServiceFeeConfig } from "./types";

export interface CalculateServiceFeeResult extends ComputedFeeResult {
  apiGateway?: string;
  apiEndpoint?: string;
  apiError?: string;
}

export async function calculateServiceFeeServer(params: {
  service: {
    id: string;
    code: string;
    name: string;
    fees: string;
    eligibilityRules: string;
  };
  formData?: Record<string, unknown>;
  applicant?: Record<string, unknown>;
}): Promise<CalculateServiceFeeResult> {
  const { service, formData = {}, applicant = {} } = params;

  let eligibility: ServiceEligibilityConfig = { generalRules: [] };
  try {
    eligibility = JSON.parse(service.eligibilityRules || "{}") as ServiceEligibilityConfig;
  } catch {
    eligibility = { generalRules: [] };
  }

  const feeConfig: ServiceFeeConfig | undefined = eligibility.serviceFee;
  const local = computeServiceFeeLocally(feeConfig, formData, service.fees);

  if (!feeConfig || !feeConfig.enabled || !local.isPaid) {
    return local;
  }

  // Enrich LOOKUP_TABLE match by lookup item label as well as code
  if (feeConfig.mode === "LOOKUP_TABLE" && feeConfig.lookupTableCode) {
    const key = (feeConfig.lookupFieldKey || "").trim();
    const rawVal = key ? formData[key] : undefined;
    const strVal = rawVal === undefined || rawVal === null ? "" : String(rawVal).trim();
    if (strVal) {
      const item = await prisma.lookupItem.findFirst({
        where: {
          category: feeConfig.lookupTableCode,
          OR: [{ code: strVal }, { label: strVal }],
        },
      });
      if (item && feeConfig.lookupAmountMap) {
        const mapped =
          feeConfig.lookupAmountMap[item.code] ?? feeConfig.lookupAmountMap[item.label];
        if (mapped !== undefined && mapped !== null && Number.isFinite(Number(mapped))) {
          const amount = Math.max(0, Number(mapped));
          return {
            ...local,
            amount,
            breakdown: `حسب بند جدول الترميز (${item.label}) = ${amount} ر.س.`,
          };
        }
      }
    }
    return local;
  }

  // Resolve API-based fee calculation via Wso2Connector or endpoint path
  if (feeConfig.mode === "API") {
    const connector = feeConfig.apiConnectorId
      ? await prisma.wso2Connector.findUnique({
          where: { id: feeConfig.apiConnectorId },
        })
      : null;

    const endpointPath =
      feeConfig.apiEndpointPath?.trim() ||
      connector?.endpointPath ||
      "/api/mock-wso2/calculate-fee";
    const httpMethod = (
      feeConfig.apiHttpMethod ||
      connector?.httpMethod ||
      "POST"
    ).toUpperCase();
    const templateStr =
      feeConfig.apiRequestBodyTemplate?.trim() ||
      connector?.requestTemplate ||
      JSON.stringify({
        serviceCode: "{{request.serviceCode}}",
        nationalId: "{{applicant.nationalId}}",
        count: 1,
      });

    const context = {
      form: formData,
      applicant,
      request: {
        serviceCode: service.code,
        serviceName: service.name,
      },
    };
    const payload = interpolateTemplate(templateStr, context);
    const amountPath = feeConfig.apiResponseAmountPath?.trim() || "data.feeAmount";

    try {
      const isExternal =
        connector?.baseUrl &&
        connector.baseUrl !== "INTERNAL_MOCK" &&
        /^https?:\/\//i.test(connector.baseUrl);

      let responseBody: unknown;
      let gatewayLabel = "WSO2 API Manager 4.3 (INTERNAL_MOCK)";
      let ok = true;

      if (isExternal) {
        const targetUrl = `${connector!.baseUrl.replace(/\/$/, "")}/${endpointPath.replace(/^\//, "")}`;
        const res = await fetch(targetUrl, {
          method: httpMethod,
          headers: { "Content-Type": "application/json" },
          body: httpMethod === "GET" ? undefined : JSON.stringify(payload),
        });
        ok = res.ok;
        responseBody = await res.json().catch(() => ({}));
        gatewayLabel = connector!.baseUrl;
      } else {
        const mockRes = await dispatchMockWso2(endpointPath, payload);
        ok = mockRes.ok;
        responseBody = mockRes.body;
        gatewayLabel = mockRes.gateway;
      }

      if (!ok) {
        return {
          ...local,
          apiGateway: gatewayLabel,
          apiEndpoint: endpointPath,
          apiError: "تعذر احتساب الرسوم من خدمة API الخارجية.",
        };
      }

      const rawExtracted =
        getJsonByPath(responseBody, amountPath) ??
        getJsonByPath(responseBody, "data.amount") ??
        getJsonByPath(responseBody, "amount");
      const numeric =
        typeof rawExtracted === "string"
          ? Number(rawExtracted.replace(/[^\d.-]/g, ""))
          : Number(rawExtracted);
      const apiBreakdown = getJsonByPath(responseBody, "data.breakdown");

      if (Number.isFinite(numeric) && numeric >= 0) {
        return {
          isPaid: true,
          enabled: true,
          amount: numeric,
          currency: local.currency,
          mode: "API",
          paymentTiming: local.paymentTiming,
          breakdown:
            typeof apiBreakdown === "string" && apiBreakdown.trim()
              ? apiBreakdown
              : `تم احتساب المبلغ عبر API (${endpointPath}) = ${numeric} ر.س.`,
          sourceLabel: SERVICE_FEE_MODE_LABELS.API,
          apiGateway: gatewayLabel,
          apiEndpoint: endpointPath,
        };
      }

      return {
        ...local,
        apiGateway: gatewayLabel,
        apiEndpoint: endpointPath,
        apiError: `لم يتم العثور على مبلغ رقمي صالح في المسار (${amountPath}).`,
      };
    } catch {
      return {
        ...local,
        apiEndpoint: endpointPath,
        apiError: "حدث خطأ أثناء الاتصال بخدمة احتساب الرسوم (API).",
      };
    }
  }

  return local;
}
