import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { dispatchMockWso2 } from "@/lib/mock-wso2";
import { interpolateTemplate } from "@/lib/workflow-engine";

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

/**
 * Resolves a WSO2 integration call during Form runtime:
 * - Used by `dynamic_select` (WSO2-backed dropdowns)
 * - Used by `integration_display` (read-only integration display fields)
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      connectorId,
      endpointPath: rawEndpoint,
      httpMethod: rawMethod,
      requestTemplate: rawTemplate,
      responsePath,
      applicant,
      formData,
      requestMeta,
      parentValue,
    } = body;

    const connector = connectorId
      ? await prisma.wso2Connector.findUnique({ where: { id: connectorId } })
      : null;

    const baseUrl = connector?.baseUrl || "INTERNAL_MOCK";
    const endpointPath = rawEndpoint || connector?.endpointPath || "/api/mock-wso2/cr-verify";
    const httpMethod = (rawMethod || connector?.httpMethod || "POST").toUpperCase();
    const templateStr =
      (rawTemplate && String(rawTemplate).trim()) ||
      connector?.requestTemplate ||
      JSON.stringify({
        nationalId: "{{applicant.nationalId}}",
        crNumber: "{{applicant.crNumber}}",
        parentValue: "{{parentValue}}",
      });

    const context = {
      applicant: applicant || {},
      form: formData || {},
      request: requestMeta || {},
      parentValue: parentValue || "",
    };

    const payload = {
      ...interpolateTemplate(templateStr, context),
      ...(parentValue ? { parentValue } : {}),
    };

    let responseBody: Record<string, unknown> = {};
    let ok = false;
    let gateway = "WSO2 API Manager";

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

    const extracted = responsePath ? getByPath(responseBody, responsePath) : responseBody.data;

    return NextResponse.json({
      ok,
      value: extracted ?? null,
      raw: responseBody,
      payload,
      gateway,
    });
  } catch (err) {
    console.error("Integration resolve error:", err);
    return NextResponse.json(
      { ok: false, value: null, error: "تعذر جلب البيانات من التكامل" },
      { status: 500 }
    );
  }
}
