import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = await request.json();
  const updated = await prisma.wso2Connector.update({
    where: { id },
    data: {
      name: body.name,
      description: body.description,
      baseUrl: body.baseUrl,
      endpointPath: body.endpointPath,
      httpMethod: body.httpMethod,
      authType: body.authType,
      authConfig: JSON.stringify(body.authConfig || {}),
      requestTemplate:
        typeof body.requestTemplate === "string"
          ? body.requestTemplate
          : JSON.stringify(body.requestTemplate || {}, null, 2),
      responseMapping: JSON.stringify(body.responseMapping || []),
      isActive: body.isActive ?? true,
    },
  });
  return NextResponse.json({
    ...updated,
    authConfig: JSON.parse(updated.authConfig || "{}"),
    responseMapping: JSON.parse(updated.responseMapping || "[]"),
  });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  await prisma.wso2Connector.delete({ where: { id } });
  return NextResponse.json({ deleted: true });
}
