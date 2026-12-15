import { prisma } from "./prisma";
import { unpackFormSchema } from "./rules-engine";
import type { BusinessRule, FormField, FormSection, FormStep } from "./types";

export interface AuditLogInput {
  entityType: "SERVICE" | "WORKFLOW";
  entityId: string;
  entityName: string;
  action: "CREATE" | "UPDATE" | "DELETE";
  actorName?: string;
  actorEmail?: string;
  summary: string;
  details?: string[];
}

export async function recordAuditLog(input: AuditLogInput): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        entityType: input.entityType,
        entityId: input.entityId,
        entityName: input.entityName,
        action: input.action,
        actorName: input.actorName?.trim() || "محمد عبدالرحيم علوان",
        actorEmail: input.actorEmail?.trim() || "melwan@mewa.gov.sa",
        summary: input.summary,
        details: JSON.stringify(input.details || []),
      },
    });
  } catch (err) {
    console.error("Failed to write audit log:", err);
  }
}

interface ServiceComparable {
  name: string;
  code: string;
  description: string;
  slaDuration: string;
  fees: string;
  status: string;
  beneficiaryTypes: string;
  terms: string;
  requiredDocs: string;
  formSchema: string;
  systemId: string | null;
  subGroupId: string | null;
  workflowId: string | null;
}

function flattenFields(steps: FormStep[]): Map<string, { field: FormField; sectionTitle: string }> {
  const map = new Map<string, { field: FormField; sectionTitle: string }>();
  for (const st of steps) {
    for (const sec of st.sections) {
      for (const fld of sec.fields) {
        map.set(fld.id || fld.key, { field: fld, sectionTitle: sec.title });
      }
    }
  }
  return map;
}

function flattenSections(steps: FormStep[]): Map<string, FormSection> {
  const map = new Map<string, FormSection>();
  for (const st of steps) {
    for (const sec of st.sections) {
      map.set(sec.id, sec);
    }
  }
  return map;
}

/**
 * Generates a detailed Arabic diff list comparing two versions of a Service,
 * including its card metadata, Wizard steps, sections, individual fields, and Business Rules.
 */
