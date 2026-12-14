import { prisma } from "./prisma";
import { dispatchMockWso2 } from "./mock-wso2";
import type { WorkflowStepDef } from "./types";

function getByPath(obj: unknown, path: string): unknown {
  if (!obj || typeof obj !== "object") return undefined;
  const cleanPath = path.replace(/^\$\./, "");
  return cleanPath.split(".").reduce<unknown>((acc, key) => {
    if (acc && typeof acc === "object" && key in (acc as Record<string, unknown>)) {
      return (acc as Record<string, unknown>)[key];
    }
    return undefined;
  }, obj);
}

export function interpolateTemplate(
  templateStr: string,
  context: Record<string, unknown>
): Record<string, unknown> {
  const replaced = templateStr.replace(/\{\{([^}]+)\}\}/g, (_, expr: string) => {
    const val = getByPath(context, expr.trim());
    if (val === undefined || val === null) return "";
    return String(val).replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  });

  try {
    return JSON.parse(replaced) as Record<string, unknown>;
  } catch {
    return { rawPayload: replaced };
  }
}

export async function runWso2Step(
  requestId: string,
  step: WorkflowStepDef,
  stepIndex: number
): Promise<{ success: boolean; errorMessage?: string }> {
  const reqRecord = await prisma.serviceRequest.findUnique({
    where: { id: requestId },
    include: { service: true },
  });
  if (!reqRecord) return { success: false, errorMessage: "الطلب غير موجود" };

  // Fetch latest connector config if connectorId is linked
  const connector = step.connectorId
    ? await prisma.wso2Connector.findUnique({ where: { id: step.connectorId } })
    : null;

  const baseUrl = connector?.baseUrl || "INTERNAL_MOCK";
  const endpointPath = step.endpointPath || connector?.endpointPath || "/api/mock-wso2/generic";
  const httpMethod = (step.httpMethod || connector?.httpMethod || "POST").toUpperCase();
  const requestTemplate = step.requestTemplate || connector?.requestTemplate || "{}";
  const responseMapping =
    step.responseMapping && step.responseMapping.length > 0
      ? step.responseMapping
      : connector
        ? (JSON.parse(connector.responseMapping || "[]") as NonNullable<
            WorkflowStepDef["responseMapping"]
          >)
        : [];

  const formData = JSON.parse(reqRecord.formData || "{}") as Record<string, unknown>;
  const context: Record<string, unknown> = {
    applicant: {
      fullName: reqRecord.applicantName,
      nationalId: reqRecord.applicantNationalId,
      accountType: reqRecord.applicantType,
      email: reqRecord.applicantEmail,
      phone: reqRecord.applicantPhone,
      orgName: reqRecord.applicantOrgName || "",
      crNumber: reqRecord.applicantCrNumber || "",
      address: reqRecord.applicantAddress || "",
    },
    service: {
      code: reqRecord.service.code,
      name: reqRecord.serviceName,
    },
    request: {
      requestNumber: reqRecord.requestNumber,
      id: reqRecord.id,
    },
    form: formData,
  };

  const payload = interpolateTemplate(requestTemplate, context);

  let ok = false;
  let statusCode = 500;
  let responseBody: Record<string, unknown> = {};
  let gatewayLabel = "WSO2 API Manager";

  try {
    if (baseUrl === "INTERNAL_MOCK" || !baseUrl.startsWith("http")) {
      const mockRes = await dispatchMockWso2(endpointPath, payload);
      ok = mockRes.ok;
      statusCode = mockRes.statusCode;
      responseBody = mockRes.body;
      gatewayLabel = mockRes.gateway;
    } else {
      const targetUrl = `${baseUrl.replace(/\/$/, "")}/${endpointPath.replace(/^\//, "")}`;
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        Accept: "application/json",
      };
      if (connector?.authType === "API_KEY") {
        const authCfg = JSON.parse(connector.authConfig || "{}") as Record<string, string>;
        if (authCfg.apiKeyHeader && authCfg.apiKeyValue) {
          headers[authCfg.apiKeyHeader] = authCfg.apiKeyValue;
        }
      }
      const res = await fetch(targetUrl, {
        method: httpMethod,
        headers,
        body: httpMethod === "GET" ? undefined : JSON.stringify(payload),
      });
      statusCode = res.status;
      ok = res.ok;
      responseBody = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      gatewayLabel = `WSO2 Live (${targetUrl})`;
    }
  } catch (err) {
    ok = false;
    statusCode = 502;
    responseBody = {
      error: err instanceof Error ? err.message : "Network error calling WSO2",
    };
  }

  const existingOutputs = JSON.parse(reqRecord.integrationOutputs || "{}") as Record<
    string,
    { label: string; value: unknown; stepName: string }
  >;

  if (ok) {
    if (responseMapping.length > 0) {
      for (const mapItem of responseMapping) {
        const extracted = getByPath(responseBody, mapItem.sourcePath);
        if (extracted !== undefined) {
          existingOutputs[mapItem.targetKey] = {
            label: mapItem.label || mapItem.targetKey,
            value: extracted,
            stepName: step.name,
          };
        }
      }
    } else if (responseBody.data && typeof responseBody.data === "object") {
      for (const [k, v] of Object.entries(responseBody.data as Record<string, unknown>)) {
        existingOutputs[k] = { label: k, value: v, stepName: step.name };
      }
    }

    await prisma.serviceRequest.update({
      where: { id: requestId },
      data: {
        integrationOutputs: JSON.stringify(existingOutputs),
      },
    });

    await prisma.requestLog.create({
      data: {
        requestId,
        stepIndex,
        stepName: step.name,
        stepType: "WSO2",
        actorName: "محرك تكامل WSO2",
        actorRole: gatewayLabel,
        action: "WSO2_SUCCESS",
        comment: `تم تنفيذ التكامل بنجاح (HTTP ${statusCode}) عبر ${endpointPath}`,
        payloadSnapshot: JSON.stringify({
          endpoint: endpointPath,
          method: httpMethod,
          request: payload,
          response: responseBody,
        }),
      },
    });

    return { success: true };
  }

  await prisma.requestLog.create({
    data: {
      requestId,
      stepIndex,
      stepName: step.name,
      stepType: "WSO2",
      actorName: "محرك تكامل WSO2",
      actorRole: gatewayLabel,
      action: "WSO2_FAILED",
      comment: `فشل استدعاء التكامل (HTTP ${statusCode}) عبر ${endpointPath}`,
      payloadSnapshot: JSON.stringify({
        endpoint: endpointPath,
        method: httpMethod,
        request: payload,
        response: responseBody,
      }),
    },
  });

  return {
    success: false,
    errorMessage: String(responseBody.message || "فشل التكامل مع WSO2"),
  };
}

