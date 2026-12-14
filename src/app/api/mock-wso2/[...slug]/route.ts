import { NextRequest, NextResponse } from "next/server";
import { dispatchMockWso2 } from "@/lib/mock-wso2";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ slug: string[] }> }
) {
  const { slug } = await context.params;
  const payload = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const result = await dispatchMockWso2(`/api/mock-wso2/${slug.join("/")}`, payload);
  return NextResponse.json(result.body, { status: result.statusCode });
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ slug: string[] }> }
) {
  const { slug } = await context.params;
  const result = await dispatchMockWso2(`/api/mock-wso2/${slug.join("/")}`, {});
  return NextResponse.json(result.body, { status: result.statusCode });
}