export function buildServiceDiffDetails(
  before: ServiceComparable,
  after: ServiceComparable
): string[] {
  const changes: string[] = [];

  if (before.name !== after.name) {
    changes.push(`تعديل اسم الخدمة من «${before.name}» إلى «${after.name}»`);
  }
  if (before.code !== after.code) {
    changes.push(`تعديل رمز الخدمة من «${before.code}» إلى «${after.code}»`);
  }
  if (before.status !== after.status) {
    const label = (s: string) => (s === "PUBLISHED" ? "منشورة" : "مسودة");
    changes.push(`تغيير حالة النشر من «${label(before.status)}» إلى «${label(after.status)}»`);
  }
  if (before.description !== after.description) {
    changes.push("تحديث وصف الخدمة");
  }
  if (before.slaDuration !== after.slaDuration) {
    changes.push(`تعديل مدة التنفيذ من «${before.slaDuration}» إلى «${after.slaDuration}»`);
  }
  if (before.fees !== after.fees) {
    changes.push(`تعديل الرسوم من «${before.fees}» إلى «${after.fees}»`);
  }
  if (before.beneficiaryTypes !== after.beneficiaryTypes) {
    changes.push("تعديل الفئات المستفيدة من الخدمة");
  }
  if (before.terms !== after.terms) {
    changes.push("تعديل الشروط والأحكام (اتفاقية الاستخدام)");
  }
  if (before.requiredDocs !== after.requiredDocs) {
    changes.push("تعديل قائمة المستندات المطلوبة");
  }
  if (before.systemId !== after.systemId || before.subGroupId !== after.subGroupId) {
    changes.push("تعديل ربط النظام أو المجموعة الفرعية للخدمة");
  }
  if (before.workflowId !== after.workflowId) {
    changes.push("تغيير مسار العمل (Workflow) المرتبط بالخدمة");
  }

  // Compare Form Steps, Sections, Fields, and Business Rules
  const prevForm = unpackFormSchema(before.formSchema);
  const nextForm = unpackFormSchema(after.formSchema);

  const prevStepMap = new Map(prevForm.steps.map((s) => [s.id, s]));
  const nextStepMap = new Map(nextForm.steps.map((s) => [s.id, s]));

  for (const [id, st] of nextStepMap) {
    if (!prevStepMap.has(id)) {
      changes.push(`إضافة خطوة Wizard جديدة: «${st.title}»`);
    } else if (prevStepMap.get(id)!.title !== st.title) {
      changes.push(`تعديل اسم الخطوة من «${prevStepMap.get(id)!.title}» إلى «${st.title}»`);
    }
  }
  for (const [id, st] of prevStepMap) {
    if (!nextStepMap.has(id)) {
      changes.push(`حذف خطوة Wizard: «${st.title}»`);
    }
  }

  const prevSecMap = flattenSections(prevForm.steps);
  const nextSecMap = flattenSections(nextForm.steps);
  for (const [id, sec] of nextSecMap) {
    const oldSec = prevSecMap.get(id);
    if (!oldSec) {
      changes.push(
        `إضافة قسم جديد: «${sec.title}»${sec.isRepeatable ? " (إدخال متعدد بجدول)" : ""}`
      );
    } else {
      if (oldSec.title !== sec.title) {
        changes.push(`تعديل عنوان القسم من «${oldSec.title}» إلى «${sec.title}»`);
      }
      if (Boolean(oldSec.isRepeatable) !== Boolean(sec.isRepeatable)) {
        changes.push(
          sec.isRepeatable
            ? `تفعيل خاصية الإدخال المتعدد (جدول) على قسم «${sec.title}»`
            : `إلغاء خاصية الإدخال المتعدد على قسم «${sec.title}»`
        );
      }
    }
  }
  for (const [id, sec] of prevSecMap) {
    if (!nextSecMap.has(id)) {
      changes.push(`حذف القسم: «${sec.title}»`);
    }
  }

  const prevFldMap = flattenFields(prevForm.steps);
  const nextFldMap = flattenFields(nextForm.steps);
  for (const [id, { field, sectionTitle }] of nextFldMap) {
    const oldEntry = prevFldMap.get(id);
    if (!oldEntry) {
      changes.push(`إضافة حقل جديد «${field.label}» (${field.type}) داخل قسم «${sectionTitle}»`);
    } else {
      const oldF = oldEntry.field;
      const fldDiffs: string[] = [];
      if (oldF.label !== field.label) fldDiffs.push(`تغيير الاسم من «${oldF.label}» إلى «${field.label}»`);
      if (oldF.type !== field.type) fldDiffs.push(`تغيير النوع من ${oldF.type} إلى ${field.type}`);
      if (oldF.required !== field.required) fldDiffs.push(field.required ? "جعله إلزامياً" : "جعله اختيارياً");
      if (Boolean(oldF.preventDuplicate) !== Boolean(field.preventDuplicate)) {
        fldDiffs.push(field.preventDuplicate ? "تفعيل منع التكرار" : "إلغاء منع التكرار");
      }
      if (oldF.validationPreset !== field.validationPreset || oldF.customRegex !== field.customRegex) {
        fldDiffs.push("تعديل قاعدة التحقق (Regex)");
      }
      if (oldF.maxLength !== field.maxLength) {
        fldDiffs.push(`تعديل الحد الأقصى للأحرف إلى ${field.maxLength || "افتراضي"}`);
      }
      if (Boolean(oldF.allowMultipleCoords) !== Boolean(field.allowMultipleCoords)) {
        fldDiffs.push(field.allowMultipleCoords ? "تفعيل الإحداثيات المتعددة للخريطة" : "تحديد إحداثية واحدة للخريطة");
      }
      if (JSON.stringify(oldF.options || []) !== JSON.stringify(field.options || [])) {
        fldDiffs.push("تعديل خيارات القائمة المنسدلة");
      }
      if (fldDiffs.length > 0) {
        changes.push(`تعديل الحقل «${field.label}»: ${fldDiffs.join("، ")}`);
      }
    }
  }
  for (const [id, { field, sectionTitle }] of prevFldMap) {
    if (!nextFldMap.has(id)) {
      changes.push(`حذف الحقل «${field.label}» من قسم «${sectionTitle}»`);
    }
  }

  // Compare Business Rules (Advanced Editor)
  const prevRuleMap = new Map<string, BusinessRule>(prevForm.businessRules.map((r) => [r.id, r]));
  const nextRuleMap = new Map<string, BusinessRule>(nextForm.businessRules.map((r) => [r.id, r]));

  for (const [id, r] of nextRuleMap) {
    const oldR = prevRuleMap.get(id);
    if (!oldR) {
      changes.push(`إضافة قاعدة عمل في المحرر المتقدم: «${r.name}»`);
    } else if (JSON.stringify(oldR) !== JSON.stringify(r)) {
      changes.push(`تعديل قاعدة عمل في المحرر المتقدم: «${r.name}»`);
    }
  }
  for (const [id, r] of prevRuleMap) {
    if (!nextRuleMap.has(id)) {
      changes.push(`حذف قاعدة عمل من المحرر المتقدم: «${r.name}»`);
    }
  }

  if (changes.length === 0) {
    changes.push("حفظ تحديث عام على إعدادات الخدمة والنموذج");
  }
  return changes;
}
