import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { serializeService } from "@/lib/serializers";
import { ensureGeneralRulesSeeded } from "@/lib/general-rules-seed";
import {
  formatRuleConditionText,
  nationalityCodesToLabel,
  ruleAppliesToBeneficiary,
} from "@/lib/general-rules-helper";
import { dispatchMockWso2 } from "@/lib/mock-wso2";
import type {
  BeneficiaryType,
  EligibilityCheckItemResult,
  GeneralRuleItem,
} from "@/lib/types";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureGeneralRulesSeeded();
    const { id } = await context.params;
    const body = (await request.json().catch(() => ({}))) as {
      applicantType?: BeneficiaryType;
      nationalId?: string;
      crNumber?: string;
    };

    const rawService = await prisma.service.findUnique({ where: { id } });
    if (!rawService) {
      return NextResponse.json({ error: "الخدمة غير موجودة" }, { status: 404 });
    }

    const service = serializeService(rawService);
    const applicantType: BeneficiaryType = body.applicantType || "INDIVIDUAL";
    const nationalId = String(body.nationalId || "").trim();
    const crNumber = String(body.crNumber || "").trim();

    const dbRules = await prisma.generalRule.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
    });

    const allRules: GeneralRuleItem[] = dbRules.map((r) => {
      const allowedBeneficiaries = (() => {
        try {
          const arr = JSON.parse(r.allowedBeneficiaries || "[]");
          return Array.isArray(arr) ? arr : [];
        } catch {
          return [];
        }
      })();
      const typeConfigs = (() => {
        try {
          return JSON.parse(r.typeConfigs || "{}");
        } catch {
          return {};
        }
      })();
      return {
        ...r,
        allowedBeneficiaries,
        typeConfigs,
        paramType: r.paramType as GeneralRuleItem["paramType"],
        defaultParams: (() => {
          try {
            return JSON.parse(r.defaultParams || "{}");
          } catch {
            return {};
          }
        })(),
      };
    });

    const config = service.eligibilityRules || { generalRules: [] };
    const items: EligibilityCheckItemResult[] = [];

    // 1. Evaluate General Rules bound to this service
    for (const binding of config.generalRules || []) {
      if (!binding.enabled) continue;
      const rule = allRules.find((r) => r.code === binding.ruleCode);
      if (!rule) continue;
      if (!ruleAppliesToBeneficiary(rule, applicantType)) continue;

      if (rule.code === "CR_ACTIVITY" && binding.requireCrActivity === false) {
        continue;
      }

      const conditionText = formatRuleConditionText(rule, binding, applicantType);
      const endpoint =
        rule.typeConfigs?.[applicantType]?.wso2Endpoint ||
        (applicantType === "BUSINESS"
          ? rule.businessWso2Endpoint || rule.individualWso2Endpoint
          : rule.individualWso2Endpoint || rule.businessWso2Endpoint);

      if (rule.code === "CONCURRENT_IN_PROGRESS_POLICY") {
        if (binding.allowConcurrentInProgress) {
          items.push({
            key: rule.code,
            title: rule.nameAr,
            conditionText,
            passed: true,
            details: "يُسمح بتسجيل طلب جديد حتى مع وجود طلب قيد المعالجة.",
            source: "سجل الطلبات (NaamaDynamics)",
          });
        } else {
          const activeReq = await prisma.serviceRequest.findFirst({
            where: {
              serviceId: service.id,
              status: {
                in: ["IN_PROGRESS", "RETURNED_FOR_EDIT", "ON_HOLD", "INTEGRATION_FAILED"],
              },
              ...(applicantType === "BUSINESS" && crNumber
                ? {
                    OR: [
                      { applicantCrNumber: crNumber },
                      ...(nationalId ? [{ applicantNationalId: nationalId }] : []),
                    ],
                  }
                : nationalId
                  ? { applicantNationalId: nationalId }
                  : {}),
            },
            select: { requestNumber: true },
          });
          items.push({
            key: rule.code,
            title: rule.nameAr,
            conditionText,
            passed: !activeReq,
            details: activeReq
              ? `لديك طلب قائم برقم (${activeReq.requestNumber}) ما زال قيد المعالجة على هذه الخدمة.`
              : "لا يوجد طلب قائم قيد المعالجة على هذه الخدمة.",
            source: "سجل الطلبات (NaamaDynamics)",
          });
        }
        continue;
      }

      if (rule.code === "MULTIPLE_DRAFTS_POLICY") {
        if (binding.allowMultipleDrafts) {
          items.push({
            key: rule.code,
            title: rule.nameAr,
            conditionText,
            passed: true,
            details: "يُسمح بحفظ أكثر من مسودة لنفس الخدمة.",
            source: "سجل الطلبات (NaamaDynamics)",
          });
        } else {
          const existingDraft = await prisma.serviceRequest.findFirst({
            where: {
              serviceId: service.id,
              status: "DRAFT",
              ...(applicantType === "BUSINESS" && crNumber
                ? {
                    OR: [
                      { applicantCrNumber: crNumber },
                      ...(nationalId ? [{ applicantNationalId: nationalId }] : []),
                    ],
                  }
                : nationalId
                  ? { applicantNationalId: nationalId }
                  : {}),
            },
            select: { requestNumber: true },
          });
          items.push({
            key: rule.code,
            title: rule.nameAr,
            conditionText,
            passed: true,
            details: existingDraft
              ? `توجد مسودة محفوظة مسبقاً برقم (${existingDraft.requestNumber}) — لا يُسمح بإنشاء مسودة إضافية جديدة.`
              : "لا توجد مسودات محفوظة مسبقاً على هذه الخدمة.",
            source: "سجل الطلبات (NaamaDynamics)",
          });
        }
        continue;
      }

      if (!endpoint) {
        items.push({
          key: rule.code,
          title: rule.nameAr,
          conditionText,
          passed: true,
          details: "قاعدة معرفية مطبقة (لا تتطلب استدعاء تكامل آلي).",
          source: "نظام القواعد العامة",
        });
        continue;
      }

      const wso2Res = await dispatchMockWso2(endpoint, {
        nationalId,
        crNumber,
        applicantType,
      });
      const data = (wso2Res.body?.data || {}) as Record<string, unknown>;

      if (rule.code === "AGRICULTURAL_RECORD") {
        const passed = Boolean(data.isValid);
        items.push({
          key: rule.code,
          title: rule.nameAr,
          conditionText,
          passed,
          details: passed
            ? `سجل زراعي ساري رقم ${String(data.recordNumber || "")} (ينتهي ${String(data.expiryDate || "")})`
            : String(data.status || "لا يوجد سجل زراعي ساري"),
          source: wso2Res.gateway,
        });
      } else if (rule.code === "NO_VIOLATIONS") {
        const hasViolations = Boolean(data.hasViolations);
        items.push({
          key: rule.code,
          title: rule.nameAr,
          conditionText,
          passed: !hasViolations,
          details: String(
            data.status ||
              (hasViolations ? "توجد مخالفات قائمة" : "السجل خالٍ من المخالفات")
          ),
          source: wso2Res.gateway,
        });
      } else if (rule.code === "COMMERCIAL_REGISTER") {
        const passed = Boolean(data.isValid) && Boolean(crNumber);
        items.push({
          key: rule.code,
          title: rule.nameAr,
          conditionText,
          passed,
          details: !crNumber
            ? "لم يتم توفير رقم السجل التجاري للمنشأة"
            : passed
              ? `${String(data.crStatus || "سجل تجاري نشط")} - رقم ${crNumber}`
              : String(data.crStatus || "السجل التجاري منتهي أو غير نشط"),
          source: wso2Res.gateway,
        });
      } else if (rule.code === "CR_ACTIVITY") {
        const allowedIsics = (binding.allowedIsicCodes || []).map((c) => c.trim()).filter(Boolean);
        const companyIsics = Array.isArray(data.isicCodes)
          ? (data.isicCodes as string[])
          : [];
        const matched = allowedIsics.filter((code) => companyIsics.includes(code));
        const passed =
          Boolean(data.isValid) &&
          (allowedIsics.length === 0 || matched.length > 0);
        items.push({
          key: rule.code,
          title: rule.nameAr,
          conditionText,
          passed,
          details:
            allowedIsics.length === 0
              ? "لم يتم تحديد رموز أنشطة مقيّدة للخدمة."
              : passed
                ? `متطابق مع النشاط المعتمد (${matched.join("، ")})`
                : `نشاط الشركة (${companyIsics.join("، ") || "غير محدد"}) لا يطابق الأنشطة المطلوبة (${allowedIsics.join("، ")})`,
          source: wso2Res.gateway,
        });
      } else if (rule.code === "MIN_AGE") {
        const minAge = Number(binding.minAge ?? 18);
        const actualAge = Number(data.age ?? 25);
        const passed = actualAge >= minAge;
        items.push({
          key: rule.code,
          title: rule.nameAr,
          conditionText,
          passed,
          details: passed
            ? `العمر المسترجع من نفاذ (${actualAge} سنة) يستوفي الحد الأدنى (${minAge} سنة).`
            : `العمر المسترجع (${actualAge} سنة) أقل من الحد الأدنى المطلوب (${minAge} سنة).`,
          source: wso2Res.gateway,
        });
      } else if (rule.code === "NATIONALITY") {
        const mode = binding.nationalityMode || "ALL";
        const actualCode = String(data.nationalityCode || "SA");
        const actualAr = String(data.nationalityAr || "سعودي");
        const allowed = binding.allowedNationalities || [];
        const passed = mode === "ALL" || allowed.includes(actualCode);
        items.push({
          key: rule.code,
          title: rule.nameAr,
          conditionText,
          passed,
          details:
            mode === "ALL"
              ? `الجنسية (${actualAr}) مقبولة (الخدمة متاحة لجميع الجنسيات).`
              : passed
                ? `الجنسية (${actualAr}) مطابقة للجنسيات المسموحة.`
                : `الجنسية (${actualAr}) غير مشمولة ضمن (${nationalityCodesToLabel(allowed)}).`,
          source: wso2Res.gateway,
        });
      } else {
        items.push({
          key: rule.code,
          title: rule.nameAr,
          conditionText,
          passed: wso2Res.ok,
          details: wso2Res.ok ? "تم التحقق بنجاح عبر التكامل" : "تعذر التحقق",
          source: wso2Res.gateway,
        });
      }
    }

    // 2. Evaluate Prerequisite Service Licenses (Service-Specific)
    if (
      config.prerequisiteService?.enabled &&
      config.prerequisiteService.requiredServiceIds.length > 0
    ) {
      const reqIds = config.prerequisiteService.requiredServiceIds;
      const reqServices = await prisma.service.findMany({
        where: { id: { in: reqIds } },
        select: { id: true, name: true },
      });

      const matchingRequests = await prisma.serviceRequest.findMany({
        where: {
          serviceId: { in: reqIds },
          status: "COMPLETED",
          ...(applicantType === "BUSINESS" && crNumber
            ? {
                OR: [
                  { applicantCrNumber: crNumber },
                  ...(nationalId ? [{ applicantNationalId: nationalId }] : []),
                ],
              }
            : nationalId
              ? { applicantNationalId: nationalId }
              : {}),
        },
        select: {
          serviceId: true,
          certificateNumber: true,
          certificateExpiresAt: true,
          finalOutcomeLabel: true,
        },
      });

      const now = new Date();
      const validServiceIds = new Set(
        matchingRequests
          .filter(
            (r) =>
              r.finalOutcomeLabel !== "مرفوض" &&
              (!r.certificateExpiresAt || r.certificateExpiresAt > now)
          )
          .map((r) => r.serviceId)
      );

      const passed =
        config.prerequisiteService.matchMode === "ALL"
          ? reqIds.every((rid) => validServiceIds.has(rid))
          : reqIds.some((rid) => validServiceIds.has(rid));

      const reqNames = reqServices.map((s) => s.name).join("، ");
      const missingNames = reqServices
        .filter((s) => !validServiceIds.has(s.id))
        .map((s) => s.name)
        .join("، ");

      items.push({
        key: "PREREQUISITE_SERVICE",
        title: "التحقق من وجود ترخيص سابق ساري",
        conditionText:
          config.prerequisiteService.customConditionAr?.trim() ||
          `يشترط وجود ترخيص ساري مسبق لخدمة: ${reqNames}`,
        passed,
        details: passed
          ? "تم العثور على ترخيص ساري المفعول للخدمة المطلوبة في سجل المستفيد."
          : `لا يوجد ترخيص ساري المفعول للخدمة المطلوبة (${missingNames || reqNames}).`,
        source: "سجل التراخيص والشهادات (NaamaDynamics)",
      });
    }

    return NextResponse.json({
      eligible: items.every((it) => it.passed),
      applicantType,
      items,
    });
  } catch (err) {
    console.error("Eligibility check error:", err);
    return NextResponse.json(
      { error: "تعذر تنفيذ فحص الأهلية" },
      { status: 500 }
    );
  }
}
