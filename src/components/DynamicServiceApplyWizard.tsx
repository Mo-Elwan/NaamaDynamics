"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  CheckCircle2,
  Sprout,
  FileText,
  Upload,
  ArrowLeft,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
  Send,
  X,
  Eye,
  GitBranch,
  Cpu,
  UserCheck,
  RefreshCw,
  Loader2,
  Plus,
  Trash2,
  RotateCcw,
  Save,
  Banknote,
  CreditCard,
  Lock,
} from "lucide-react";
import type {
  EligibilityCheckResponse,
  FormField,
  FormSection,
  NafathSession,
  ParsedRequest,
  ParsedService,
} from "@/lib/types";
import { BENEFICIARY_LABELS } from "@/lib/types";
import { TEXT_VALIDATION_PRESETS, validateTextFieldValue } from "@/lib/validation-presets";
import { evaluateBusinessRules } from "@/lib/rules-engine";
import { executeClientApiRules } from "@/lib/api-rule-executor";
import {
  PAYMENT_METHODS,
  computeVatBreakdown,
  getPaymentMethodLabel,
  type PaymentMethodCode,
} from "@/lib/payment-methods";
import { useNafath } from "@/components/NafathContext";
import { MapValueDisplay } from "@/components/MapValueDisplay";
import dynamic from "next/dynamic";

const MapPickerField = dynamic(() => import("@/components/MapPickerField"), {
  ssr: false,
  loading: () => (
    <div className="h-72 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-xs text-slate-500 animate-pulse">
      جاري تحميل الخريطة التفاعلية...
    </div>
  ),
});