/**
 * Advances a request sequentially starting from its currentStepIndex.
 * Automatically executes any consecutive WSO2 steps until it reaches
 * a HUMAN step, an INTEGRATION_FAILED state, or COMPLETED.
 */
export async function advanceWorkflow(requestId: string) {
  const reqRecord = await prisma.serviceRequest.findUnique({
    where: { id: requestId },
  });
  if (!reqRecord) return null;

  const steps = JSON.parse(reqRecord.workflowSnapshot || "[]") as WorkflowStepDef[];
  let idx = reqRecord.currentStepIndex;

  while (idx < steps.length) {
    const step = steps[idx];
    if (step.type === "HUMAN") {
      return prisma.serviceRequest.update({
        where: { id: requestId },
        data: {
          currentStepIndex: idx,
          status: "IN_PROGRESS",
        },
        include: { logs: { orderBy: { createdAt: "asc" } } },
      });
    }

    // WSO2 automatic integration step
    const result = await runWso2Step(requestId, step, idx);
    if (!result.success) {
      return prisma.serviceRequest.update({
        where: { id: requestId },
        data: {
          currentStepIndex: idx,
          status: "INTEGRATION_FAILED",
        },
        include: { logs: { orderBy: { createdAt: "asc" } } },
      });
    }

    idx += 1;
  }

  // All workflow steps completed!
  return prisma.serviceRequest.update({
    where: { id: requestId },
    data: {
      currentStepIndex: steps.length,
      status: "COMPLETED",
    },
    include: { logs: { orderBy: { createdAt: "asc" } } },
  });
}
