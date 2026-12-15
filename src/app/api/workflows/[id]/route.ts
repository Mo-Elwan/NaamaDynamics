import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit-logger";

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = await request.json();
  const existing = await prisma.workflow.findUnique({ where: { id } });
  const updated = await prisma.workflow.update({
    where: { id },
    data: {
      nameAr: body.nameAr,
      nameEn: body.nameEn,
      description: body.description,
      isDefault: Boolean(body.isDefault),
      isActive: body.isActive ?? true,
    },
  });
  await recordAuditLog({
    entityType: "WORKFLOW",
    entityId: updated.id,
    entityName: updated.nameAr,
    action: "UPDATE",
    summary: `تعديل مسار العمل «${updated.nameAr}»`,
    details:
      existing && existing.nameAr !== updated.nameAr
        ? [`تغيير مسمى مسار العمل من «${existing.nameAr}» إلى «${updated.nameAr}»`]
        : ["تحديث بيانات مسار العمل"],
  });
  return NextResponse.json(updated);
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const existing = await prisma.workflow.findUnique({ where: { id } });
  await prisma.workflow.delete({ where: { id } });
  if (existing) {
    await recordAuditLog({
      entityType: "WORKFLOW",
      entityId: existing.id,
      entityName: existing.nameAr,
      action: "DELETE",
      summary: `حذف مسار العمل «${existing.nameAr}» نهائياً`,
      details: [`رمز المسار المحذوف: ${existing.code}`],
    });
  }
  return NextResponse.json({ deleted: true });
}