export function DynamicServiceApplyWizard({
  serviceId,
  resubmitRequest,
  draftRequest,
  onResubmitted,
}: {
  serviceId: string;
  resubmitRequest?: ParsedRequest;
  draftRequest?: ParsedRequest;
  onResubmitted?: () => Promise<void> | void;
}) {
  const router = useRouter();
  const isResubmitMode = Boolean(resubmitRequest);
  const seedRequest = resubmitRequest || draftRequest;
  const { session: nafathSession, openNafathModal } = useNafath();

  const session: NafathSession | null = useMemo(() => {
    if (nafathSession) return nafathSession;
    if (!seedRequest) return null;
    return {
      nationalId: seedRequest.applicantNationalId,
      fullName: seedRequest.applicantName,
      accountType: seedRequest.applicantType,
      email: seedRequest.applicantEmail,
      phone: seedRequest.applicantPhone,
      orgName: seedRequest.applicantOrgName || undefined,
      crNumber: seedRequest.applicantCrNumber || undefined,
      address: seedRequest.applicantAddress || "",
      authenticatedAt: seedRequest.termsAcceptedAt,
    };
  }, [nafathSession, seedRequest]);

  const [service, setService] = useState<ParsedService | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentStepIdx, setCurrentStepIdx] = useState(0);
  const [termsAccepted, setTermsAccepted] = useState(Boolean(seedRequest));
  const [formData, setFormData] = useState<Record<string, unknown>>(
    () => (seedRequest ? { ...(seedRequest.formData || {}) } : {})
  );
  const [activeDraftId, setActiveDraftId] = useState<string | null>(
    () => draftRequest?.id || null
  );
  const [draftSaving, setDraftSaving] = useState(false);
  const [draftSuccess, setDraftSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [apiBusy, setApiBusy] = useState(false);
  const [apiBlockingError, setApiBlockingError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [resubmitSuccess, setResubmitSuccess] = useState(false);
  const [submittedRequest, setSubmittedRequest] = useState<ParsedRequest | null>(null);
  const [eligibility, setEligibility] = useState<EligibilityCheckResponse | null>(null);
  const [eligibilityLoading, setEligibilityLoading] = useState(false);
  const [feeQuote, setFeeQuote] = useState<{
    isPaid: boolean;
    enabled: boolean;
    amount: number;
    currency: string;
    mode: string;
    paymentTiming: "PAY_AFTER_SUBMIT" | "PAY_BEFORE_SUBMIT";
    breakdown: string;
    sourceLabel: string;
    apiError?: string;
  } | null>(null);
  const [feeLoading, setFeeLoading] = useState(false);
  const [prePaymentConfirmed, setPrePaymentConfirmed] = useState(false);
  const [prePaymentRef, setPrePaymentRef] = useState<string | null>(null);
  const [prePaying, setPrePaying] = useState(false);
  const [selectedPaymentMethod, setSelectedPaymentMethod] =
    useState<PaymentMethodCode>("MADA");
  const onLoadRanRef = useRef(false);
  const fieldApiTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const runEligibilityCheck = async (
    srvId: string,
    sess: NafathSession
  ) => {
    setEligibilityLoading(true);
    try {
      const res = await fetch(`/api/services/${srvId}/eligibility`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          applicantType: sess.accountType,
          nationalId: sess.nationalId,
          crNumber: sess.crNumber || "",
        }),
      });
      if (res.ok) {
        setEligibility((await res.json()) as EligibilityCheckResponse);
      }
    } finally {
      setEligibilityLoading(false);
    }
  };

  useEffect(() => {
    if (!service || !session || isResubmitMode) return;
    const hasGeneral = (service.eligibilityRules?.generalRules || []).some((r) => r.enabled);
    const hasPrereq = Boolean(
      service.eligibilityRules?.prerequisiteService?.enabled &&
        service.eligibilityRules.prerequisiteService.requiredServiceIds.length > 0
    );
    if (!hasGeneral && !hasPrereq) {
      setEligibility({ eligible: true, applicantType: session.accountType, items: [] });
      return;
    }
    runEligibilityCheck(service.id, session);
  }, [service, session, isResubmitMode]);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch(`/api/services/${serviceId}`);
        if (res.ok) {
          const loaded = (await res.json()) as ParsedService;
          if (seedRequest) {
            setService({
              ...loaded,
              formSchema:
                seedRequest.formSchemaSnapshot?.length > 0
                  ? seedRequest.formSchemaSnapshot
                  : loaded.formSchema,
              businessRules:
                seedRequest.businessRulesSnapshot?.length > 0
                  ? seedRequest.businessRulesSnapshot
                  : loaded.businessRules,
            });
          } else {
            setService(loaded);
          }
        }
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [serviceId, seedRequest]);

  // Execute ON_LOAD CALL_API rules once service & Nafath session are ready (only on new submission)
  useEffect(() => {
    if (isResubmitMode || !service || !session || onLoadRanRef.current) return;
    const hasOnLoad = (service.businessRules || []).some(
      (r) => r.enabled && r.trigger === "ON_LOAD"
    );
    if (!hasOnLoad) return;
    onLoadRanRef.current = true;

    setApiBusy(true);
    executeClientApiRules({
      rules: service.businessRules,
      trigger: "ON_LOAD",
      formData: {},
      applicant: session,
    })
      .then((res) => {
        if (Object.keys(res.formDataPatch).length > 0) {
          setFormData((prev) => ({ ...prev, ...res.formDataPatch }));
        }
        if (res.blocked && res.errorMessage) {
          setApiBlockingError(res.errorMessage);
          setErrorMsg(res.errorMessage);
        }
      })
      .finally(() => setApiBusy(false));
  }, [isResubmitMode, service, session]);

  // Live Business Rules Evaluation (Advanced Editor)
  const rulesResult = useMemo(
    () => evaluateBusinessRules(service?.businessRules, formData, session?.accountType),
    [service?.businessRules, formData, session?.accountType]
  );

  // Sync computed values (SET_VALUE / CALCULATE) and CLEAR_VALUE actions into formData
  useEffect(() => {
    const computedEntries = Object.entries(rulesResult.computedValues);
    const clearedKeys = Array.from(rulesResult.clearedFields);
    if (computedEntries.length === 0 && clearedKeys.length === 0) return;

    setFormData((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const [k, v] of computedEntries) {
        if (String(prev[k] ?? "") !== String(v)) {
          next[k] = v;
          changed = true;
        }
      }
      for (const k of clearedKeys) {
        if (prev[k] !== undefined && prev[k] !== "") {
          next[k] = "";
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [rulesResult.computedValues, rulesResult.clearedFields]);

  const requiresPreSubmitPaymentStep = useMemo(() => {
    if (isResubmitMode || !service?.eligibilityRules?.serviceFee?.enabled) return false;
    if (service.eligibilityRules.serviceFee.paymentTiming !== "PAY_BEFORE_SUBMIT") return false;
    if (feeQuote && feeQuote.enabled && feeQuote.amount <= 0) return false;
    return true;
  }, [isResubmitMode, service?.eligibilityRules?.serviceFee, feeQuote]);

  // Build full Naama Wizard Steps (excluding steps hidden by Business Rules):
  // On Resubmit mode: go directly to Dynamic Form Steps + Review (terms already accepted)
  const wizardSteps = useMemo(() => {
    if (!service) return [];
    const dynamicFormSteps = service.formSchema
      .filter((fs) => fs.isActive !== false && !rulesResult.hiddenSteps.has(fs.id))
      .map((fs, i) => ({
        id: fs.id || `form-${i}`,
        title: fs.title,
        kind: "FORM" as const,
        formStep: fs,
      }));

    if (isResubmitMode) {
      return [
        ...dynamicFormSteps,
        { id: "review", title: "مراجعة وإعادة الإرسال", kind: "REVIEW" as const },
      ];
    }

    const baseSteps = [
      { id: "terms", title: "اتفاقية الاستخدام", kind: "TERMS" as const },
      { id: "retrieved", title: "البيانات المسترجعة", kind: "RETRIEVED" as const },
      ...dynamicFormSteps,
      { id: "review", title: "مراجعة الطلب", kind: "REVIEW" as const },
    ];

    if (requiresPreSubmitPaymentStep) {
      return [
        ...baseSteps,
        { id: "payment", title: "الدفع", kind: "PAYMENT" as const },
      ];
    }

    return baseSteps;
  }, [service, rulesResult.hiddenSteps, isResubmitMode, requiresPreSubmitPaymentStep]);

  const activeStep = wizardSteps[currentStepIdx];

  // Auto-calculate dynamic service fee when entering the Review or Payment step
  useEffect(() => {
    if (
      !service ||
      !session ||
      isResubmitMode ||
      (activeStep?.kind !== "REVIEW" && activeStep?.kind !== "PAYMENT") ||
      !service.eligibilityRules?.serviceFee?.enabled
    ) {
      return;
    }
    setFeeLoading(true);
    fetch(`/api/services/${service.id}/calculate-fee`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        formData,
        applicant: session,
      }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && typeof data.amount === "number") {
          setFeeQuote(data);
        }
      })
      .catch(() => {})
      .finally(() => setFeeLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [service?.id, activeStep?.kind, isResubmitMode]);

  const isPaymentStepActive = activeStep?.kind === "PAYMENT";
  const mergedPayAmount = Number(feeQuote?.amount ?? 0);

  const handleFieldChange = (key: string, value: unknown) => {
    const nextData = { ...formData, [key]: value };
    setFormData(nextData);
    setErrorMsg(null);
    setApiBlockingError(null);

    // Check if any ON_FIELD_CHANGE CALL_API rule is bound to this fieldKey
    if (service && session) {
      const hasBoundApi = (service.businessRules || []).some(
        (r) =>
          r.enabled &&
          (!r.trigger || r.trigger === "ON_FIELD_CHANGE") &&
          r.triggerFieldKey === key &&
          r.actions.some((a) => a.type === "CALL_API")
      );
      if (hasBoundApi) {
        if (fieldApiTimersRef.current[key]) {
          clearTimeout(fieldApiTimersRef.current[key]);
        }
        fieldApiTimersRef.current[key] = setTimeout(async () => {
          setApiBusy(true);
          try {
            const res = await executeClientApiRules({
              rules: service.businessRules,
              trigger: "ON_FIELD_CHANGE",
              fieldKey: key,
              formData: nextData,
              applicant: session,
            });
            if (Object.keys(res.formDataPatch).length > 0) {
              setFormData((prev) => ({ ...prev, ...res.formDataPatch }));
            }
            if (res.blocked && res.errorMessage) {
              setApiBlockingError(res.errorMessage);
              setErrorMsg(res.errorMessage);
            } else {
              setApiBlockingError(null);
            }
          } finally {
            setApiBusy(false);
          }
        }, 450);
      }
    }
  };

  const validateCurrentStep = (): boolean => {
    setErrorMsg(null);
    if (!activeStep) return true;

    if (apiBlockingError) {
      setErrorMsg(apiBlockingError);
      return false;
    }

    if (activeStep.kind === "TERMS") {
      if (eligibilityLoading) {
        setErrorMsg("جاري التحقق الآلي من شروط الأهلية، يرجى الانتظار لحظات...");
        return false;
      }
      if (eligibility && !eligibility.eligible) {
        const failedTitles = eligibility.items
          .filter((it) => !it.passed)
          .map((it) => it.title)
          .join("، ");
        setErrorMsg(
          `عذراً، لا تنطبق عليك شروط الأهلية لهذه الخدمة (${failedTitles}).`
        );
        return false;
      }
      if (!termsAccepted) {
        setErrorMsg("يرجى الموافقة على الشروط والأحكام المذكورة أعلاه للمتابعة.");
        return false;
      }
      return true;
    }

    if (activeStep.kind === "FORM" && activeStep.formStep) {
      // Block if any Business Rule SHOW_ERROR is active
      if (rulesResult.errors.length > 0) {
        setErrorMsg(rulesResult.errors[0].message);
        return false;
      }

      for (const sec of activeStep.formStep.sections) {
        if (sec.isActive === false || rulesResult.hiddenSections.has(sec.id)) continue;

        if (sec.isRepeatable) {
          const hasRequired = sec.fields.some((f) => {
            if (f.isActive === false || f.hidden || rulesResult.hiddenFields.has(f.key)) return false;
            return rulesResult.requiredOverrides[f.key] ?? f.required;
          });
          const rows = Array.isArray(formData[sec.id])
            ? (formData[sec.id] as Array<Record<string, unknown>>)
            : [];
          if (hasRequired && rows.length === 0) {
            setErrorMsg(
              `قسم "${sec.title}" يتطلب إضافة سجل واحد على الأقل في الجدول قبل المتابعة.`
            );
            return false;
          }
          continue;
        }
        for (const field of sec.fields) {
          if (field.isActive === false || field.hidden || rulesResult.hiddenFields.has(field.key)) continue;
          const val = formData[field.key];
          const isRequired = rulesResult.requiredOverrides[field.key] ?? field.required;
          if (isRequired) {
            if (field.type === "map") {
              const isValidMap = field.allowMultipleCoords
                ? Array.isArray(val) && val.length > 0
                : Boolean(
                    val &&
                      typeof val === "object" &&
                      typeof (val as { lat?: unknown }).lat === "number" &&
                      typeof (val as { lng?: unknown }).lng === "number"
                  );
              if (!isValidMap) {
                setErrorMsg(
                  `الحقل "${field.label}" إلزامي، يرجى تحديد ${
                    field.allowMultipleCoords ? "إحداثية واحدة على الأقل" : "الموقع"
                  } على الخريطة قبل المتابعة.`
                );
                return false;
              }
            } else if (
              val === undefined ||
              val === null ||
              (typeof val === "string" && val.trim() === "")
            ) {
              setErrorMsg(`الحقل "${field.label}" إلزامي، يرجى تعبئته قبل الانتقال للخطوة التالية.`);
              return false;
            }
          }
          if (field.type === "text" && typeof val === "string" && val.length > 0) {
            const regexErr = validateTextFieldValue(val, field);
            if (regexErr) {
              setErrorMsg(regexErr);
              return false;
            }
          }
        }
      }
    }
    return true;
  };

  const handleNext = async () => {
    if (!validateCurrentStep()) return;

    // Run ON_STEP_NEXT CALL_API rules if leaving a FORM step
    if (service && session && activeStep?.kind === "FORM" && activeStep.formStep) {
      setApiBusy(true);
      try {
        const res = await executeClientApiRules({
          rules: service.businessRules,
          trigger: "ON_STEP_NEXT",
          stepId: activeStep.formStep.id,
          formData,
          applicant: session,
        });
        if (Object.keys(res.formDataPatch).length > 0) {
          setFormData((prev) => ({ ...prev, ...res.formDataPatch }));
        }
        if (res.blocked && res.errorMessage) {
          setErrorMsg(res.errorMessage);
          return;
        }
      } finally {
        setApiBusy(false);
      }
    }

    if (currentStepIdx < wizardSteps.length - 1) {
      setCurrentStepIdx((i) => i + 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handlePrev = () => {
    setErrorMsg(null);
    if (currentStepIdx > 0) {
      setCurrentStepIdx((i) => i - 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleSaveDraft = async () => {
    if (!service || !session) return;
    setDraftSaving(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceId: service.id,
          applicant: session,
          formData,
          isDraft: true,
          draftId: activeDraftId || undefined,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        setErrorMsg(err.error || "تعذر حفظ المسودة");
        return;
      }
      const saved = (await res.json()) as ParsedRequest;
      setActiveDraftId(saved.id);
      setDraftSuccess(true);
      setTimeout(() => {
        setDraftSuccess(false);
        router.push("/my-requests");
      }, 1500);
    } finally {
      setDraftSaving(false);
    }
  };

  const handleSubmit = async () => {
    if (!service || !session) return;
    if (rulesResult.errors.length > 0) {
      setErrorMsg(rulesResult.errors[0].message);
      return;
    }
    const shouldPrePay = requiresPreSubmitPaymentStep && mergedPayAmount > 0;
    if (requiresPreSubmitPaymentStep && feeLoading) {
      setErrorMsg("جاري احتساب رسوم الخدمة، يرجى الانتظار لحظات...");
      return;
    }

    // Strip data belonging to sections/fields hidden by Business Rules
    const cleanFormData: Record<string, unknown> = { ...formData };
    for (const step of service.formSchema) {
      const stepHidden = rulesResult.hiddenSteps.has(step.id);
      for (const sec of step.sections) {
        const secHidden = stepHidden || rulesResult.hiddenSections.has(sec.id);
        if (secHidden) {
          delete cleanFormData[sec.id];
        }
        for (const f of sec.fields) {
          if (secHidden || rulesResult.hiddenFields.has(f.key)) {
            delete cleanFormData[f.key];
          }
        }
      }
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      if (isResubmitMode && resubmitRequest) {
        const res = await fetch(`/api/requests/${resubmitRequest.id}/action`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "RESUBMIT",
            updatedFormData: cleanFormData,
            actorName: resubmitRequest.applicantName,
            actorRole: `مستفيد (${resubmitRequest.applicantType})`,
          }),
        });
        if (!res.ok) {
          const err = await res.json();
          setErrorMsg(err.error || "تعذر إعادة إرسال الطلب");
          return;
        }
        setResubmitSuccess(true);
        setTimeout(() => {
          setResubmitSuccess(false);
          router.push("/my-requests");
        }, 1800);
        return;
      }

      const res = await fetch("/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceId: service.id,
          applicant: session,
          formData: cleanFormData,
          draftId: activeDraftId || undefined,
          prePaymentConfirmed: shouldPrePay || prePaymentConfirmed,
          paymentMethod: selectedPaymentMethod,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        setErrorMsg(err.error || "تعذر إرسال الطلب");
        return;
      }
      const created = (await res.json()) as ParsedRequest;
      if (created.paymentRef) {
        setPrePaymentRef(created.paymentRef);
        setPrePaymentConfirmed(true);
      }
      setSubmittedRequest(created);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-[1360px] mx-auto px-6 py-16">
        <div className="h-64 bg-slate-100 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (!service) {
    return (
      <div className="max-w-[1360px] mx-auto px-6 py-20 text-center">
        <p className="text-slate-600">الخدمة غير موجودة.</p>
      </div>
    );
  }

  // Require Nafath session before showing wizard (in resubmit mode, session is pre-populated from resubmitRequest)
  if (!session || (!isResubmitMode && !service.beneficiaryTypes.includes(session.accountType))) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-5">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-[#F0F7F4] text-[#1B8354] flex items-center justify-center">
          <ShieldCheck className="w-9 h-9" />
        </div>
        <h1 className="text-2xl font-bold text-slate-900">تسجيل الدخول عبر نفاذ مطلوب</h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          لتقديم طلب على خدمة <span className="font-bold text-slate-800">{service.name}</span>،
          يرجى تسجيل الدخول عبر النفاذ الوطني الموحد بصفة مستفيد مؤهلة (
          {service.beneficiaryTypes.map((b) => BENEFICIARY_LABELS[b]).join(" / ")}).
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            onClick={() => openNafathModal({ allowedTypes: service.beneficiaryTypes })}
            className="px-6 py-2.5 rounded-lg bg-[#1B8354] hover:bg-[#146C43] text-white text-sm font-bold transition cursor-pointer"
          >
            الدخول عبر نفاذ الآن
          </button>
          <Link
            href={`/services/${service.id}`}
            className="px-5 py-2.5 rounded-lg border border-slate-300 text-slate-700 text-sm font-medium hover:bg-slate-50"
          >
            العودة لبطاقة الخدمة
          </Link>
        </div>
      </div>
    );
  }

  // Success Confirmation Screen
  if (submittedRequest) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-14">
        <div className="bg-white rounded-2xl border border-emerald-200 shadow-sm p-8 text-center space-y-5">
          <div className="w-16 h-16 mx-auto rounded-full bg-[#E6F4EC] text-[#1B8354] flex items-center justify-center">
            <CheckCircle2 className="w-10 h-10" />
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900">تم إرسال الطلب بنجاح!</h1>
          <p className="text-sm text-slate-600">
            تم إدراج طلبك في محرك سير العمل (Workflow Engine) وتحديث حالته تلقائياً.
          </p>

          <div className="bg-[#F0F7F4] rounded-xl p-5 grid grid-cols-2 gap-4 text-right text-sm border border-emerald-100">
            <div>
              <div className="text-xs text-slate-500">رقم الطلب</div>
              <div className="font-extrabold text-lg text-[#1B8354]">
                #{submittedRequest.requestNumber}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">حالة الطلب الحالية</div>
              <div className="font-bold text-slate-800">
                {submittedRequest.status === "COMPLETED"
                  ? "الطلب مكتمل"
                  : submittedRequest.status === "INTEGRATION_FAILED"
                    ? "فشل خطوة التكامل (WSO2)"
                    : "قيد المعالجة"}
              </div>
            </div>
            <div className="col-span-2">
              <div className="text-xs text-slate-500">الخدمة</div>
              <div className="font-semibold text-slate-800">{submittedRequest.serviceName}</div>
            </div>
            {submittedRequest.paymentStatus === "PAID" && (
              <>
                <div>
                  <div className="text-xs text-slate-500">الرقم المرجعي للدفع</div>
                  <div className="font-mono font-extrabold text-[#0B4F32]">
                    {submittedRequest.paymentRef || "—"}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">المبلغ المدفوع</div>
                  <div className="font-extrabold text-[#1B8354]">
                    {Number(submittedRequest.paymentAmount ?? 0).toLocaleString("en-US")} ر.س
                  </div>
                </div>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {submittedRequest.paymentStatus === "PAID" ? (
              <>
                <Link
                  href={`/requests/${submittedRequest.id}/invoice`}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#1B8354] hover:bg-[#146C43] text-white text-sm font-bold transition shadow-sm"
                >
                  <FileText className="w-4 h-4" />
                  <span>تحميل الفاتورة</span>
                </Link>
                <Link
                  href="/my-requests"
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-bold transition"
                >
                  <span>طلباتي</span>
                </Link>
              </>
            ) : (
              <>
                {submittedRequest.beneficiaryStatus === "AWAITING_PAYMENT" && (
                  <Link
                    href={`/requests/${submittedRequest.id}/pay`}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-violet-700 hover:bg-violet-800 text-white text-sm font-bold transition shadow-sm"
                  >
                    <CreditCard className="w-4 h-4" />
                    <span>سداد رسوم الخدمة الآن (محاكي الدفع)</span>
                  </Link>
                )}
                <Link
                  href={`/requests/${submittedRequest.id}`}
                  className="px-6 py-2.5 rounded-lg bg-[#1B8354] hover:bg-[#146C43] text-white text-sm font-bold transition"
                >
                  متابعة تفاصيل الطلب
                </Link>
                <Link
                  href="/my-requests"
                  className="px-5 py-2.5 rounded-lg border border-slate-300 text-slate-700 text-sm font-medium hover:bg-slate-50"
                >
                  طلباتي
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  void onResubmitted;

  return (
    <div>
      {/* Resubmit / Draft Success Confirmation Toast Overlay */}
      {(resubmitSuccess || draftSuccess) && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border-2 border-[#1B8354]/30 shadow-2xl max-w-md w-full p-7 text-center space-y-3 animate-in fade-in zoom-in-95">
            <div className="w-16 h-16 mx-auto rounded-full bg-[#E6F4EC] text-[#1B8354] flex items-center justify-center">
              <CheckCircle2 className="w-9 h-9" />
            </div>
            <h2 className="text-xl font-extrabold text-slate-900">
              {draftSuccess ? "تم حفظ المسودة بنجاح" : "تم إعادة إرسال الطلب بنجاح"}
            </h2>
            <p className="text-xs text-slate-600">
              {draftSuccess
                ? "يمكنك استكمال المسودة وإرسالها في أي وقت من صفحة طلباتي، جاري التحويل..."
                : "تم تحديث بيانات الطلب وإعادته للمعالجة، جاري تحويلك إلى صفحة طلباتي..."}
            </p>
          </div>
        </div>
      )}

      {/* Iconic Dark Naama Wizard Header (#182A36) matching screenshots 3, 4, 5 */}
      <section className="bg-[#182A36] text-white relative">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 pt-0 pb-8">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
            {/* Right side: Hanging Mint Sprout Ribbon + Breadcrumb + Title */}
            <div className="flex items-start gap-5">
              <div className="hidden sm:flex w-14 h-24 bg-[#B9E8CE] rounded-b-3xl items-center justify-center text-[#146C43] shrink-0 shadow-sm">
                <Sprout className="w-7 h-7" />
              </div>
              <div className="pt-6 space-y-2.5">
                <div className="text-xs text-slate-300 flex flex-wrap items-center gap-1.5">
                  {isResubmitMode && resubmitRequest ? (
                    <>
                      <Link href="/my-requests" className="hover:text-white">
                        طلباتي
                      </Link>
                      <span>›</span>
                      <span className="text-slate-300 font-mono">
                        طلب #{resubmitRequest.requestNumber}
                      </span>
                      <span>›</span>
                      <span className="text-amber-300 font-semibold">تعديل وإعادة الإرسال</span>
                    </>
                  ) : (
                    <>
                      <Link href="/" className="hover:text-white">
                        الرئيسية
                      </Link>
                      <span>›</span>
                      <Link href="/" className="hover:text-white">
                        دليل الخدمات الإلكترونية
                      </Link>
                      <span>›</span>
                      <span className="text-slate-400">{service.name}</span>
                    </>
                  )}
                </div>
                <h1 className="text-2xl sm:text-3xl font-extrabold leading-snug max-w-2xl">
                  {service.name}
                </h1>
                {isResubmitMode && resubmitRequest ? (
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300 pt-1">
                    <span>
                      رقم الطلب:{" "}
                      <strong className="text-white font-mono">
                        #{resubmitRequest.requestNumber}
                      </strong>
                    </span>
                    <span>•</span>
                    <span>المستفيد: {resubmitRequest.applicantName}</span>
                    <span>•</span>
                    <span>{BENEFICIARY_LABELS[resubmitRequest.applicantType]}</span>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {service.tags.map((tag, idx) => (
                      <span
                        key={idx}
                        className="px-3 py-0.5 rounded-full bg-white text-slate-800 text-[11px] font-semibold"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Left side: Status badge on resubmit OR View Service Card button */}
            <div className="pt-6 flex items-center gap-3 shrink-0">
              {isResubmitMode ? (
                <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-bold bg-amber-50 border border-amber-200 text-amber-800">
                  <span className="w-2 h-2 rounded-full bg-amber-500" />
                  مُرجع للتعديل
                </span>
              ) : (
                <Link
                  href={`/services/${service.id}`}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-white text-slate-800 hover:bg-slate-100 text-xs font-bold transition"
                >
                  <FileText className="w-4 h-4 text-[#1B8354]" />
                  <span>عرض بطاقة الخدمة</span>
                </Link>
              )}
            </div>
          </div>

          {/* Horizontal Numbered Stepper (Exact Naama style) */}
          <div className="mt-10 relative">
            <div className="flex items-start justify-between relative">
              {/* Background connector line */}
              <div className="absolute top-4 right-6 left-6 h-[2px] bg-slate-600/70" />

              {wizardSteps.map((step, idx) => {
                const isCompleted = idx < currentStepIdx;
                const isActive = idx === currentStepIdx;
                return (
                  <div
                    key={step.id}
                    className="relative z-10 flex flex-col items-center flex-1 text-center"
                  >
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition ${
                        isCompleted
                          ? "bg-[#1B8354] text-white"
                          : isActive
                            ? "bg-[#182A36] border-2 border-[#1B8354] text-[#4ADE80]"
                            : "bg-[#182A36] border border-slate-500 text-slate-400"
                      }`}
                    >
                      {isCompleted ? <Check className="w-4 h-4" /> : idx + 1}
                    </div>
                    <span
                      className={`mt-2.5 text-xs font-semibold px-1 ${
                        isActive
                          ? "text-white font-bold"
                          : isCompleted
                            ? "text-emerald-300"
                            : "text-slate-400"
                      }`}
                    >
                      {step.title}
                    </span>

                    {/* White upward triangle pointer on active step */}
                    {isActive && (
                      <div className="w-0 h-0 border-l-[10px] border-l-transparent border-r-[10px] border-r-transparent border-b-[10px] border-b-white absolute -bottom-8" />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Main Wizard Content Area */}
      <section className="max-w-[1360px] mx-auto px-4 sm:px-6 py-10">
        {/* Return Reason Banner (ONLY shown when request was returned by employee) */}
        {isResubmitMode && resubmitRequest && (
          <div className="mb-8 p-5 rounded-xl bg-amber-50 border-2 border-amber-300 flex items-start gap-3.5 shadow-2xs">
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <RotateCcw className="w-5 h-5" />
            </div>
            <div className="space-y-1 flex-1">
              <h2 className="text-sm font-extrabold text-amber-950">
                سبب إرجاع الطلب للتعديل
              </h2>
              <p className="text-sm text-amber-900 leading-relaxed whitespace-pre-wrap">
                {resubmitRequest.returnReason ||
                  "يرجى مراجعة البيانات المدخلة واستكمال المطلوب ثم إعادة إرسال الطلب."}
              </p>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="mb-6 p-4 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-2.5">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* STEP 1: TERMS & CONDITIONS (matching image_3.png) */}
        {activeStep?.kind === "TERMS" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-4 space-y-2">
              <h2 className="text-lg font-bold text-[#1B8354]">اتفاقية الاستخدام</h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                توضح الاتفاقية الشروط والأحكام والمتطلبات الأساسية التي تخص الخدمة، والتقديم على
                الخدمة والحصول عليها يتطلب الالتزام بهذه الاتفاقية.
              </p>
            </div>
            <div className="lg:col-span-8 space-y-5">
              {/* Pre-Submission Eligibility Verification Panel */}
              {(eligibilityLoading || (eligibility && eligibility.items.length > 0)) && (
                <div
                  className={`border rounded-xl p-5 space-y-3 ${
                    eligibilityLoading
                      ? "bg-slate-50 border-slate-200"
                      : eligibility?.eligible
                        ? "bg-[#F0F7F4] border-emerald-200"
                        : "bg-rose-50 border-rose-200"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-extrabold text-sm text-slate-900">
                      <ShieldCheck
                        className={`w-5 h-5 ${
                          eligibility?.eligible ? "text-[#1B8354]" : "text-rose-600"
                        }`}
                      />
                      <span>
                        فحص الأهلية والقواعد العامة{" "}
                        {session ? `(${BENEFICIARY_LABELS[session.accountType]})` : ""}
                      </span>
                    </div>
                    {session && (
                      <button
                        type="button"
                        onClick={() => runEligibilityCheck(service.id, session)}
                        disabled={eligibilityLoading}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[11px] font-bold text-slate-600 hover:text-[#1B8354] cursor-pointer"
                      >
                        <RefreshCw
                          className={`w-3 h-3 ${eligibilityLoading ? "animate-spin" : ""}`}
                        />
                        إعادة الفحص
                      </button>
                    )}
                  </div>

                  {eligibilityLoading ? (
                    <div className="flex items-center gap-2 text-xs text-slate-600 py-2">
                      <Loader2 className="w-4 h-4 animate-spin text-[#1B8354]" />
                      <span>جاري التحقق من الشروط والربط مع الجهات ذات العلاقة عبر WSO2...</span>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {eligibility?.items.map((item) => (
                        <div
                          key={item.key}
                          className={`p-3 rounded-lg border bg-white flex items-start justify-between gap-3 ${
                            item.passed ? "border-emerald-200" : "border-rose-300"
                          }`}
                        >
                          <div className="flex items-start gap-2.5">
                            {item.passed ? (
                              <CheckCircle2 className="w-4 h-4 text-[#1B8354] mt-0.5 shrink-0" />
                            ) : (
                              <AlertCircle className="w-4 h-4 text-rose-600 mt-0.5 shrink-0" />
                            )}
                            <div>
                              <div className="font-bold text-xs text-slate-900">{item.title}</div>
                              <div className="text-[11px] text-slate-500 mt-0.5">
                                {item.conditionText}
                              </div>
                              <div
                                className={`text-[11px] font-semibold mt-1 ${
                                  item.passed ? "text-[#146C43]" : "text-rose-700"
                                }`}
                              >
                                {item.details}
                              </div>
                            </div>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                              item.passed
                                ? "bg-emerald-50 text-[#1B8354]"
                                : "bg-rose-50 text-rose-700"
                            }`}
                          >
                            {item.passed ? "مستوفى" : "غير مستوفى"}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
                <div className="p-6 space-y-4">
                  <h3 className="font-bold text-slate-900 text-sm">الشروط العامة</h3>
                  <ul className="space-y-3 text-sm text-slate-700">
                    {service.terms.map((t, i) => (
                      <li key={i} className="flex items-start gap-2.5">
                        <CheckCircle2 className="w-4 h-4 text-[#1B8354] mt-1 shrink-0" />
                        <span className="leading-relaxed">{t}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <label className="flex items-center gap-3 px-6 py-4 bg-[#F7FAF8] border-t border-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={termsAccepted}
                    onChange={(e) => {
                      setTermsAccepted(e.target.checked);
                      setErrorMsg(null);
                    }}
                    className="w-4 h-4 accent-[#1B8354] rounded"
                  />
                  <span className="text-sm font-semibold text-slate-800">
                    يرجى الموافقة على الشروط المذكورة أعلاه <span className="text-rose-500">*</span>
                  </span>
                </label>
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: RETRIEVED DATA FROM NAFATH (matching image_4.png) */}
        {activeStep?.kind === "RETRIEVED" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-4 space-y-2">
              <h2 className="text-lg font-bold text-[#1B8354]">البيانات المسترجعة</h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                هي البيانات الأساسية التي تتعلق بمقدم الطلب المسترجعة تلقائياً من خلال النفاذ الوطني
                الموحد (نفاذ) والأنظمة المرتبطة.
              </p>
            </div>
            <div className="lg:col-span-8 space-y-4">
              <h3 className="font-bold text-slate-800 text-sm">بيانات مقدم الطلب</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <ReadOnlyField label="فئة الحساب" value={BENEFICIARY_LABELS[session.accountType]} />
                <ReadOnlyField label="رقم الهوية الوطنية" value={session.nationalId} />
                <ReadOnlyField label="الاسم الكامل / المفوض" value={session.fullName} />
                {session.crNumber && (
                  <ReadOnlyField label="الرقم الموحد للسجل التجاري" value={session.crNumber} />
                )}
                {session.orgName && (
                  <ReadOnlyField label="اسم المنشأة / الجهة" value={session.orgName} />
                )}
                <ReadOnlyField label="البريد الإلكتروني" value={session.email} />
                <ReadOnlyField label="رقم التواصل" value={session.phone} />
                <div className="sm:col-span-2">
                  <ReadOnlyField label="العنوان الوطني" value={session.address} />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* STEPS 3..N: DYNAMIC ADMIN-CONFIGURED FORM SECTIONS (matching image_5.png) */}
        {activeStep?.kind === "FORM" && activeStep.formStep && (
          <div className="space-y-10">
            {/* Business Rules Warnings & Errors Banners */}
            {rulesResult.warnings.length > 0 && (
              <div className="space-y-2">
                {rulesResult.warnings.map((w, idx) => (
                  <div
                    key={`${w.ruleId}-${idx}`}
                    className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold flex items-center gap-2.5"
                  >
                    <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>{w.message}</span>
                  </div>
                ))}
              </div>
            )}
            {rulesResult.errors.length > 0 && (
              <div className="space-y-2">
                {rulesResult.errors.map((err, idx) => (
                  <div
                    key={`${err.ruleId}-${idx}`}
                    className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2.5"
                  >
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>{err.message}</span>
                  </div>
                ))}
              </div>
            )}

            {activeStep.formStep.sections
              .filter((section) => section.isActive !== false && !rulesResult.hiddenSections.has(section.id))
              .map((section, secIdx) => (
              <div
                key={section.id}
                className={`grid grid-cols-1 lg:grid-cols-12 gap-8 items-start ${
                  secIdx > 0 ? "pt-8 border-t border-slate-200" : ""
                }`}
              >
                <div className="lg:col-span-4 space-y-2">
                  <h2 className="text-lg font-bold text-[#1B8354]">{section.title}</h2>
                  {section.description && (
                    <p className="text-xs text-slate-600 leading-relaxed">{section.description}</p>
                  )}
                </div>

                <div className="lg:col-span-8 space-y-4">
                  <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                    <span>{section.title}</span>
                    {section.isRepeatable && (
                      <span className="px-2 py-0.5 rounded-full bg-[#E6F4EC] text-[#1B8354] text-[10px] font-bold">
                        إدخال متعدد
                      </span>
                    )}
                  </h3>
                  {section.isRepeatable ? (
                    <RepeatableSectionCard
                      section={{
                        ...section,
                        fields: section.fields.filter((f) => f.isActive !== false),
                      }}
                      rows={
                        Array.isArray(formData[section.id])
                          ? (formData[section.id] as Array<Record<string, unknown>>)
                          : []
                      }
                      session={session}
                      onChangeRows={(nextRows) => handleFieldChange(section.id, nextRows)}
                    />
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      {section.fields
                        .filter((f) => f.isActive !== false && !f.hidden && !rulesResult.hiddenFields.has(f.key))
                        .map((field) => {
                          const ssoVal =
                            field.ssoMapping && !formData[field.key]
                              ? (session as unknown as Record<string, unknown>)[field.ssoMapping]
                              : undefined;
                          const effectiveField: FormField = {
                            ...field,
                            required: rulesResult.requiredOverrides[field.key] ?? field.required,
                          };
                          return (
                            <DynamicFieldInput
                              key={field.id}
                              field={effectiveField}
                              value={formData[field.key] ?? ssoVal ?? ""}
                              formData={formData}
                              session={session}
                              disabled={rulesResult.disabledFields.has(field.key)}
                              onChange={(val) => handleFieldChange(field.key, val)}
                            />
                          );
                        })}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* FINAL STEP: AUTO-GENERATED REVIEW SCREEN */}
        {activeStep?.kind === "REVIEW" && (
          <div className="space-y-8">
            <div className="p-4 rounded-xl bg-[#F0F7F4] border border-emerald-200 flex items-center gap-3 text-sm text-slate-800">
              <CheckCircle2 className="w-5 h-5 text-[#1B8354] shrink-0" />
              <span>
                يرجى مراجعة كافة البيانات المدخلة أدناه قبل الضغط على زر <strong>إرسال الطلب</strong>
                . بمجرد الإرسال سيتم إدراج الطلب تلقائياً في محرك سير العمل.
              </span>
            </div>

            {/* Applicant Summary */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pb-6 border-b border-slate-200">
              <div className="lg:col-span-4">
                <h2 className="text-base font-bold text-[#1B8354]">بيانات مقدم الطلب</h2>
                <p className="text-xs text-slate-500 mt-1">البيانات الموثقة عبر نفاذ</p>
              </div>
              <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-3 gap-4 bg-slate-50 p-5 rounded-xl border border-slate-200 text-xs">
                <div>
                  <div className="text-slate-500">الاسم</div>
                  <div className="font-bold text-slate-900 mt-0.5">{session.fullName}</div>
                </div>
                <div>
                  <div className="text-slate-500">رقم الهوية</div>
                  <div className="font-bold text-slate-900 mt-0.5">{session.nationalId}</div>
                </div>
                <div>
                  <div className="text-slate-500">فئة الحساب</div>
                  <div className="font-bold text-slate-900 mt-0.5">
                    {BENEFICIARY_LABELS[session.accountType]}
                  </div>
                </div>
                {session.orgName && (
                  <div>
                    <div className="text-slate-500">المنشأة</div>
                    <div className="font-bold text-slate-900 mt-0.5">{session.orgName}</div>
                  </div>
                )}
                {session.crNumber && (
                  <div>
                    <div className="text-slate-500">السجل التجاري</div>
                    <div className="font-bold text-slate-900 mt-0.5">{session.crNumber}</div>
                  </div>
                )}
              </div>
            </div>

            {/* Dynamic Form Answers Review */}
            {service.formSchema
              .filter((fStep) => !rulesResult.hiddenSteps.has(fStep.id))
              .map((fStep) => (
              <div
                key={fStep.id}
                className="grid grid-cols-1 lg:grid-cols-12 gap-6 pb-6 border-b border-slate-200"
              >
                <div className="lg:col-span-4">
                  <h2 className="text-base font-bold text-[#1B8354]">{fStep.title}</h2>
                </div>
                <div className="lg:col-span-8 space-y-4">
                  {fStep.sections
                    .filter((sec) => !rulesResult.hiddenSections.has(sec.id))
                    .map((sec) => {
                    const visibleFields = sec.fields.filter(
                      (f) => !f.hidden && !rulesResult.hiddenFields.has(f.key)
                    );
                    if (sec.isRepeatable) {
                      const rows = Array.isArray(formData[sec.id])
                        ? (formData[sec.id] as Array<Record<string, unknown>>)
                        : [];
                      return (
                        <div
                          key={sec.id}
                          className="bg-white rounded-xl border border-slate-200 p-5 space-y-3"
                        >
                          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                            <h3 className="text-xs font-bold text-slate-800">{sec.title}</h3>
                            <span className="text-[11px] font-bold text-[#1B8354]">
                              ({rows.length} سجلات)
                            </span>
                          </div>
                          <div className="overflow-x-auto border border-slate-200 rounded-lg">
                            <table className="w-full text-right text-xs">
                              <thead className="bg-[#F4F6F5] border-b border-slate-200 text-slate-600">
                                <tr>
                                  <th className="py-2 px-3 font-bold">#</th>
                                  {visibleFields.map((field) => (
                                    <th key={field.id} className="py-2 px-3 font-bold">
                                      {field.label}
                                    </th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {rows.length === 0 ? (
                                  <tr>
                                    <td
                                      colSpan={visibleFields.length + 1}
                                      className="py-4 text-center text-slate-400"
                                    >
                                      لم يتم إضافة سجلات
                                    </td>
                                  </tr>
                                ) : (
                                  rows.map((row, rIdx) => (
                                    <tr key={rIdx}>
                                      <td className="py-2 px-3 font-mono text-slate-500">
                                        {rIdx + 1}
                                      </td>
                                      {visibleFields.map((field) => {
                                        const raw = row[field.key];
                                        if (field.type === "map") {
                                          return (
                                            <td
                                              key={field.id}
                                              className="py-2 px-3 font-semibold text-slate-900"
                                            >
                                              <MapValueDisplay value={raw} />
                                            </td>
                                          );
                                        }
                                        const display =
                                          field.type === "checkbox"
                                            ? raw
                                              ? "نعم"
                                              : "لا"
                                            : raw !== undefined && raw !== ""
                                              ? String(raw)
                                              : "—";
                                        return (
                                          <td
                                            key={field.id}
                                            className="py-2 px-3 font-semibold text-slate-900"
                                          >
                                            {display}
                                          </td>
                                        );
                                      })}
                                    </tr>
                                  ))
                                )}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={sec.id}
                        className="bg-white rounded-xl border border-slate-200 p-5 space-y-3"
                      >
                        <h3 className="text-xs font-bold text-slate-800 border-b border-slate-100 pb-2">
                          {sec.title}
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                          {visibleFields.map((field) => {
                            const raw = formData[field.key];
                            if (field.type === "map") {
                              return (
                                <div key={field.id} className="sm:col-span-2">
                                  <div className="text-slate-500 mb-1.5">{field.label}</div>
                                  <MapValueDisplay value={raw} />
                                </div>
                              );
                            }
                            const display =
                              field.type === "checkbox"
                                ? raw
                                  ? "نعم"
                                  : "لا"
                                : raw
                                  ? String(raw)
                                  : "—";
                            return (
                              <div key={field.id}>
                                <div className="text-slate-500">{field.label}</div>
                                <div className="font-semibold text-slate-900 mt-0.5">{display}</div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}

            {/* Dynamic Service Fee & Payment Card */}
            {!isResubmitMode && service.eligibilityRules?.serviceFee?.enabled && (
              <div className="pt-6 mt-6 border-t border-slate-200 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-4">
                  <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <Banknote className="w-4 h-4 text-violet-700" />
                    رسوم الخدمة والسداد
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    المبلغ المحتسب آلياً حسب قواعد الخدمة وبيانات طلبك
                  </p>
                </div>
                <div className="lg:col-span-8">
                  {feeLoading ? (
                    <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex items-center gap-2 text-xs text-slate-600">
                      <Loader2 className="w-4 h-4 animate-spin text-[#1B8354]" />
                      جاري احتساب رسوم الخدمة...
                    </div>
                  ) : feeQuote ? (
                    <div
                      className={`p-4 rounded-xl border space-y-3 ${
                        prePaymentConfirmed
                          ? "bg-emerald-50/70 border-emerald-300"
                          : feeQuote.paymentTiming === "PAY_BEFORE_SUBMIT" &&
                              feeQuote.amount > 0
                            ? "bg-amber-50/70 border-amber-300"
                            : "bg-violet-50/50 border-violet-200"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="text-xs font-bold text-slate-600">
                            {feeQuote.sourceLabel}
                          </div>
                          <div className="text-2xl font-extrabold text-slate-900 mt-0.5">
                            {feeQuote.amount.toLocaleString("en-US")}{" "}
                            <span className="text-sm font-bold text-slate-600">
                              ر.س
                            </span>
                          </div>
                        </div>
                        <span
                          className={`px-3 py-1 rounded-full text-[11px] font-bold border ${
                            prePaymentConfirmed
                              ? "bg-[#1B8354] text-white border-[#1B8354]"
                              : feeQuote.paymentTiming === "PAY_BEFORE_SUBMIT"
                                ? "bg-amber-100 text-amber-900 border-amber-300"
                                : "bg-white text-violet-800 border-violet-200"
                          }`}
                        >
                          {prePaymentConfirmed
                            ? "تم السداد بنجاح"
                            : feeQuote.paymentTiming === "PAY_BEFORE_SUBMIT"
                              ? "مطلوب السداد قبل إرسال الطلب"
                              : "السداد بعد إرسال الطلب (سداد)"}
                        </span>
                      </div>

                      <p className="text-xs text-slate-600">
                        {feeQuote.breakdown}
                      </p>

                      {feeQuote.apiError && (
                        <div className="text-xs text-rose-700 font-bold bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                          {feeQuote.apiError}
                        </div>
                      )}

                      {feeQuote.paymentTiming === "PAY_BEFORE_SUBMIT" &&
                        feeQuote.amount > 0 && (
                          <div className="pt-2 border-t border-amber-200 text-xs font-bold text-amber-900 flex items-center gap-1.5">
                            <CreditCard className="w-4 h-4 shrink-0" />
                            <span>
                              اضغط «التالي» للانتقال إلى خطوة <strong>الدفع</strong> وإتمام السداد وإرسال الطلب.
                            </span>
                          </div>
                        )}
                    </div>
                  ) : null}
                </div>
              </div>
            )}

            {/* Workflow Preview (External Beneficiary — hidden in resubmit mode & excludes internal WSO2/return steps) */}
            {!isResubmitMode && (() => {
              const visibleSteps = service.workflowSteps.filter(
                (ws) =>
                  ws.type !== "WSO2" &&
                  !ws.name.includes("WSO2") &&
                  !ws.name.includes("التحقق الآلي") &&
                  !ws.name.includes("تكامل") &&
                  !ws.name.includes("معاد") &&
                  !ws.name.includes("مُعاد") &&
                  !ws.name.includes("إرجاع") &&
                  !ws.name.includes("ارجاع") &&
                  !ws.name.includes("معلق") &&
                  !ws.name.includes("مرفوض")
              );
              if (visibleSteps.length === 0) return null;
              return (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <div className="lg:col-span-4">
                    <h2 className="text-base font-bold text-[#1B8354] flex items-center gap-1.5">
                      <GitBranch className="w-4 h-4" />
                      مسار معالجة الطلب
                    </h2>
                    <p className="text-xs text-slate-500 mt-1">
                      المراحل التي سيمر بها الطلب بعد الإرسال
                    </p>
                  </div>
                  <div className="lg:col-span-8 flex flex-wrap items-center gap-2">
                    {visibleSteps.map((ws, i) => (
                      <div
                        key={ws.id}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border bg-[#F0F7F4] border-emerald-200 text-[#1B8354]"
                      >
                        <span>{i + 1}.</span>
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>{ws.name}</span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}
          </div>
        )}

        {/* Dedicated PAYMENT Step (added after REVIEW when service requires PAY_BEFORE_SUBMIT) */}
        {activeStep?.kind === "PAYMENT" && (() => {
          const vat = computeVatBreakdown(mergedPayAmount);
          return (
            <div className="space-y-6">
              <div className="border-b border-slate-200 pb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                    <CreditCard className="w-5 h-5 text-[#1B8354]" />
                    الدفع الإلكتروني وإرسال الطلب
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    اختر طريقة الدفع المناسبة ثم اضغط زر «سداد وإرسال الطلب» لإتمام السداد وإرسال طلبك في خطوة واحدة.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[#146C43] text-xs font-bold">
                  <Lock className="w-3.5 h-3.5" />
                  محاكي بوابة دفع آمن
                </span>
              </div>

              {feeLoading ? (
                <div className="p-8 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center gap-2 text-sm text-slate-600">
                  <Loader2 className="w-5 h-5 animate-spin text-[#1B8354]" />
                  <span>جاري احتساب رسوم الخدمة المستحقة...</span>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {/* Payment Method Selector */}
                  <div className="lg:col-span-7 space-y-4">
                    <div className="text-xs font-extrabold text-slate-800">
                      1. اختر طريقة الدفع
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {PAYMENT_METHODS.map((m) => {
                        const active = selectedPaymentMethod === m.code;
                        return (
                          <button
                            key={m.code}
                            type="button"
                            onClick={() => setSelectedPaymentMethod(m.code)}
                            className={`p-4 rounded-xl border-2 text-right transition cursor-pointer flex items-start gap-3 ${
                              active
                                ? "border-[#1B8354] bg-[#F0F7F4] shadow-xs"
                                : "border-slate-200 bg-white hover:border-slate-300"
                            }`}
                          >
                            <div
                              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                                active
                                  ? "bg-[#1B8354] text-white"
                                  : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              <CreditCard className="w-5 h-5" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-extrabold text-sm text-slate-900">
                                  {m.labelAr}
                                </span>
                                <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-600">
                                  {m.badge}
                                </span>
                              </div>
                              <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                                {m.labelEn}
                              </div>
                              <p className="text-[11px] text-slate-500 mt-1">
                                {m.subtitle}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <div className="rounded-xl bg-[#F0F7F4] border border-emerald-200 p-3.5 text-xs text-[#146C43] leading-relaxed">
                      تم اختيار: <strong>{getPaymentMethodLabel(selectedPaymentMethod)}</strong>. عند الضغط على زر{" "}
                      <strong>«سداد وإرسال الطلب»</strong> بالأسفل سيتم تأكيد السداد، وتوليد الرقم المرجعي، وإرسال الطلب، وإتاحة طباعة الفاتورة الضريبية فوراً.
                    </div>
                  </div>

                  {/* Invoice & VAT Summary */}
                  <div className="lg:col-span-5 rounded-2xl bg-slate-50 border border-slate-200 p-5 space-y-3 text-xs">
                    <div className="font-extrabold text-sm text-slate-900 border-b border-slate-200 pb-2.5">
                      ملخص الفاتورة الضريبية
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">الخدمة</span>
                      <span className="font-bold text-slate-900 text-left max-w-[65%]">
                        {service.name}
                      </span>
                    </div>
                    {feeQuote?.sourceLabel && (
                      <div className="flex justify-between">
                        <span className="text-slate-500">آلية الاحتساب</span>
                        <span className="font-bold text-slate-800">
                          {feeQuote.sourceLabel}
                        </span>
                      </div>
                    )}
                    <div className="pt-2 border-t border-slate-200 space-y-1.5">
                      <div className="flex justify-between">
                        <span className="text-slate-500">المبلغ قبل الضريبة</span>
                        <span className="font-mono font-bold text-slate-800">
                          {vat.subtotal.toLocaleString("en-US", { minimumFractionDigits: 2 })} ر.س
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">ضريبة القيمة المضافة (15%)</span>
                        <span className="font-mono font-bold text-slate-800">
                          {vat.vatAmount.toLocaleString("en-US", { minimumFractionDigits: 2 })} ر.س
                        </span>
                      </div>
                      <div className="flex justify-between pt-2 border-t border-slate-200 text-sm">
                        <span className="font-extrabold text-slate-900">الإجمالي المستحق</span>
                        <span className="font-mono font-extrabold text-[#1B8354] text-lg">
                          {vat.total.toLocaleString("en-US", { minimumFractionDigits: 2 })} ر.س
                        </span>
                      </div>
                    </div>
                    {feeQuote?.breakdown && (
                      <p className="text-[11px] text-slate-500 pt-1">
                        {feeQuote.breakdown}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })()}

        {/* Bottom Wizard Navigation Bar (matching image_4.png & image_5.png) */}
        <div className="mt-12 pt-6 border-t border-slate-200 flex items-center justify-between gap-4">
          <button
            type="button"
            disabled={currentStepIdx === 0}
            onClick={handlePrev}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md border border-slate-300 text-slate-700 text-sm font-semibold hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
            <span>السابق</span>
          </button>

          <div className="text-xs font-semibold text-slate-500">
            {currentStepIdx + 1} / {wizardSteps.length}
          </div>

          <div className="flex items-center gap-2.5">
            {!isResubmitMode && (
              <button
                type="button"
                disabled={draftSaving || submitting}
                onClick={handleSaveDraft}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold disabled:opacity-50 transition cursor-pointer"
              >
                <Save className="w-4 h-4 text-[#1B8354]" />
                <span>{draftSaving ? "جاري الحفظ..." : "حفظ كمسودة"}</span>
              </button>
            )}

            {currentStepIdx < wizardSteps.length - 1 ? (
              <button
                type="button"
                disabled={apiBusy}
                onClick={handleNext}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-md bg-[#1B8354] hover:bg-[#146C43] text-white text-sm font-bold disabled:opacity-60 transition cursor-pointer"
              >
                <span>{apiBusy ? "جاري التحقق عبر API..." : "التالي"}</span>
                <ArrowLeft className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting || (isPaymentStepActive && feeLoading)}
                onClick={handleSubmit}
                className="inline-flex items-center gap-2 px-7 py-2.5 rounded-md bg-[#1B8354] hover:bg-[#146C43] text-white text-sm font-bold shadow-sm disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : isPaymentStepActive ? (
                  <CreditCard className="w-4 h-4" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                <span>
                  {submitting
                    ? isPaymentStepActive
                      ? "جاري السداد وإرسال الطلب..."
                      : "جاري الإرسال والتنفيذ..."
                    : isPaymentStepActive
                      ? `سداد (${mergedPayAmount.toLocaleString("en-US")} ر.س) وإرسال الطلب`
                      : isResubmitMode
                        ? "إعادة إرسال الطلب"
                        : "إرسال الطلب"}
                </span>
              </button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

function ReadOnlyField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <label className="block text-xs font-medium text-slate-600 mb-1.5">{label}</label>
      <input
        type="text"
        readOnly
        value={value}
        className="w-full px-3 py-2.5 rounded-md bg-[#F7F8FA] border border-slate-200 text-xs font-semibold text-slate-700"
      />
    </div>
  );
}

function DynamicFieldInput({
  field,
  value,
  formData,
  session,
  disabled = false,
  onChange,
}: {
  field: FormField;
  value: unknown;
  formData: Record<string, unknown>;
  session: NafathSession;
  disabled?: boolean;
  onChange: (val: unknown) => void;
}) {
  const safeOnChange = disabled ? () => {} : onChange;
  const colClass = `${
    field.colSpan === 3
      ? "sm:col-span-3"
      : field.colSpan === 2
        ? "sm:col-span-2"
        : "sm:col-span-1"
  }${disabled ? " opacity-65 pointer-events-none select-none" : ""}`;

  if (field.type === "map") {
    return (
      <div className={`sm:col-span-3${disabled ? " opacity-65 pointer-events-none select-none" : ""}`}>
        <MapPickerField
          label={field.label}
          required={field.required}
          allowMultiple={Boolean(field.allowMultipleCoords)}
          value={value}
          onChange={safeOnChange}
        />
      </div>
    );
  }

  if (field.type === "dynamic_select") {
    return (
      <div className={colClass}>
        <DynamicSelectField
          field={field}
          value={value}
          formData={formData}
          session={session}
          onChange={onChange}
        />
      </div>
    );
  }

  if (field.type === "integration_display") {
    return (
      <div className={colClass}>
        <IntegrationDisplayField
          field={field}
          value={value}
          formData={formData}
          session={session}
          onChange={onChange}
        />
      </div>
    );
  }

  if (field.type === "checkbox") {
    return (
      <div className={`${colClass} pt-2`}>
        <label className="inline-flex items-center gap-2.5 cursor-pointer text-xs font-semibold text-slate-800">
          <input
            type="checkbox"
            checked={Boolean(value)}
            onChange={(e) => onChange(e.target.checked)}
            className="w-4 h-4 accent-[#1B8354] rounded"
          />
          <span>
            {field.label} {field.required && <span className="text-rose-500">*</span>}
          </span>
        </label>
      </div>
    );
  }

  if (field.type === "file") {
    const fileName = typeof value === "string" ? value : "";
    return (
      <div className={`${colClass} p-4 rounded-lg border border-slate-200 bg-white space-y-2.5`}>
        <label className="block text-xs font-bold text-slate-800">
          {field.required && <span className="text-rose-500 ml-1">*</span>}
          {field.label}
        </label>
        {field.helperText && <p className="text-[11px] text-slate-500">{field.helperText}</p>}

        {fileName ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between px-3 py-2 rounded-md bg-slate-50 border border-slate-200 text-xs">
              <div className="flex items-center gap-2 font-medium text-slate-700">
                <CheckCircle2 className="w-4 h-4 text-[#1B8354]" />
                <span>{fileName}</span>
              </div>
              <button
                type="button"
                onClick={() => onChange("")}
                className="text-slate-400 hover:text-rose-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded bg-[#1B8354] text-white text-[11px] font-semibold">
                <Eye className="w-3 h-3" />
                تم الإرفاق
              </span>
            </div>
          </div>
        ) : (
          <label className="flex items-center justify-center gap-2 px-4 py-4 rounded-md border border-dashed border-slate-300 hover:border-[#1B8354] bg-slate-50/70 cursor-pointer text-xs text-slate-600 transition">
            <Upload className="w-4 h-4 text-[#1B8354]" />
            <span>اضغط لاختيار ملف (PDF / صورة)</span>
            <input
              type="file"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onChange(f.name);
              }}
            />
          </label>
        )}
      </div>
    );
  }

  const htmlInputType =
    field.type === "number"
      ? "number"
      : field.type === "date"
        ? "date"
        : field.type === "time"
          ? "time"
          : field.type === "datetime"
            ? "datetime-local"
            : "text";

  return (
    <div className={colClass}>
      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
        {field.required && <span className="text-rose-500 ml-1">*</span>}
        {field.label}
      </label>

      {field.type === "select" ? (
        <select
          value={String(value || "")}
          onChange={(e) => onChange(e.target.value)}
          className="w-full px-3 py-2.5 rounded-md border border-slate-300 bg-white text-xs text-slate-800 focus:outline-none focus:border-[#1B8354] focus:ring-2 focus:ring-[#1B8354]/15"
        >
          <option value="">اختر...</option>
          {(field.options || []).map((opt, idx) => (
            <option key={idx} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      ) : field.type === "textarea" ? (
        <textarea
          rows={3}
          value={String(value || "")}
          onChange={(e) => onChange(e.target.value)}
          placeholder={field.placeholder || ""}
          className="w-full px-3 py-2.5 rounded-md border border-slate-300 bg-white text-xs text-slate-800 focus:outline-none focus:border-[#1B8354] focus:ring-2 focus:ring-[#1B8354]/15"
        />
      ) : (
        <>
          <input
            type={htmlInputType}
            maxLength={
              field.type === "text"
                ? Math.min(Math.max(Number(field.maxLength) || 255, 1), 255)
                : undefined
            }
            value={String(value || "")}
            onChange={(e) => onChange(e.target.value)}
            placeholder={
              field.placeholder ||
              (field.type === "text" && field.validationPreset
                ? TEXT_VALIDATION_PRESETS.find((p) => p.key === field.validationPreset)?.example ||
                  ""
                : "")
            }
            className="w-full px-3 py-2.5 rounded-md border border-slate-300 bg-white text-xs text-slate-800 focus:outline-none focus:border-[#1B8354] focus:ring-2 focus:ring-[#1B8354]/15"
          />
          {field.type === "text" && (
            <div className="mt-1 flex items-center justify-between text-[10px] text-slate-400">
              <span>
                {field.validationPreset && field.validationPreset !== "NONE"
                  ? TEXT_VALIDATION_PRESETS.find((p) => p.key === field.validationPreset)?.label
                  : ""}
              </span>
              <span className="font-mono">
                {String(value || "").length} /{" "}
                {Math.min(Math.max(Number(field.maxLength) || 255, 1), 255)}
              </span>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function DynamicSelectField({
  field,
  value,
  formData,
  session,
  onChange,
}: {
  field: FormField;
  value: unknown;
  formData: Record<string, unknown>;
  session: NafathSession;
  onChange: (val: unknown) => void;
}) {
  const [options, setOptions] = useState<Array<{ value: string; label: string }>>([]);
  const [loading, setLoading] = useState(false);

  const parentValue = field.dependsOnFieldKey
    ? String(formData[field.dependsOnFieldKey] || "")
    : "";
  const waitingForParent = Boolean(field.dependsOnFieldKey && !parentValue);

  useEffect(() => {
    if (waitingForParent) {
      setOptions([]);
      if (value) onChange("");
      return;
    }

    let cancelled = false;
    async function loadOptions() {
      setLoading(true);
      try {
        if ((field.dynamicSourceType || "LOOKUP") === "LOOKUP") {
          const params = new URLSearchParams({
            category: field.lookupCategory || "regions",
          });
          if (parentValue) params.set("parent", parentValue);
          const res = await fetch(`/api/lookups?${params.toString()}`);
          const data = (await res.json()) as Array<{ code: string; label: string }>;
          if (!cancelled && Array.isArray(data)) {
            const mapped = data.map((item) => ({ value: item.label, label: item.label }));
            setOptions(mapped);
            if (value && !mapped.some((o) => o.value === String(value))) {
              onChange("");
            }
          }
        } else {
          const res = await fetch("/api/integrations/resolve", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              connectorId: field.integrationConnectorId,
              endpointPath: field.integrationEndpoint || "/api/mock-wso2/suppliers",
              responsePath: field.integrationResponsePath || "data.items",
              applicant: session,
              formData,
              parentValue,
            }),
          });
          const data = (await res.json()) as { ok: boolean; value: unknown };
          if (!cancelled && Array.isArray(data.value)) {
            const mapped = data.value.map((item: unknown) => {
              if (typeof item === "string") return { value: item, label: item };
              const obj = item as { label?: string; name?: string; code?: string };
              const lbl = obj.label || obj.name || obj.code || String(item);
              return { value: lbl, label: lbl };
            });
            setOptions(mapped);
            if (value && !mapped.some((o) => o.value === String(value))) {
              onChange("");
            }
          }
        }
      } catch {
        if (!cancelled) setOptions([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadOptions();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    field.dynamicSourceType,
    field.lookupCategory,
    field.integrationEndpoint,
    field.integrationResponsePath,
    parentValue,
    waitingForParent,
  ]);

  return (
    <div>
      <label className="block text-xs font-semibold text-slate-700 mb-1.5 flex items-center justify-between">
        <span>
          {field.required && <span className="text-rose-500 ml-1">*</span>}
          {field.label}
        </span>
        {loading && <Loader2 className="w-3.5 h-3.5 text-[#1B8354] animate-spin" />}
      </label>
      <select
        disabled={waitingForParent || loading}
        value={String(value || "")}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-3 py-2.5 rounded-md border border-slate-300 bg-white text-xs text-slate-800 focus:outline-none focus:border-[#1B8354] focus:ring-2 focus:ring-[#1B8354]/15 disabled:bg-slate-100 disabled:text-slate-400"
      >
        <option value="">
          {waitingForParent
            ? "اختر الحقل المرتبط أولاً..."
            : loading
              ? "جاري تحميل القائمة..."
              : "اختر..."}
        </option>
        {options.map((opt, idx) => (
          <option key={idx} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}

function IntegrationDisplayField({
  field,
  value,
  formData,
  session,
  onChange,
}: {
  field: FormField;
  value: unknown;
  formData: Record<string, unknown>;
  session: NafathSession;
  onChange: (val: unknown) => void;
}) {
  const isSso = field.readonlySourceType === "SSO";
  const [loading, setLoading] = useState(false);
  const triggerVal = field.integrationTriggerFieldKey
    ? String(formData[field.integrationTriggerFieldKey] || "")
    : "__AUTO__";

  const ssoKey = field.ssoMapping || "fullName";
  const ssoDisplayValue =
    ssoKey === "accountType"
      ? BENEFICIARY_LABELS[session.accountType]
      : String((session as unknown as Record<string, unknown>)[ssoKey] || "—");

  useEffect(() => {
    if (isSso) {
      if (String(value || "") !== ssoDisplayValue) {
        onChange(ssoDisplayValue);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSso, ssoDisplayValue]);

  const fetchIntegration = async () => {
    if (isSso) return;
    setLoading(true);
    try {
      const res = await fetch("/api/integrations/resolve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          connectorId: field.integrationConnectorId,
          endpointPath: field.integrationEndpoint || "/api/mock-wso2/cr-verify",
          responsePath: field.integrationResponsePath || "data.crStatus",
          applicant: session,
          formData,
          parentValue: triggerVal === "__AUTO__" ? "" : triggerVal,
        }),
      });
      const data = (await res.json()) as { ok: boolean; value: unknown };
      if (data.ok && data.value !== null && data.value !== undefined) {
        const strVal =
          typeof data.value === "object" ? JSON.stringify(data.value) : String(data.value);
        onChange(strVal);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isSso) return;
    if (field.integrationTriggerFieldKey && !triggerVal) return;
    fetchIntegration();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSso, triggerVal, field.integrationEndpoint, field.integrationResponsePath]);

  if (isSso) {
    return (
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#1B8354]" />
            <span>{field.label}</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#E6F4EC] text-[#1B8354] font-bold">
              نفاذ SSO
            </span>
          </label>
        </div>
        <div className="w-full px-3 py-2.5 rounded-md bg-[#F7FAF8] border border-emerald-200 text-xs font-bold text-slate-800 min-h-[38px] flex items-center">
          {ssoDisplayValue}
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
          <Cpu className="w-3.5 h-3.5 text-indigo-600" />
          <span>{field.label}</span>
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 font-bold">
            تكامل WSO2
          </span>
        </label>
        <button
          type="button"
          disabled={loading}
          onClick={fetchIntegration}
          className="inline-flex items-center gap-1 text-[11px] text-[#1B8354] hover:underline font-semibold cursor-pointer"
        >
          <RefreshCw className={`w-3 h-3 ${loading ? "animate-spin" : ""}`} />
          <span>تحديث</span>
        </button>
      </div>
      <div className="w-full px-3 py-2.5 rounded-md bg-[#F4F6FA] border border-indigo-200 text-xs font-bold text-slate-800 flex items-center justify-between min-h-[38px]">
        {loading ? (
          <span className="text-indigo-600 flex items-center gap-1.5 font-medium">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            جاري جلب النتيجة من WSO2...
          </span>
        ) : (
          <span>{value ? String(value) : "بانتظار نتيجة التكامل..."}</span>
        )}
      </div>
    </div>
  );
}

function RepeatableSectionCard({
  section,
  rows,
  session,
  onChangeRows,
}: {
  section: FormSection;
  rows: Array<Record<string, unknown>>;
  session: NafathSession;
  onChangeRows: (nextRows: Array<Record<string, unknown>>) => void;
}) {
  const [draft, setDraft] = useState<Record<string, unknown>>({});
  const [rowError, setRowError] = useState<string | null>(null);
  const visibleFields = section.fields.filter((f) => !f.hidden);

  const handleAddRow = () => {
    setRowError(null);
    for (const f of visibleFields) {
      const val = draft[f.key];
      if (f.required) {
        if (f.type === "map") {
          const isValidMap = f.allowMultipleCoords
            ? Array.isArray(val) && val.length > 0
            : Boolean(
                val &&
                  typeof val === "object" &&
                  typeof (val as { lat?: unknown }).lat === "number" &&
                  typeof (val as { lng?: unknown }).lng === "number"
              );
          if (!isValidMap) {
            setRowError(`يرجى تحديد موقع على الخريطة للحقل "${f.label}" قبل الإضافة للجدول.`);
            return;
          }
        } else if (val === undefined || val === null || (typeof val === "string" && val.trim() === "")) {
          setRowError(`يرجى تعبئة الحقل الإلزامي "${f.label}" قبل الإضافة للجدول.`);
          return;
        }
      }
      if (f.type === "text" && typeof val === "string" && val.length > 0) {
        const regexErr = validateTextFieldValue(val, f);
        if (regexErr) {
          setRowError(regexErr);
          return;
        }
      }
      if (f.preventDuplicate) {
        const hasVal =
          val !== undefined &&
          val !== null &&
          (typeof val !== "string" || val.trim() !== "") &&
          (!Array.isArray(val) || val.length > 0);
        if (hasVal) {
          const normalize = (v: unknown): string => {
            if (v === undefined || v === null) return "";
            if (typeof v === "string") return v.trim().toLowerCase();
            if (typeof v === "number" || typeof v === "boolean") {
              return String(v).trim().toLowerCase();
            }
            return JSON.stringify(v);
          };
          const currentNorm = normalize(val);
          const isDuplicate = rows.some((r) => normalize(r[f.key]) === currentNorm);
          if (isDuplicate) {
            setRowError(
              `القيمة المدخلة في حقل "${f.label}" مكررة وموجودة مسبقاً في الجدول، يرجى إدخال قيمة مختلفة.`
            );
            return;
          }
        }
      }
    }
    onChangeRows([...rows, { ...draft }]);
    setDraft({});
  };

  const handleRemoveRow = (index: number) => {
    onChangeRows(rows.filter((_, i) => i !== index));
  };

  return (
    <div className="space-y-4">
      {/* Entry Card */}
      <div className="p-4 rounded-xl bg-[#FAFCFB] border border-slate-200 space-y-4">
        {rowError && (
          <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{rowError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {visibleFields.map((field) => (
            <DynamicFieldInput
              key={field.id}
              field={field}
              value={draft[field.key] ?? ""}
              formData={draft}
              session={session}
              onChange={(val) => {
                setDraft((prev) => ({ ...prev, [field.key]: val }));
                setRowError(null);
              }}
            />
          ))}
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={handleAddRow}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-md bg-[#1B8354] hover:bg-[#146C43] text-white text-xs font-bold transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{section.addButtonLabel || `إضافة إلى ${section.title}`}</span>
          </button>
        </div>
      </div>

      {/* Live Table of Added Rows */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-4 py-2.5 bg-[#F4F6F5] border-b border-slate-200 flex items-center justify-between text-xs">
          <span className="font-bold text-slate-800">السجلات المضافة ({section.title})</span>
          <span className="px-2.5 py-0.5 rounded-full bg-[#E6F4EC] text-[#1B8354] font-bold">
            {rows.length} سجل
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-2.5 px-3 font-bold">#</th>
                {visibleFields.map((fld) => (
                  <th key={fld.id} className="py-2.5 px-3 font-bold">
                    {fld.label}
                  </th>
                ))}
                <th className="py-2.5 px-3 font-bold text-left">حذف</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={visibleFields.length + 2}
                    className="py-6 text-center text-slate-400"
                  >
                    لم يتم إضافة أي سجل بعد. قم بتعبئة الحقول أعلاه واضغط على زر الإضافة.
                  </td>
                </tr>
              ) : (
                rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3 font-mono font-bold text-slate-500">{idx + 1}</td>
                    {visibleFields.map((fld) => {
                      const val = row[fld.key];
                      if (fld.type === "map") {
                        return (
                          <td key={fld.id} className="py-2.5 px-3 font-semibold text-slate-900">
                            <MapValueDisplay value={val} />
                          </td>
                        );
                      }
                      const display =
                        fld.type === "checkbox"
                          ? val
                            ? "نعم"
                            : "لا"
                          : val !== undefined && val !== ""
                            ? String(val)
                            : "—";
                      return (
                        <td key={fld.id} className="py-2.5 px-3 font-semibold text-slate-900">
                          {display}
                        </td>
                      );
                    })}
                    <td className="py-2.5 px-3 text-left">
                      <button
                        type="button"
                        onClick={() => handleRemoveRow(idx)}
                        className="p-1 text-rose-500 hover:bg-rose-50 rounded cursor-pointer"
                        title="حذف السجل"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}


