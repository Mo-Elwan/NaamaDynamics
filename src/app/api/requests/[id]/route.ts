import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { serializeRequest } from "@/lib/serializers";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const reqRecord = await prisma.serviceRequest.findUnique({
    where: { id },
    include: { logs: { orderBy: { createdAt: "asc" } } },
  });

  if (!reqRecord) {
    return NextResponse.json({ error: "الطلب غير موجود" }, { status: 404 });
  }

  return NextResponse.json(serializeRequest(reqRecord));
}
