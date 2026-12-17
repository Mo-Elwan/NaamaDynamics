import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

function isNonEmptyValue(val: unknown): boolean {
  if (val === undefined || val === null) return false;
  if (typeof val === "string") return val.trim().length > 0;
  if (Array.isArray(val)) return val.length > 0;
  if (typeof val === "object") return Object.keys(val as Record<string, unknown>).length > 0;
  return true;
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const requests = await prisma.serviceRequest.findMany({
      where: { serviceId: id },
      select: { formData: true },
    });

    const fieldCounts: Record<string, number> = {};
    const sectionCounts: Record<string, number> = {};

    for (const req of requests) {
      let data: Record<string, unknown> = {};
      try {
        data = JSON.parse(req.formData || "{}") as Record<string, unknown>;
      } catch {
        data = {};
      }

      const seenFields = new Set<string>();
      const seenSections = new Set<string>();

      for (const [key, val] of Object.entries(data)) {
        if (!isNonEmptyValue(val)) continue;

        // Repeatable sections are stored under section.id as an array of row objects
        if (
          Array.isArray(val) &&
          val.length > 0 &&
          typeof val[0] === "object" &&
          val[0] !== null &&
          !("lat" in (val[0] as Record<string, unknown>))
        ) {
          seenSections.add(key);
          for (const row of val as Array<Record<string, unknown>>) {
            if (!row || typeof row !== "object") continue;
            for (const [rk, rv] of Object.entries(row)) {
              if (isNonEmptyValue(rv)) {
                seenFields.add(rk);
              }
            }
          }
        } else {
          seenFields.add(key);
        }
      }

      for (const f of seenFields) {
        fieldCounts[f] = (fieldCounts[f] || 0) + 1;
      }
      for (const s of seenSections) {
        sectionCounts[s] = (sectionCounts[s] || 0) + 1;
      }
    }

    return NextResponse.json({
      totalRequests: requests.length,
      fieldCounts,
      sectionCounts,
    });
  } catch (err) {
    console.error("GET form-usage error:", err);
    return NextResponse.json(
      { error: "تعذر فحص بيانات الاستخدام للنموذج" },
      { status: 500 }
    );
  }
}
