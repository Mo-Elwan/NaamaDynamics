import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const decoded = decodeURIComponent(code).trim();

  const reqRecord = await prisma.serviceRequest.findFirst({
    where: {
      OR: [{ certificateNumber: decoded }, { requestNumber: decoded }],
      status: "COMPLETED",
    },
    select: {
      id: true,
      requestNumber: true,
      serviceName: true,
      applicantName: true,
      applicantType: true,
      applicantOrgName: true,
      applicantCrNumber: true,
      certificateNumber: true,
      certificateIssuedAt: true,
      certificateExpiresAt: true,
      finalOutcomeLabel: true,
      updatedAt: true,
    },
  });

  if (!reqRecord || !reqRecord.certificateNumber) {
    return NextResponse.json(
      { valid: false, error: "الشهادة أو التصريح غير موجود أو غير ساري." },
      { status: 404 }
    );
  }

  const now = new Date();
  const isExpired =
    reqRecord.certificateExpiresAt && reqRecord.certificateExpiresAt < now;

  return NextResponse.json({
    valid: !isExpired && reqRecord.finalOutcomeLabel !== "مرفوض",
    expired: Boolean(isExpired),
    certificate: {
      requestId: reqRecord.id,
      certificateNumber: reqRecord.certificateNumber,
      requestNumber: reqRecord.requestNumber,
      serviceName: reqRecord.serviceName,
      applicantName: reqRecord.applicantName,
      applicantType: reqRecord.applicantType,
      applicantOrgName: reqRecord.applicantOrgName,
      applicantCrNumber: reqRecord.applicantCrNumber,
      issuedAt: (reqRecord.certificateIssuedAt || reqRecord.updatedAt).toISOString(),
      expiresAt: reqRecord.certificateExpiresAt
        ? reqRecord.certificateExpiresAt.toISOString()
        : null,
    },
  });
}
