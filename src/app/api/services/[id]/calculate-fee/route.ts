import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { calculateServiceFeeServer } from "@/lib/fee-calculator";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = (await request.json().catch(() => ({}))) as {
      formData?: Record<string, unknown>;
      applicant?: Record<string, unknown>;
    };

    const service = await prisma.service.findUnique({
      where: { id },
      select: {
        id: true,
        code: true,
        name: true,
        fees: true,
        eligibilityRules: true,
      },
    });

    if (!service) {
      return NextResponse.json({ error: "الخدمة غير موجودة" }, { status: 404 });
    }

    const result = await calculateServiceFeeServer({
      service,
      formData: body.formData || {},
      applicant: body.applicant || {},
    });

    return NextResponse.json(result);
  } catch (err) {
    console.error("Calculate fee error:", err);
    return NextResponse.json(
      { error: "تعذر احتساب رسوم الخدمة" },
      { status: 500 }
    );
  }
}
