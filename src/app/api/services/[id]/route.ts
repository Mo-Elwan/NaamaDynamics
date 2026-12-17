import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { serializeService } from "@/lib/serializers";
import { packFormSchema, unpackFormSchema } from "@/lib/rules-engine";
import { buildServiceDiffDetails, recordAuditLog } from "@/lib/audit-logger";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const service = await prisma.service.findUnique({
    where: { id },
    include: {
      _count: { select: { requests: true } },
      system: { select: { id: true, code: true, nameAr: true } },
      subGroup: { select: { id: true, code: true, nameAr: true } },
      workflow: { select: { id: true, code: true, nameAr: true } },
    },
  });

  if (!service) {
    return NextResponse.json({ error: "الخدمة غير موجودة" }, { status: 404 });
  }

  return NextResponse.json(serializeService(service));
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();

    const existing = await prisma.service.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "الخدمة غير موجودة" }, { status: 404 });
    }

    const updated = await prisma.service.update({
      where: { id },
      data: {
        name: body.name ?? existing.name,
        nameEn: body.nameEn ?? existing.nameEn,
        code: body.code ?? existing.code,
        description: body.description ?? existing.description,
        overview: body.overview ?? existing.overview,
        processingMechanism: body.processingMechanism ?? existing.processingMechanism,
        beneficiaryTypes: body.beneficiaryTypes
          ? JSON.stringify(body.beneficiaryTypes)
          : existing.beneficiaryTypes,
        tags: body.tags ? JSON.stringify(body.tags) : existing.tags,
        slaDuration: body.slaDuration ?? existing.slaDuration,
        responseTime: body.responseTime ?? existing.responseTime,
        fees: body.fees ?? existing.fees,
        launchDate: body.launchDate ?? existing.launchDate,
        requiredDocs: body.requiredDocs
          ? JSON.stringify(body.requiredDocs)
          : existing.requiredDocs,
        terms: body.terms ? JSON.stringify(body.terms) : existing.terms,
        formSchema:
          body.formSchema || body.businessRules
            ? packFormSchema(
                body.formSchema ?? unpackFormSchema(existing.formSchema).steps,
                body.businessRules ?? unpackFormSchema(existing.formSchema).businessRules
              )
            : existing.formSchema,
        workflowSteps: body.workflowSteps
          ? JSON.stringify(body.workflowSteps)
          : existing.workflowSteps,
        systemId: body.systemId !== undefined ? body.systemId || null : existing.systemId,
        subGroupId: body.subGroupId !== undefined ? body.subGroupId || null : existing.subGroupId,
        workflowId: body.workflowId !== undefined ? body.workflowId || null : existing.workflowId,
        issueCertificate:
          body.issueCertificate !== undefined
            ? Boolean(body.issueCertificate)
            : existing.issueCertificate,
        eligibilityRules:
          body.eligibilityRules !== undefined
            ? JSON.stringify(body.eligibilityRules)
            : existing.eligibilityRules,
        status: body.status ?? existing.status,
        version: existing.version + 1,
      },
      include: {
        _count: { select: { requests: true } },
        system: { select: { id: true, code: true, nameAr: true } },
        subGroup: { select: { id: true, code: true, nameAr: true } },
        workflow: { select: { id: true, code: true, nameAr: true } },
      },
    });

    const details = buildServiceDiffDetails(existing, updated);
    await recordAuditLog({
      entityType: "SERVICE",
      entityId: updated.id,
      entityName: updated.name,
      action: "UPDATE",
      actorName: body.actorName,
      actorEmail: body.actorEmail,
      summary: `تعديل الخدمة والنموذج (الإصدار v${updated.version}) — ${details.length} تغيير`,
      details,
    });

    return NextResponse.json(serializeService(updated));
  } catch (error) {
    console.error("Update service error:", error);
    return NextResponse.json({ error: "تعذر تحديث الخدمة" }, { status: 400 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const existing = await prisma.service.findUnique({ where: { id } });
  await prisma.service.delete({ where: { id } });
  if (existing) {
    await recordAuditLog({
      entityType: "SERVICE",
      entityId: existing.id,
      entityName: existing.name,
      action: "DELETE",
      summary: `حذف الخدمة «${existing.name}» (${existing.code}) نهائياً`,
      details: [`رمز الخدمة المحذوفة: ${existing.code}`, `آخر إصدار: v${existing.version}`],
    });
  }
  return NextResponse.json({ deleted: true });
}
