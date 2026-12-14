import type { Service, ServiceRequest, RequestLog } from "@prisma/client";
import type { ParsedRequest, ParsedService } from "./types";

function safeParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function serializeService(
  s: Service & { _count?: { requests: number } }
): ParsedService {
  return {
    id: s.id,
    code: s.code,
    name: s.name,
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
    formSchema: safeParse(s.formSchema, []),
    workflowSteps: safeParse(s.workflowSteps, []),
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
  return {
    id: r.id,
    requestNumber: r.requestNumber,
    serviceId: r.serviceId,
    serviceName: r.serviceName,
    serviceVersion: r.serviceVersion,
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
    formSchemaSnapshot: safeParse(r.formSchemaSnapshot, []),
    workflowSnapshot: safeParse(r.workflowSnapshot, []),
    integrationOutputs: safeParse(r.integrationOutputs, {}),
    currentStepIndex: r.currentStepIndex,
    status: r.status as ParsedRequest["status"],
    returnReason: r.returnReason,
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
