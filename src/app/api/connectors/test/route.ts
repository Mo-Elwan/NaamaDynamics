import { NextRequest, NextResponse } from "next/server";
import { dispatchMockWso2 } from "@/lib/mock-wso2";
import { interpolateTemplate } from "@/lib/workflow-engine";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { baseUrl, endpointPath, httpMethod, requestTemplate } = body;

    const sampleContext = {
      applicant: {
        fullName: "عبدالله عبدالرحمن الدخيل",
        nationalId: "1016391953",
        accountType: "BUSINESS",
        orgName: "شركة تحاي للزراعة",
        crNumber: "7001477913",
      },
      service: { code: "SRV-TEST", name: "خدمة تجريبية" },
      request: { requestNumber: "TEST-9901" },
      form: { region: "الرياض", facility_name: "منشأة تجريبية" },
    };

    const renderedPayload = interpolateTemplate(requestTemplate || "{}", sampleContext);

    if (!baseUrl || baseUrl === "INTERNAL_MOCK" || !String(baseUrl).startsWith("http")) {
      const mockRes = await dispatchMockWso2(endpointPath || "/api/mock-wso2/custom", renderedPayload);
      return NextResponse.json({
        ok: mockRes.ok,
        statusCode: mockRes.statusCode,
        gateway: mockRes.gateway,
        latencyMs: mockRes.latencyMs,
        sentPayload: renderedPayload,
        response: mockRes.body,
      });
    }

    const targetUrl = `${String(baseUrl).replace(/\/$/, "")}/${String(endpointPath || "").replace(/^\//, "")}`;
    const start = Date.now();
    const res = await fetch(targetUrl, {
      method: (httpMethod || "POST").toUpperCase(),
      headers: { "Content-Type": "application/json" },
      body: (httpMethod || "POST").toUpperCase() === "GET" ? undefined : JSON.stringify(renderedPayload),
    });
    const resJson = await res.json().catch(() => ({}));
    return NextResponse.json({
      ok: res.ok,
      statusCode: res.status,
      gateway: targetUrl,
      latencyMs: Date.now() - start,
      sentPayload: renderedPayload,
      response: resJson,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Test failed" },
      { status: 500 }
    );
  }
}
