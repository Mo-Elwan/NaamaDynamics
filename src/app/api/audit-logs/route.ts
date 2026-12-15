import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const entityType = searchParams.get("entityType") || "";
    const entityId = searchParams.get("entityId") || "";
    const action = searchParams.get("action") || "";
    const q = (searchParams.get("q") || "").trim().toLowerCase();
    const dateFrom = searchParams.get("dateFrom") || "";
    const dateTo = searchParams.get("dateTo") || "";

    const where: Record<string, unknown> = {};
    if (entityType) where.entityType = entityType;
    if (entityId) where.entityId = entityId;
    if (action) where.action = action;

    if (dateFrom || dateTo) {
      const createdAt: Record<string, Date> = {};
      if (dateFrom) createdAt.gte = new Date(dateFrom);
      if (dateTo) createdAt.lte = new Date(`${dateTo}T23:59:59.999Z`);
      where.createdAt = createdAt;
    }

    const rows = await prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 300,
    });

    const formatted = rows
      .map((r) => {
        let details: string[] = [];
        try {
          const parsed = JSON.parse(r.details);
          if (Array.isArray(parsed)) details = parsed.map(String);
        } catch {
          details = [];
        }
        return {
          id: r.id,
          entityType: r.entityType,
          entityId: r.entityId,
          entityName: r.entityName,
          action: r.action,
          actorName: r.actorName,
          actorEmail: r.actorEmail,
          summary: r.summary,
          details,
          createdAt: r.createdAt.toISOString(),
        };
      })
      .filter((item) => {
        if (!q) return true;
        return (
          item.entityName.toLowerCase().includes(q) ||
          item.actorName.toLowerCase().includes(q) ||
          item.actorEmail.toLowerCase().includes(q) ||
          item.summary.toLowerCase().includes(q) ||
          item.details.some((d) => d.toLowerCase().includes(q))
        );
      });

    return NextResponse.json(formatted);
  } catch (err) {
    console.error("Audit logs GET error:", err);
    return NextResponse.json([], { status: 200 });
  }
}
