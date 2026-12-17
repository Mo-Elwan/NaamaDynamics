import type { Service, ServiceRequest, RequestLog } from "@prisma/client";
import type { ParsedRequest, ParsedService } from "./types";
import { unpackFormSchema } from "./rules-engine";

function safeParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function serializeService(
  s: Service & {
    _count?: { requests: number };
    system?: { id: string; code: string; nameAr: string } | null;
    subGroup?: { id: string; code: string; nameAr: string } | null;
    workflow?: { id: string; code: string; nameAr: string } | null;
  }
): ParsedService {
  const unpackedForm = unpackFormSchema(s.formSchema);
  return {
    id: s.id,
    code: s.code,
    name: s.name,
    nameEn: s.nameEn,
    description: s.description,
    overview: s.overview,
    processingMechanism: s.processingMechanism,
    beneficiaryTypes: safeParse(s.beneficiaryTypes, ["INDIVIDUAL"]),
    tags: safeParse(s.tags, []),
    slaDuration: s.slaDuration,
    responseTime: s.responseTime,
    fees: s.fees,
    launchDate: s.launchDate,
    requiredDocs: safeParse(s.requiredDocs, []),
    terms: safeParse(s.terms, []),
    formSchema: unpackedForm.steps,
    businessRules: unpackedForm.businessRules,
    workflowSteps: safeParse(s.workflowSteps, []),
    systemId: s.systemId,
    subGroupId: s.subGroupId,
    workflowId: s.workflowId,
    system: s.system ?? null,
    subGroup: s.subGroup ?? null,
    workflow: s.workflow ?? null,
    issueCertificate: s.issueCertificate ?? true,
    eligibilityRules: safeParse(s.eligibilityRules, { generalRules: [] }),
    status: s.status === "DRAFT" ? "DRAFT" : "PUBLISHED",
    version: s.version,
    createdAt: s.createdAt.toISOString(),
    updatedAt: s.updatedAt.toISOString(),
    _count: s._count,
  };
}

export function serializeRequest(
  r: ServiceRequest & { logs?: RequestLog[] }
): ParsedRequest {
  const unpackedSnapshot = unpackFormSchema(r.formSchemaSnapshot);
  return {
    id: r.id,
    requestNumber: r.requestNumber,
    serviceId: r.serviceId,
    serviceName: r.serviceName,
    serviceVersion: r.serviceVersion,
    systemId: r.systemId,
    applicantName: r.applicantName,
    applicantNationalId: r.applicantNationalId,
    applicantType: r.applicantType as ParsedRequest["applicantType"],
    applicantEmail: r.applicantEmail,
    applicantPhone: r.applicantPhone,
    applicantOrgName: r.applicantOrgName,
    applicantCrNumber: r.applicantCrNumber,
    applicantAddress: r.applicantAddress,
    termsAcceptedAt: r.termsAcceptedAt.toISOString(),
    formData: safeParse(r.formData, {}),
    formSchemaSnapshot: unpackedSnapshot.steps,
    businessRulesSnapshot: unpackedSnapshot.businessRules,
    workflowSnapshot: safeParse(r.workflowSnapshot, []),
    integrationOutputs: safeParse(r.integrationOutputs, {}),
    stageFormData: safeParse(r.stageFormData, {}),
    assignedToUser: r.assignedToUser ?? null,
    currentStepIndex: r.currentStepIndex,
    currentStageCode: r.currentStageCode,
    currentStageName: r.currentStageName,
    status: r.status as ParsedRequest["status"],
    beneficiaryStatus: (r.beneficiaryStatus || "UNDER_REVIEW") as ParsedRequest["beneficiaryStatus"],
    returnReason: r.returnReason,
    finalOutcomeLabel: r.finalOutcomeLabel ?? null,
    finalDecisionMessage: r.finalDecisionMessage ?? null,
    paymentAmount: r.paymentAmount ?? null,
    paymentInvoiceNo: r.paymentInvoiceNo ?? null,
    paymentStatus: r.paymentStatus ?? null,
    paymentRef: r.paymentRef ?? null,
    paidAt: r.paidAt ? r.paidAt.toISOString() : null,
    certificateNumber: r.certificateNumber ?? null,
    certificateIssuedAt: r.certificateIssuedAt ? r.certificateIssuedAt.toISOString() : null,
    certificateExpiresAt: r.certificateExpiresAt ? r.certificateExpiresAt.toISOString() : null,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
    logs: r.logs?.map((l) => ({
      id: l.id,
      stepIndex: l.stepIndex,
      stepName: l.stepName,
      stepType: l.stepType,
      actorName: l.actorName,
      actorRole: l.actorRole,
      action: l.action,
      comment: l.comment,
      payloadSnapshot: l.payloadSnapshot,
      createdAt: l.createdAt.toISOString(),
    })),
  };
}
