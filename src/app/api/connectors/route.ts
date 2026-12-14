import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const connectors = await prisma.wso2Connector.findMany({
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(
    connectors.map((c) => ({
      ...c,
      authConfig: JSON.parse(c.authConfig || "{}"),
      responseMapping: JSON.parse(c.responseMapping || "[]"),
    }))
  );
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const created = await prisma.wso2Connector.create({
      data: {
        name: body.name || "تكامل WSO2 جديد",
        description: body.description || "",
        baseUrl: body.baseUrl || "INTERNAL_MOCK",
        endpointPath: body.endpointPath || "/api/mock-wso2/custom",
        httpMethod: body.httpMethod || "POST",
        authType: body.authType || "OAUTH2",
        authConfig: JSON.stringify(body.authConfig || {}),
        requestTemplate:
          typeof body.requestTemplate === "string"
            ? body.requestTemplate
            : JSON.stringify(body.requestTemplate || {}, null, 2),
        responseMapping: JSON.stringify(body.responseMapping || []),
        isActive: body.isActive ?? true,
      },
    });
    return NextResponse.json(
      {
        ...created,
        authConfig: JSON.parse(created.authConfig || "{}"),
        responseMapping: JSON.parse(created.responseMapping || "[]"),
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create connector error:", error);
    return NextResponse.json({ error: "تعذر إنشاء موصل WSO2" }, { status: 400 });
  }
}
