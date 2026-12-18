"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BellRing,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Coins,
  Cpu,
  CreditCard,
  Database,
  ExternalLink,
  EyeOff,
  FileCheck2,
  FileText,
  GitBranch,
  Globe,
  HeartHandshake,
  History,
  Landmark,
  Layers,
  LayoutGrid,
  Lock,
  MapPin,
  Maximize2,
  Minimize2,
  Plane,
  Play,
  Plug,
  Plus,
  QrCode,
  RefreshCw,
  Rocket,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  User,
  UserCheck,
  Users,
  X,
  XCircle,
  Zap,
} from "lucide-react";
import {
  MewaOfficialEmblem,
  NaamaOfficialLogo,
} from "@/components/NaamaBrandMarks";
import {
  WorkflowVisualFlowchart,
  type FlowchartStage,
} from "@/components/WorkflowVisualFlowchart";

interface SlideMeta {
  num: string;
  shortTitle: string;
  badge: string;
  headline: string;
}

const SLIDES: SlideMeta[] = [
  {
    num: "01",
    shortTitle: "الرؤية والأثر التنفيذي",
    badge: "الملخص الاستراتيجي للإدارة العليا",
    headline: "من أشهر التطوير البرمجي... إلى دقائق من الإعداد الذكي بهوية نما الموحدة",
  },
  {
    num: "02",
    shortTitle: "مصنع بناء الخدمة",
    badge: "محاكاة حية لبناء خدمة بدون كود",
    headline: "كيف تُبنى وتُنشر خدمة إلكترونية متكاملة في 4 خطوات فقط؟",
  },
  {
    num: "03",
    shortTitle: "الفئات الـ 5 والقواعد العامة",
    badge: "محرك الأهلية المسبقة وتكامل الجهات",
    headline: "ضبط ديناميكي لفئات المستفيدين الخمس ومكتبة القواعد العامة والأهلية",
  },
  {
    num: "04",
    shortTitle: "النماذج والمحرر المتقدم",
    badge: "ذكاء الشاشة وحماية البيانات التاريخية",
    headline: "12 نوع حقل، قواعد أعمال وتكاملات لحظية، وحماية صارمة للبيانات المدخلة",
  },
  {
    num: "05",
    shortTitle: "مسار العمل والصلاحيات",
    badge: "مخطط هندسي تفاعلي وصلاحيات دقيقة",
    headline: "محرك مسار عمل ديناميكي يدعم الصلاحية على المرحلة أو على الإجراء (الزر)",
  },
  {
    num: "06",
    shortTitle: "حالات المستفيد والشهادة",
    badge: "عزل الإجراءات الداخلية والتصاريح الموثقة",
    headline: "5 حالات خارجية موحدة، سداد إلكتروني، وشهادات رسمية بـ PDF و QR Code",
  },
  {
    num: "07",
    shortTitle: "الحوكمة والانتقال للنظام",
    badge: "التدقيق والتكامل والانطلاق المباشر",
    headline: "حوكمة متكاملة عبر سجل التدقيق وبوابة WSO2 — والانتقال الحي للمنظومة",
  },
];

/* Custom Circular Persona Illustrations matching the official Naama 5-Beneficiary Cards */
function PersonaIllustration({ type }: { type: string }) {
  if (type === "INDIVIDUAL") {
    return (
      <svg viewBox="0 0 64 64" className="w-14 h-14">
        <circle cx="32" cy="32" r="28" fill="#0B5D3B" stroke="#D1E7DD" strokeWidth="2.5" />
        {/* Saudi Shemagh / Thobe stylized silhouette */}
        <path d="M18 54C19 44 25 40 32 40C39 40 45 44 46 54" fill="#FFFFFF" />
        <path d="M22 25C22 18 26 15 32 15C38 15 42 18 42 25L45 42H19L22 25Z" fill="#F8FAFC" />
        <rect x="23.5" y="16.5" width="17" height="3.2" rx="1.6" fill="#182A36" />
        <circle cx="32" cy="27" r="7" fill="#F3C6A5" />
        <path d="M29 30.5C30 31.8 34 31.8 35 30.5" stroke="#182A36" strokeWidth="1.5" strokeLinecap="round" fill="none" />
      </svg>
    );
  }
  if (type === "BUSINESS") {
    return (
      <svg viewBox="0 0 64 64" className="w-14 h-14">
        <circle cx="32" cy="32" r="28" fill="#0B5D3B" stroke="#D1E7DD" strokeWidth="2.5" />
        {/* Kingdom Tower stylized corporate icon */}
        <path d="M25 53V18L29 13V22C29 25 35 25 35 22V13L39 18V53H25Z" fill="#E2E8F0" />
        <path d="M28 29H36V53H28V29Z" fill="#94A3B8" opacity="0.45" />
        <circle cx="19" cy="34" r="3" fill="#FFFFFF" opacity="0.85" />
        <circle cx="46" cy="27" r="3.5" fill="#FFFFFF" opacity="0.85" />
      </svg>
    );
  }
  if (type === "GOVERNMENT") {
    return (
      <svg viewBox="0 0 64 64" className="w-14 h-14">
        <circle cx="32" cy="32" r="28" fill="#0B5D3B" stroke="#D1E7DD" strokeWidth="2.5" />
        {/* Palm & Crossed Swords */}
        <path d="M32 18V33" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" />
        <path
          d="M32 20C28 15 21 16 19 19M32 20C36 15 43 16 45 19M32 23C27 20 22 22 20 25M32 23C37 20 42 22 44 25"
          stroke="#FFFFFF"
          strokeWidth="2.1"
          strokeLinecap="round"
          fill="none"
        />
        <path d="M18 46L44 35M46 46L20 35" stroke="#E2E8F0" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    );
  }
  if (type === "VISITOR") {
    return (
      <svg viewBox="0 0 64 64" className="w-14 h-14">
        <circle cx="32" cy="32" r="28" fill="#0B5D3B" stroke="#D1E7DD" strokeWidth="2.5" />
        <path d="M18 54C20 44 25 41 32 41C39 41 44 44 46 54" fill="#F1F5F9" />
        <path d="M31 41L33 41L34 53H30L31 41Z" fill="#1B8354" />
        <circle cx="32" cy="26" r="8" fill="#F3C6A5" />
        <path d="M24 23C24 17 28 15 32 15C37 15 40 18 40 23C37 20 27 20 24 23Z" fill="#1E293B" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 64" className="w-14 h-14">
      <circle cx="32" cy="32" r="28" fill="#0B5D3B" stroke="#D1E7DD" strokeWidth="2.5" />
      {/* Voluntary / Hands holding globe */}
      <circle cx="32" cy="27" r="11" fill="#A7F3D0" />
      <path d="M25 23C28 21 31 24 34 22C37 20 39 24 38 28C36 31 30 32 26 29Z" fill="#1B8354" />
      <path d="M18 35C18 43 24 47 29 48V42C25 40 22 37 21 33Z" fill="#F3C6A5" />
      <path d="M46 35C46 43 40 47 35 48V42C39 40 42 37 43 33Z" fill="#F3C6A5" />
    </svg>
  );
}

const INITIAL_DEMO_STAGES: FlowchartStage[] = [
  {
    id: "st-1",
    order: 1,
    code: "SubmittedNew",
    nameAr: "طلب جديد",
    actorType: "EMPLOYEE_GROUP",
    isStart: true,
    isEnd: false,
    beneficiaryStatus: "UNDER_REVIEW",
    actors: [{ group: { nameAr: "بانتظار المراجعة" } }],
    transitions: [
      {
        id: "tr-1",
        actionCode: "APPROVE",
        actionNameAr: "إحالة للتدقيق",
        actionColor: "green",
        toStageCode: "InitialReview",
        isActive: true,
      },
    ],
  },
  {
    id: "st-2",
    order: 2,
    code: "InitialReview",
    nameAr: "تحت المراجعة الأولية",
    actorType: "EMPLOYEE_GROUP",
    isStart: false,
    isEnd: false,
    beneficiaryStatus: "UNDER_REVIEW",
    actors: [{ group: { nameAr: "فريق التدقيق الأولي" } }],
    transitions: [
      {
        id: "tr-2",
        actionCode: "APPROVE",
        actionNameAr: "إحالة للفحص الفني",
        actionColor: "green",
        toStageCode: "TechnicalProcessing",
        isActive: true,
      },
      {
        id: "tr-2r",
        actionCode: "RETURN",
        actionNameAr: "إرجاع للاستكمال",
        actionColor: "amber",
        toStageCode: "ReturnedForUpdate",
        isActive: true,
      },
    ],
  },
  {
    id: "st-3",
    order: 3,
    code: "TechnicalProcessing",
    nameAr: "المعالجة الفنية والزيارة",
    actorType: "EMPLOYEE_GROUP",
    isStart: false,
    isEnd: false,
    beneficiaryStatus: "UNDER_REVIEW",
    actors: [{ group: { nameAr: "اللجنة الفنية + المدير" } }],
    transitions: [
      {
        id: "tr-3a",
        actionCode: "APPROVE",
        actionNameAr: "اعتماد نهائي",
        actionColor: "green",
        toStageCode: "ApprovedCompleted",
        isActive: true,
      },
      {
        id: "tr-3r",
        actionCode: "RETURN",
        actionNameAr: "طلب استكمال",
        actionColor: "amber",
        toStageCode: "ReturnedForUpdate",
        isActive: true,
      },
      {
        id: "tr-3h",
        actionCode: "HOLD",
        actionNameAr: "تعليق مؤقت",
        actionColor: "slate",
        toStageCode: "TemporarilyOnHold",
        isActive: true,
      },
      {
        id: "tr-3x",
        actionCode: "REJECT",
        actionNameAr: "رفض الطلب",
        actionColor: "red",
        toStageCode: "RejectedFinal",
        isActive: true,
      },
    ],
  },
  {
    id: "st-4",
    order: 4,
    code: "ReturnedForUpdate",
    nameAr: "معاد لمقدم الطلب",
    actorType: "BENEFICIARY",
    isStart: false,
    isEnd: false,
    beneficiaryStatus: "RETURNED_TO_BENEFICIARY",
    transitions: [
      {
        id: "tr-4b",
        actionCode: "APPROVE",
        actionNameAr: "إعادة للمعالجة",
        actionColor: "indigo",
        toStageCode: "TechnicalProcessing",
        isActive: true,
      },
    ],
  },
  {
    id: "st-5",
    order: 5,
    code: "TemporarilyOnHold",
    nameAr: "معلق مؤقتاً",
    actorType: "EMPLOYEE_GROUP",
    isStart: false,
    isEnd: false,
    beneficiaryStatus: "UNDER_REVIEW",
    actors: [{ group: { nameAr: "موظفو الإدارة" } }],
    transitions: [],
  },
  {
    id: "st-6",
    order: 6,
    code: "ApprovedCompleted",
    nameAr: "مقبول ومكتمل",
    actorType: "EMPLOYEE_GROUP",
    isStart: false,
    isEnd: true,
    beneficiaryStatus: "COMPLETED",
    actors: [{ group: { nameAr: "اعتماد وإصدار شهادة" } }],
    transitions: [],
  },
  {
    id: "st-7",
    order: 7,
    code: "RejectedFinal",
    nameAr: "مرفوض",
    actorType: "EMPLOYEE_GROUP",
    isStart: false,
    isEnd: true,
    beneficiaryStatus: "COMPLETED",
    actors: [{ group: { nameAr: "إغلاق بالرفض" } }],
    transitions: [],
  },
];

export default function ExecutivePresentationPage() {
  const [slideIdx, setSlideIdx] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [overviewOpen, setOverviewOpen] = useState(false);

  // Live metrics from actual database
  const [liveStats, setLiveStats] = useState({
    systems: 7,
    services: 6,
    workflows: 2,
    rules: 8,
  });

  // Slide 1: Before vs After mode
  const [compareMode, setCompareMode] = useState<"NAAMA" | "TRADITIONAL">("NAAMA");

  // Slide 2: 60-Second Service Factory interactive builder
  const [blueprintIdx, setBlueprintIdx] = useState(0);
  const [builderCert, setBuilderCert] = useState(true);
  const [builderIsic, setBuilderIsic] = useState(true);
  const [builderMap, setBuilderMap] = useState(true);
  const [builderFee, setBuilderFee] = useState("250 ريال (سداد)");

  // Slide 3: 5 Beneficiary Types & Live Eligibility Simulator
  const [activePersona, setActivePersona] = useState<
    "INDIVIDUAL" | "BUSINESS" | "GOVERNMENT" | "VISITOR" | "VOLUNTARY"
  >("BUSINESS");
  const [eligCase, setEligCase] = useState<"PASS" | "FAIL_ISIC" | "FAIL_AGE">("PASS");

  // Slide 4: Smart Form & Data Protection Sandbox
  const [deedType, setDeedType] = useState<"صك ملكية إلكتروني" | "عقد إيجار موثق" | "صك حصر ورثة">(
    "صك ملكية إلكتروني"
  );
  const [deedVerified, setDeedVerified] = useState(true);
  const [livestockRows, setLivestockRows] = useState([
    { type: "إبل محلية", count: 45 },
    { type: "أغنام نعيمي", count: 120 },
  ]);
  const [newAnimalType, setNewAnimalType] = useState("أبقار حلوب");
  const [newAnimalCount, setNewAnimalCount] = useState(30);
  const [dupAlert, setDupAlert] = useState<string | null>(null);
  const [fieldDeleteAlert, setFieldDeleteAlert] = useState(false);
  const [legacyFieldActive, setLegacyFieldActive] = useState(true);

  // Slide 5: Real 3-Lane Flowchart + Stage vs Action Permissions
  const [demoStages, setDemoStages] = useState<FlowchartStage[]>(INITIAL_DEMO_STAGES);
  const [selectedStageId, setSelectedStageId] = useState("st-3");
  const [paymentBranchAdded, setPaymentBranchAdded] = useState(false);
  const [activeRole, setActiveRole] = useState<"REVIEWER" | "MANAGER">("REVIEWER");

  // Slide 6: 5 External Beneficiary Statuses & Certificate
  const [extStatus, setExtStatus] = useState<
    "DRAFT" | "UNDER_REVIEW" | "RETURNED" | "PAYMENT" | "COMPLETED"
  >("COMPLETED");

  useEffect(() => {
    Promise.all([
      fetch("/api/systems").then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch("/api/services").then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch("/api/workflows").then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch("/api/general-rules").then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ]).then(([sys, srv, wf, rl]) => {
      setLiveStats({
        systems: Array.isArray(sys) && sys.length > 0 ? sys.length : 7,
        services: Array.isArray(srv) && srv.length > 0 ? srv.length : 6,
        workflows: Array.isArray(wf?.workflows) && wf.workflows.length > 0 ? wf.workflows.length : 2,
        rules: Array.isArray(rl) && rl.length > 0 ? rl.length : 8,
      });
    });
  }, []);

  const goSlide = useCallback((next: number) => {
    setSlideIdx(Math.max(0, Math.min(SLIDES.length - 1, next)));
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOverviewOpen(false);
      if (e.key === "ArrowLeft") goSlide(slideIdx + 1);
      if (e.key === "ArrowRight") goSlide(slideIdx - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goSlide, slideIdx]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.();
      setIsFullscreen(true);
    } else {
      document.exitFullscreen?.();
      setIsFullscreen(false);
    }
  };

  const toggleLivePaymentBranch = () => {
    if (!paymentBranchAdded) {
      const paymentStage: FlowchartStage = {
        id: "st-8",
        order: 8,
        code: "AwaitingPayment",
        nameAr: "بانتظار سداد الرسوم",
        actorType: "BENEFICIARY",
        isStart: false,
        isEnd: false,
        beneficiaryStatus: "AWAITING_PAYMENT",
        transitions: [
          {
            id: "tr-8b",
            actionCode: "APPROVE",
            actionNameAr: "تم السداد (سداد)",
            actionColor: "green",
            toStageCode: "ApprovedCompleted",
            isActive: true,
          },
        ],
      };
      setDemoStages((prev) => [
        ...prev.map((s) =>
          s.code === "TechnicalProcessing"
            ? {
                ...s,
                transitions: [
                  ...(s.transitions || []),
                  {
                    id: "tr-3pay",
                    actionCode: "TRANSFER",
                    actionNameAr: "إحالة لسداد الرسوم",
                    actionColor: "indigo",
                    toStageCode: "AwaitingPayment",
                    isActive: true,
                  },
                ],
              }
            : s
        ),
        paymentStage,
      ]);
      setPaymentBranchAdded(true);
      setSelectedStageId("st-8");
    } else {
      setDemoStages(INITIAL_DEMO_STAGES);
      setPaymentBranchAdded(false);
      setSelectedStageId("st-3");
    }
  };

  const handleAddLivestock = () => {
    if (livestockRows.some((r) => r.type === newAnimalType)) {
      setDupAlert(`منع التكرار النشط: الصنف «${newAnimalType}» مضاف مسبقاً في الجدول!`);
      return;
    }
    setDupAlert(null);
    setLivestockRows((prev) => [...prev, { type: newAnimalType, count: newAnimalCount }]);
  };

  const blueprints = useMemo(
    () => [
      {
        name: "إصدار ترخيص تشغيل منحل تجاري",
        system: "نظام أنعام • التراخيص التشغيلية",
        code: "ANAAM-BEE-104",
        sla: "3 أيام عمل",
        personas: ["أفراد", "قطاع أعمال", "الجمعيات التطوعية"],
        desc: "خدمة إلكترونية تتيح للمربين ومنشآت الإنتاج الحيواني إصدار ترخيص منحل تجاري بعد التحقق الآلي من السجل الزراعي وإحداثيات الموقع.",
      },
      {
        name: "تصريح حفر بئر أنبوبي بمزرعة قائمة",
        system: "نظام المياه • رخص مصادر المياه الجوفية",
        code: "WTR-WELL-209",
        sla: "5 أيام عمل",
        personas: ["أفراد", "قطاع أعمال", "جهات حكومية"],
        desc: "إصدار تصريح حفر بئر بعد التحقق الفوري من صك الملكية عبر وزارة العدل ومطابقة الطبقة المائية والزيارة الميدانية.",
      },
      {
        name: "تقديم بلاغ تعدٍ بيئي ومباشرة ميدانية",
        system: "النظام العام • البلاغات والرقابة الميدانية",
        code: "GEN-RPT-005",
        sla: "24 ساعة",
        personas: ["أفراد", "زوار المملكة", "الجمعيات التطوعية"],
        desc: "استقبال البلاغات الموثقة بالإحداثيات وتوجيهها تلقائياً لفريق التفتيش الميداني مع جدولة الزيارة وتوثيق محضر الضبط.",
      },
    ],
    []
  );

  const curSlide = SLIDES[slideIdx];
  const curBp = blueprints[blueprintIdx];

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-800">
      {/* 1. Official Saudi DGA Top Verification Strip (Exact Naama Identity) */}
      <div className="bg-[#F4F6F5] border-b border-slate-200/80 text-xs text-slate-600 shrink-0">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 h-8 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center justify-center w-5 h-3.5 rounded-[2px] bg-[#006C35] text-[8px] text-white font-bold">
              SA
            </span>
            <span>موقع حكومي مسجل لدى هيئة الحكومة الرقمية — العرض التنفيذي لمنظومة نما دينامكس</span>
          </div>
          <div className="hidden sm:flex items-center gap-4 text-[11px] font-semibold text-slate-500">
            <span>استخدم أسهم لوحة المفاتيح (← / →) للتنقل</span>
            <span className="text-slate-300">|</span>
            <Link href="/" className="text-[#1B8354] hover:underline font-bold">
              بوابة المستفيد الحية ↗
            </Link>
            <Link href="/admin" className="text-[#0B4F32] hover:underline font-bold">
              بوابة الأدمن والاستوديو ↗
            </Link>
          </div>
        </div>
      </div>

      {/* 2. Official Naama + MEWA Executive Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40 shadow-2xs shrink-0">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-4">
          {/* Right: Official Logos Lockup */}
          <div className="flex items-center gap-4">
            <NaamaOfficialLogo size="md" />
            <div className="h-8 w-px bg-slate-200 hidden sm:block" />
            <div className="hidden sm:block">
              <MewaOfficialEmblem />
            </div>
            <span className="hidden xl:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E6F4EC] text-[#146C43] text-xs font-extrabold border border-emerald-200">
              <Sparkles className="w-3.5 h-3.5 text-[#1B8354]" />
              العرض التفاعلي للإدارة العليا
            </span>
          </div>

          {/* Left: Presentation Controls + Live Launch */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setOverviewOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:border-[#1B8354] text-xs font-bold text-slate-700 cursor-pointer transition"
            >
              <LayoutGrid className="w-3.5 h-3.5 text-[#1B8354]" />
              <span className="hidden md:inline">فهرس الشرائح</span>
            </button>

            <button
              type="button"
              onClick={toggleFullscreen}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:border-[#1B8354] text-xs font-bold text-slate-700 cursor-pointer transition"
              title="ملء الشاشة للعرض أمام الإدارة"
            >
              {isFullscreen ? (
                <Minimize2 className="w-3.5 h-3.5 text-[#1B8354]" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5 text-[#1B8354]" />
              )}
              <span className="hidden md:inline">
                {isFullscreen ? "إنهاء ملء الشاشة" : "ملء الشاشة"}
              </span>
            </button>

            <div className="h-6 w-px bg-slate-200 mx-0.5" />

            <button
              type="button"
              disabled={slideIdx === 0}
              onClick={() => goSlide(slideIdx - 1)}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:border-[#1B8354] text-xs font-bold text-slate-700 disabled:opacity-35 cursor-pointer transition"
            >
              <ArrowRight className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">السابق</span>
            </button>

            <span className="px-3 py-2 rounded-lg bg-[#0B4F32] text-white font-mono text-xs font-extrabold">
              {slideIdx + 1} / {SLIDES.length}
            </span>

            <button
              type="button"
              disabled={slideIdx === SLIDES.length - 1}
              onClick={() => goSlide(slideIdx + 1)}
              className="inline-flex items-center gap-1 px-4 py-2 rounded-lg bg-[#1B8354] hover:bg-[#146C43] text-white text-xs font-bold disabled:opacity-35 cursor-pointer transition shadow-xs"
            >
              <span>التالي</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>

            <Link
              href="/"
              className="hidden lg:inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#182A36] hover:bg-slate-800 text-white text-xs font-extrabold transition shadow-xs mr-1"
            >
              <Rocket className="w-3.5 h-3.5 text-emerald-400" />
              <span>الدخول للنظام الحي</span>
            </Link>
          </div>
        </div>

        {/* Naama Chapter Navigation Bar */}
        <div className="bg-[#F8FAF9] border-t border-slate-200/80">
          <div className="max-w-[1400px] mx-auto px-4 sm:px-6 flex items-center gap-1 overflow-x-auto py-1.5">
            {SLIDES.map((s, i) => {
              const active = i === slideIdx;
              return (
                <button
                  key={s.num}
                  type="button"
                  onClick={() => goSlide(i)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition cursor-pointer flex items-center gap-1.5 ${
                    active
                      ? "bg-[#1B8354] text-white shadow-2xs"
                      : "text-slate-600 hover:bg-[#E6F4EC] hover:text-[#146C43]"
                  }`}
                >
                  <span className={`font-mono text-[11px] ${active ? "text-emerald-100" : "text-slate-400"}`}>
                    {s.num}
                  </span>
                  <span>{s.shortTitle}</span>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* 3. Authentic Naama Mint Slide Hero Ribbon (matching image_2.png) */}
      <section className="bg-[#F0F7F4] border-b border-emerald-100/90 shrink-0">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-extrabold text-[#1B8354]">
              <span className="px-2 py-0.5 rounded bg-[#E6F4EC] border border-emerald-200 font-mono">
                محور {curSlide.num}
              </span>
              <span>{curSlide.badge}</span>
            </div>
            <h1 className="text-xl sm:text-2xl lg:text-[26px] font-extrabold text-slate-900 leading-snug">
              {curSlide.headline}
            </h1>
          </div>

          {/* Progress Dots */}
          <div className="flex items-center gap-1.5">
            {SLIDES.map((s, i) => (
              <button
                key={s.num}
                type="button"
                onClick={() => goSlide(i)}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  i === slideIdx ? "w-8 bg-[#1B8354]" : "w-2 bg-emerald-300 hover:bg-emerald-400"
                }`}
                title={s.shortTitle}
              />
            ))}
          </div>
        </div>
      </section>

      {/* 4. Interactive Slide Content Canvas */}
      <main className="flex-1 max-w-[1400px] w-full mx-auto px-4 sm:px-6 py-6">
        {/* ==================== SLIDE 01: VISION & EXECUTIVE IMPACT ==================== */}
        {slideIdx === 0 && (
          <div className="space-y-6">
            {/* Top Executive Banner */}
            <div className="rounded-2xl bg-gradient-to-l from-[#0B4F32] via-[#0F623E] to-[#1B8354] text-white p-6 sm:p-8 shadow-md relative overflow-hidden">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center relative z-10">
                <div className="lg:col-span-7 space-y-4">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 border border-white/20 text-xs font-bold text-emerald-50">
                    <Zap className="w-3.5 h-3.5 text-emerald-200" />
                    منصة بناء وتشغيل الخدمات الحكومية بدون تدخل برمجي (No-Code / Low-Code)
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-extrabold leading-relaxed">
                    منصة <span className="text-[#A7F3D0]">نما دينامكس</span>: مصنع مركزي يوحّد هوية الخدمات ويمنح الوزارة استقلالية كاملة في إطلاق وتعديل خدماتها
                  </h2>
                  <p className="text-sm text-emerald-50/90 leading-relaxed">
                    بدلاً من برمجة كل خدمة من الصفر، يقوم مدير النظام بتعريف بطاقة الخدمة، شروط الأهلية العامة، حقول النموذج، قواعد الأعمال، ومسار العمل والتكامل مع WSO2 من لوحة تحكم واحدة — وتنطلق الخدمة فوراً بهوية نما الرسمية.
                  </p>
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => goSlide(1)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-white text-[#0B4F32] hover:bg-emerald-50 text-xs sm:text-sm font-extrabold cursor-pointer transition shadow-sm"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>شاهد كيف تُبنى الخدمة في 4 خطوات</span>
                    </button>
                    <Link
                      href="/"
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/25 text-white text-xs sm:text-sm font-bold transition"
                    >
                      <span>استعراض البوابة الحية</span>
                      <ExternalLink className="w-4 h-4" />
                    </Link>
                  </div>
                </div>

                {/* Live Telemetry Cards from Database */}
                <div className="lg:col-span-5 grid grid-cols-2 gap-3">
                  {[
                    {
                      val: `${liveStats.systems} أنظمة`,
                      lbl: "أنظمة وزارة مترابطة",
                      sub: "أنعام، حصاد، زراعي، المياه، الأراضي، العمالة، عام",
                    },
                    {
                      val: "5 فئات",
                      lbl: "فئات مستفيدين معتمدة",
                      sub: "أفراد، قطاع أعمال، حكومي، زوار، جمعيات تطوعية",
                    },
                    {
                      val: `${liveStats.rules} قواعد`,
                      lbl: "قواعد أهلية عامة ذكية",
                      sub: "فحص السجلات، المخالفات، ISIC، العمر، الجنسية",
                    },
                    {
                      val: "0 كود",
                      lbl: "لبناء خدمة أو تعديل مسار",
                      sub: `${liveStats.services} خدمات حية و ${liveStats.workflows} مسارات عمل جاهزة`,
                    },
                  ].map((item) => (
                    <div
                      key={item.lbl}
                      className="rounded-xl bg-white/10 border border-white/20 p-4 backdrop-blur-xs space-y-1"
                    >
                      <div className="text-2xl font-extrabold text-[#A7F3D0]">{item.val}</div>
                      <div className="text-xs font-extrabold text-white">{item.lbl}</div>
                      <div className="text-[11px] text-emerald-100/80 leading-snug">{item.sub}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Interactive Strategic Comparison: Traditional vs NaamaDynamics */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-5 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    مقارنة الأثر التشغيلي: التطوير التقليدي مقابل منصة نما دينامكس
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    بدّل بين النموذجين لمقارنة دورة حياة إطلاق وتعديل الخدمة الحكومية
                  </p>
                </div>
                <div className="inline-flex rounded-xl bg-[#F4F6F5] p-1 border border-slate-200 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setCompareMode("NAAMA")}
                    className={`px-4 py-1.5 rounded-lg cursor-pointer transition ${
                      compareMode === "NAAMA"
                        ? "bg-[#1B8354] text-white shadow-2xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    منصة نما دينامكس (الجديد)
                  </button>
                  <button
                    type="button"
                    onClick={() => setCompareMode("TRADITIONAL")}
                    className={`px-4 py-1.5 rounded-lg cursor-pointer transition ${
                      compareMode === "TRADITIONAL"
                        ? "bg-rose-600 text-white shadow-2xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    النهج البرمجي التقليدي (السابق)
                  </button>
                </div>
              </div>

              {compareMode === "NAAMA" ? (
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-xs">
                  {[
                    {
                      time: "15 دقيقة",
                      title: "زمن إطلاق خدمة جديدة",
                      desc: "نسخ نموذج سابق أو بناء الحقول وربط مسار العمل ونشر الخدمة فوراً بدون انتظار إصدار برمجي.",
                    },
                    {
                      time: "100% موحّد",
                      title: "التزام تلقائي بهوية نما",
                      desc: "كل خدمة تُبنى ترث تلقائياً تصميم بطاقة الخدمة، الدخول بنفاذ، شاشة المراجعة، والشهادة الرقمية.",
                    },
                    {
                      time: "مركزي ومرن",
                      title: "قواعد أهلية وتكامل WSO2",
                      desc: "تعديل قاعدة عامة أو رابط API مرة واحدة ينعكس فوراً على جميع الخدمات المرتبطة بها.",
                    },
                    {
                      time: "حماية كاملة",
                      title: "سلامة البيانات والتدقيق",
                      desc: "منع حذف أي حقل عليه طلبات سابقة (تحويل إلى Inactive فقط) مع توثيق كل تعديل في Audit Log.",
                    },
                  ].map((c) => (
                    <div
                      key={c.title}
                      className="p-4 rounded-xl bg-[#F0F7F4] border border-emerald-200 space-y-2"
                    >
                      <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#1B8354] text-white font-extrabold text-[11px]">
                        {c.time}
                      </span>
                      <div className="font-extrabold text-sm text-slate-900">{c.title}</div>
                      <p className="text-slate-600 leading-relaxed">{c.desc}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-xs">
                  {[
                    {
                      time: "6 - 12 أسبوع",
                      title: "تطوير منفصل لكل خدمة",
                      desc: "تحليل، برمجة واجهات، بناء جداول قواعد بيانات، واختبار مستقل لكل خدمة جديدة.",
                    },
                    {
                      time: "تفاوت بصري",
                      title: "اختلاف التجربة بين الأنظمة",
                      desc: "اختلاف تصميم النماذج ومسارات المراجعة وحالات الطلب الظاهرة للمستفيد من خدمة لأخرى.",
                    },
                    {
                      time: "تكرار الكود",
                      title: "إعادة برمجة نفس الشروط",
                      desc: "تكرار برمجة فحص السجل الزراعي، السجل التجاري، العمر، والمخالفات داخل كود كل خدمة.",
                    },
                    {
                      time: "صعوبة التعديل",
                      title: "الاعتماد الدائم على المطورين",
                      desc: "إضافة خطوة مراجعة أو تعديل صلاحية زر يتطلب تعديل الكود وإعادة النشر.",
                    },
                  ].map((c) => (
                    <div
                      key={c.title}
                      className="p-4 rounded-xl bg-rose-50/70 border border-rose-200 space-y-2"
                    >
                      <span className="inline-block px-2.5 py-0.5 rounded-full bg-rose-600 text-white font-extrabold text-[11px]">
                        {c.time}
                      </span>
                      <div className="font-extrabold text-sm text-rose-950">{c.title}</div>
                      <p className="text-rose-900/80 leading-relaxed">{c.desc}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==================== SLIDE 02: 60-SECOND SERVICE FACTORY ==================== */}
        {slideIdx === 1 && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Right 5 Cols: Interactive Admin Configurator */}
            <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-2xs text-xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="font-extrabold text-sm text-[#0B4F32] flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-[#1B8354]" />
                  <span>إعدادات الخدمة في لوحة الأدمن (جرّب التغيير)</span>
                </div>
                <span className="px-2 py-0.5 rounded bg-[#E6F4EC] text-[#1B8354] font-bold">
                  بدون كود
                </span>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1.5">
                  1. اختر نموذج خدمة من قطاعات الوزارة:
                </label>
                <div className="space-y-1.5">
                  {blueprints.map((bp, i) => (
                    <button
                      key={bp.code}
                      type="button"
                      onClick={() => setBlueprintIdx(i)}
                      className={`w-full p-3 rounded-xl border text-right transition cursor-pointer flex items-center justify-between ${
                        blueprintIdx === i
                          ? "border-[#1B8354] bg-[#F0F7F4] text-slate-900 font-extrabold"
                          : "border-slate-200 bg-white hover:border-emerald-300 text-slate-700 font-semibold"
                      }`}
                    >
                      <span>{bp.name}</span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white border border-slate-200">
                        {bp.code}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-100">
                <label className="block font-bold text-slate-700">
                  2. فعّل قدرات الخدمة بضغطة زر:
                </label>
                <label className="flex items-center justify-between p-2.5 rounded-lg border border-slate-200 bg-slate-50/70 cursor-pointer">
                  <span className="font-bold">فحص نشاط السجل التجاري (ISIC) والسجل الزراعي</span>
                  <input
                    type="checkbox"
                    checked={builderIsic}
                    onChange={(e) => setBuilderIsic(e.target.checked)}
                    className="w-4 h-4 accent-[#1B8354]"
                  />
                </label>
                <label className="flex items-center justify-between p-2.5 rounded-lg border border-slate-200 bg-slate-50/70 cursor-pointer">
                  <span className="font-bold">إدراج خريطة تحديد الموقع والإحداثيات في النموذج</span>
                  <input
                    type="checkbox"
                    checked={builderMap}
                    onChange={(e) => setBuilderMap(e.target.checked)}
                    className="w-4 h-4 accent-[#1B8354]"
                  />
                </label>
                <label className="flex items-center justify-between p-2.5 rounded-lg border border-slate-200 bg-slate-50/70 cursor-pointer">
                  <span className="font-bold">إصدار شهادة / تصريح PDF رسمي بـ QR Code عند القبول</span>
                  <input
                    type="checkbox"
                    checked={builderCert}
                    onChange={(e) => setBuilderCert(e.target.checked)}
                    className="w-4 h-4 accent-[#1B8354]"
                  />
                </label>
              </div>

              <div className="pt-2 border-t border-slate-100">
                <label className="block font-bold text-slate-700 mb-1.5">3. رسوم الخدمة:</label>
                <div className="grid grid-cols-2 gap-2">
                  {["مجاناً", "250 ريال (سداد)"].map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setBuilderFee(f)}
                      className={`py-2 rounded-lg border font-bold cursor-pointer ${
                        builderFee === f
                          ? "bg-[#1B8354] text-white border-[#1B8354]"
                          : "bg-white border-slate-200 text-slate-700"
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Left 7 Cols: Live Authentic Naama Service Card Preview */}
            <div className="lg:col-span-7 rounded-2xl border-2 border-[#1B8354]/35 bg-white overflow-hidden shadow-md">
              <div className="bg-[#182A36] text-white px-5 py-2.5 flex items-center justify-between text-xs">
                <span className="font-bold flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                  معاينة حية لبطاقة الخدمة كما تظهر للمستفيد في بوابة نما
                </span>
                <span className="font-mono text-emerald-300">{curBp.system}</span>
              </div>

              {/* Exact Mint Hero inside Card */}
              <div className="bg-[#F0F7F4] p-6 border-b border-emerald-100 space-y-3">
                <div className="text-[11px] text-slate-500">
                  الرئيسية › دليل الخدمات الإلكترونية ›{" "}
                  <span className="text-slate-800 font-bold">{curBp.name}</span>
                </div>
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <h3 className="text-xl font-extrabold text-slate-900">{curBp.name}</h3>
                  <span className="px-5 py-2 rounded-md bg-[#1B8354] text-white text-xs font-bold shadow-xs">
                    طلب الخدمة
                  </span>
                </div>
                <p className="text-xs text-slate-700 leading-relaxed">{curBp.desc}</p>
              </div>

              <div className="p-6 grid grid-cols-1 md:grid-cols-12 gap-5 text-xs">
                <div className="md:col-span-7 space-y-3">
                  <div className="font-extrabold text-slate-900">
                    المكونات المفعّلة تلقائياً لهذه الخدمة:
                  </div>
                  <div className="space-y-2">
                    <div className="p-2.5 rounded-lg bg-[#F8FAF9] border border-slate-200 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#1B8354] shrink-0" />
                      <span>الدخول الموحد عبر نفاذ واسترجاع بيانات المستفيد آلياً</span>
                    </div>
                    {builderIsic && (
                      <div className="p-2.5 rounded-lg bg-emerald-50/70 border border-emerald-200 flex items-center gap-2 text-[#146C43] font-semibold">
                        <ShieldCheck className="w-4 h-4 text-[#1B8354] shrink-0" />
                        <span>فحص مسبق للسجل الزراعي، المخالفات، ونشاط السجل التجاري (ISIC)</span>
                      </div>
                    )}
                    {builderMap && (
                      <div className="p-2.5 rounded-lg bg-sky-50/70 border border-sky-200 flex items-center gap-2 text-sky-900 font-semibold">
                        <MapPin className="w-4 h-4 text-sky-600 shrink-0" />
                        <span>خريطة تفاعلية لالتقاط إحداثيات الموقع (Lat / Lng)</span>
                      </div>
                    )}
                    {builderCert && (
                      <div className="p-2.5 rounded-lg bg-amber-50/70 border border-amber-200 flex items-center gap-2 text-amber-900 font-semibold">
                        <Award className="w-4 h-4 text-amber-600 shrink-0" />
                        <span>إصدار شهادة رقمية PDF بهوية نما + رمز تحقق QR فور الاعتماد</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Metadata Sidebar inside Preview */}
                <div className="md:col-span-5 rounded-xl border border-slate-200 p-4 space-y-3 bg-white">
                  <div className="flex items-start gap-2.5">
                    <Users className="w-4 h-4 text-[#1B8354] mt-0.5 shrink-0" />
                    <div>
                      <div className="font-bold text-slate-900">{curBp.personas.join(" ، ")}</div>
                      <div className="text-[11px] text-slate-500">العملاء المستهدفون</div>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <Clock className="w-4 h-4 text-[#1B8354] mt-0.5 shrink-0" />
                    <div>
                      <div className="font-bold text-slate-900">{curBp.sla}</div>
                      <div className="text-[11px] text-slate-500">اتفاقية مستوى الخدمة</div>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <Coins className="w-4 h-4 text-[#1B8354] mt-0.5 shrink-0" />
                    <div>
                      <div className="font-bold text-[#1B8354]">{builderFee}</div>
                      <div className="text-[11px] text-slate-500">رسوم الخدمة</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ==================== SLIDE 03: 5 BENEFICIARY PERSONAS & GENERAL RULES ==================== */}
        {slideIdx === 2 && (
          <div className="space-y-6">
            {/* Exact 5 Official Naama Persona Cards (matching user's uploaded image!) */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3.5">
              {(
                [
                  { code: "INDIVIDUAL", label: "أفراد", sub: "الهوية الوطنية / الإقامة" },
                  { code: "BUSINESS", label: "قطاع أعمال", sub: "السجل التجاري / الرقم الموحد" },
                  { code: "GOVERNMENT", label: "جهات حكومية", sub: "الوزارات والهيئات والأمانات" },
                  { code: "VISITOR", label: "زوار المملكة", sub: "رقم الحدود / جواز السفر" },
                  { code: "VOLUNTARY", label: "الجمعيات التطوعية", sub: "القطاع غير الربحي" },
                ] as const
              ).map((p) => {
                const active = activePersona === p.code;
                return (
                  <button
                    key={p.code}
                    type="button"
                    onClick={() => {
                      setActivePersona(p.code);
                      setEligCase(p.code === "INDIVIDUAL" ? "FAIL_AGE" : "PASS");
                    }}
                    className={`rounded-2xl p-4 flex flex-col items-center text-center transition cursor-pointer border-2 ${
                      active
                        ? "bg-[#F0F7F4] border-[#1B8354] shadow-sm"
                        : "bg-[#F5F6F7] border-transparent hover:border-emerald-300"
                    }`}
                  >
                    <PersonaIllustration type={p.code} />
                    <div className="font-extrabold text-sm text-[#1B8354] mt-3">{p.label}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">{p.sub}</div>
                  </button>
                );
              })}
            </div>

            {/* Live Pre-Submission Eligibility Engine Simulator */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 space-y-3 text-xs">
                <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#1B8354]" />
                  <span>القواعد العامة الـ 8 القابلة للتخصيص لكل فئة وخدمة</span>
                </h3>
                <p className="text-slate-500 leading-relaxed">
                  تُعرّف القواعد مرة واحدة في <code className="font-mono text-[#1B8354]">/admin/rules</code> بصياغات وروابط WSO2 مخصصة لكل فئة من الفئات الخمس، وتُربط بأي خدمة بعلامة صح:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  {[
                    "1. السجل الزراعي الساري",
                    "2. عدم وجود مخالفات قائمة",
                    "3. السجل التجاري الساري",
                    "4. مطابقة نشاط السجل (ISIC)",
                    "5. الحد الأدنى لعمر المستفيد",
                    "6. الجنسية المسموح بها",
                    "7. وجود ترخيص سابق ساري",
                    "8. سياسة التكرار والمسودات",
                  ].map((r) => (
                    <div
                      key={r}
                      className="px-3 py-2 rounded-lg bg-[#F8FAF9] border border-slate-200 font-bold text-slate-800"
                    >
                      {r}
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-7 bg-white rounded-2xl border-2 border-[#1B8354]/35 p-5 space-y-4 text-xs shadow-2xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <span className="font-extrabold text-sm text-slate-900">
                    محاكي فحص الأهلية الآلي قبل فتح النموذج:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { k: "PASS", lbl: "منشأة مستوفية بالكامل" },
                      { k: "FAIL_ISIC", lbl: "نشاط ISIC غير مطابق + طلب قائم" },
                      { k: "FAIL_AGE", lbl: "فرد أقل من العمر المشترط (21)" },
                    ].map((b) => (
                      <button
                        key={b.k}
                        type="button"
                        onClick={() => setEligCase(b.k as typeof eligCase)}
                        className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer ${
                          eligCase === b.k
                            ? "bg-[#1B8354] text-white"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                        }`}
                      >
                        {b.lbl}
                      </button>
                    ))}
                  </div>
                </div>

                {eligCase === "PASS" && (
                  <div className="space-y-2">
                    {[
                      { t: "التحقق من السجل الزراعي الساري", m: "سجل زراعي ساري رقم AGR-1447-77913 (WSO2)", ok: true },
                      { t: "التحقق من عدم وجود مخالفات", m: "سجل المنشأة خالٍ من أي غرامات أو مخالفات قائمة", ok: true },
                      { t: "مطابقة نشاط السجل التجاري (ISIC)", m: "نشاط المنشأة (0146 - تربية الدواجن) مطابق لأنشطة الخدمة", ok: true },
                      { t: "وجود ترخيص سابق ساري من خدمة أخرى", m: "تم التحقق من وجود «ترخيص إنشائي» ساري للمنشأة", ok: true },
                    ].map((c) => (
                      <div key={c.t} className="p-3 rounded-xl bg-[#F0F7F4] border border-emerald-200 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <CheckCircle2 className="w-4 h-4 text-[#1B8354] shrink-0" />
                          <div>
                            <div className="font-extrabold text-slate-900">{c.t}</div>
                            <div className="text-slate-600">{c.m}</div>
                          </div>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full bg-[#1B8354] text-white font-bold">مستوفى</span>
                      </div>
                    ))}
                  </div>
                )}

                {eligCase === "FAIL_ISIC" && (
                  <div className="space-y-2">
                    {[
                      { t: "السجل التجاري الساري", m: "سجل تجاري نشط رقم 7009911223", ok: true },
                      { t: "مطابقة نشاط السجل التجاري (ISIC)", m: "نشاط الشركة (4711) لا يطابق الأنشطة المسموحة للخدمة (0146، 0141)", ok: false },
                      { t: "تنظيم تكرار الطلبات قيد المعالجة", m: "يوجد طلب قائم برقم (482910) ما زال قيد المعالجة على نفس الخدمة", ok: false },
                    ].map((c) => (
                      <div
                        key={c.t}
                        className={`p-3 rounded-xl border flex items-center justify-between gap-3 ${
                          c.ok ? "bg-[#F0F7F4] border-emerald-200" : "bg-rose-50 border-rose-300"
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          {c.ok ? (
                            <CheckCircle2 className="w-4 h-4 text-[#1B8354] shrink-0" />
                          ) : (
                            <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                          )}
                          <div>
                            <div className="font-extrabold text-slate-900">{c.t}</div>
                            <div className={c.ok ? "text-slate-600" : "text-rose-700 font-semibold"}>{c.m}</div>
                          </div>
                        </div>
                        <span className={`px-2.5 py-0.5 rounded-full font-bold ${c.ok ? "bg-[#1B8354] text-white" : "bg-rose-600 text-white"}`}>
                          {c.ok ? "مستوفى" : "غير مستوفى"}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {eligCase === "FAIL_AGE" && (
                  <div className="space-y-2">
                    {[
                      { t: "جنسية المستفيد (سعودي)", m: "الجنسية المسترجعة من نفاذ مطابقة لشرط الخدمة", ok: true },
                      { t: "التحقق من عمر المستفيد (≥ 21 سنة)", m: "العمر المسترجع من نفاذ (19 سنة) أقل من الحد الأدنى المخصص لهذه الخدمة (21 سنة)", ok: false },
                    ].map((c) => (
                      <div
                        key={c.t}
                        className={`p-3 rounded-xl border flex items-center justify-between gap-3 ${
                          c.ok ? "bg-[#F0F7F4] border-emerald-200" : "bg-rose-50 border-rose-300"
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          {c.ok ? (
                            <CheckCircle2 className="w-4 h-4 text-[#1B8354] shrink-0" />
                          ) : (
                            <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                          )}
                          <div>
                            <div className="font-extrabold text-slate-900">{c.t}</div>
                            <div className={c.ok ? "text-slate-600" : "text-rose-700 font-semibold"}>{c.m}</div>
                          </div>
                        </div>
                        <span className={`px-2.5 py-0.5 rounded-full font-bold ${c.ok ? "bg-[#1B8354] text-white" : "bg-rose-600 text-white"}`}>
                          {c.ok ? "مستوفى" : "منع التقديم"}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ==================== SLIDE 04: SMART FORMS, ADVANCED RULES & DATA PROTECTION ==================== */}
        {slideIdx === 3 && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start text-xs">
            {/* Right 7 Cols: Live Naama Form + Advanced Rules Sandbox */}
            <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 space-y-5 shadow-2xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="font-extrabold text-sm text-slate-900">
                  معاينة تفاعلية لنموذج نما الذكي + المحرر المتقدم (Advanced Rules)
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-[#E6F4EC] text-[#1B8354] font-bold">
                  تفاعل حي
                </span>
              </div>

              {/* Conditional Business Rule Demo */}
              <div className="space-y-3">
                <label className="block font-extrabold text-slate-800">
                  1. الإظهار الشرطي واستدعاء API الخارجي (غيّر نوع مستند الملكية):
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(["صك ملكية إلكتروني", "عقد إيجار موثق", "صك حصر ورثة"] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        setDeedType(t);
                        setDeedVerified(t === "صك ملكية إلكتروني");
                      }}
                      className={`py-2 px-3 rounded-lg border font-bold cursor-pointer transition ${
                        deedType === t
                          ? "bg-[#1B8354] text-white border-[#1B8354]"
                          : "bg-slate-50 border-slate-200 text-slate-700 hover:border-[#1B8354]"
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>

                {deedType === "صك ملكية إلكتروني" && (
                  <div className="p-3.5 rounded-xl bg-[#F0F7F4] border border-emerald-200 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="font-extrabold text-[#146C43]">
                        حقل شرطي + تحقق فوري عبر WSO2 (وزارة العدل):
                      </div>
                      <div className="text-slate-600 mt-0.5">
                        رقم الصك: <span className="font-mono font-bold">310118049921</span> —{" "}
                        {deedVerified ? "✓ الصك ساري ومطابق لهوية المستفيد (المساحة: 45,000 م²)" : "بانتظار التحقق"}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDeedVerified((v) => !v)}
                      className="px-3 py-1.5 rounded-lg bg-[#1B8354] text-white font-bold cursor-pointer"
                    >
                      اختبار استدعاء API
                    </button>
                  </div>
                )}

                {deedType === "عقد إيجار موثق" && (
                  <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-200 text-sky-950 space-y-1">
                    <div className="font-extrabold">تم إظهار حقول عقد الإيجار تلقائياً:</div>
                    <div>• رقم عقد منصة إيجار الموحد + تاريخ انتهاء العقد + التحقق من سريان الإيجار.</div>
                  </div>
                )}

                {deedType === "صك حصر ورثة" && (
                  <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 space-y-1">
                    <div className="font-extrabold">تم إظهار حقول الورثة والوكالة الشرعية تلقائياً:</div>
                    <div>• رقم صك حصر الورثة + رقم الوكالة الشرعية + مرفق موافقة الورثة.</div>
                  </div>
                )}
              </div>

              {/* Multi-entry Repeatable Section with Duplicate Prevention */}
              <div className="space-y-2.5 pt-3 border-t border-slate-100">
                <div className="font-extrabold text-slate-800">
                  2. قسم متعدد الإدخال مع جدول حي + خاصية منع التكرار:
                </div>
                <div className="flex flex-wrap gap-2">
                  <select
                    value={newAnimalType}
                    onChange={(e) => setNewAnimalType(e.target.value)}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-bold"
                  >
                    <option value="أبقار حلوب">أبقار حلوب</option>
                    <option value="إبل محلية">إبل محلية (موجود مسبقاً)</option>
                    <option value="أغنام نعيمي">أغنام نعيمي (موجود مسبقاً)</option>
                    <option value="ماعز عارضي">ماعز عارضي</option>
                  </select>
                  <input
                    type="number"
                    value={newAnimalCount}
                    onChange={(e) => setNewAnimalCount(Number(e.target.value) || 1)}
                    className="w-24 px-3 py-1.5 rounded-lg border border-slate-300 font-mono font-bold"
                  />
                  <button
                    type="button"
                    onClick={handleAddLivestock}
                    className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-[#1B8354] text-white font-bold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    إضافة للجدول
                  </button>
                </div>

                {dupAlert && (
                  <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-bold">
                    {dupAlert}
                  </div>
                )}

                <div className="rounded-xl border border-slate-200 overflow-hidden">
                  <table className="w-full text-right">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <tr>
                        <th className="py-2 px-3">نوع الثروة الحيوانية (مفعل منع التكرار)</th>
                        <th className="py-2 px-3">العدد</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {livestockRows.map((r) => (
                        <tr key={r.type}>
                          <td className="py-2 px-3 font-bold">{r.type}</td>
                          <td className="py-2 px-3 font-mono font-bold text-[#1B8354]">{r.count}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Left 5 Cols: Historical Data Protection Governance Demo */}
            <div className="lg:col-span-5 space-y-4">
              <div className="bg-white rounded-2xl border-2 border-amber-300/80 p-5 space-y-3.5 shadow-2xs">
                <div className="flex items-center gap-2 font-extrabold text-sm text-slate-900">
                  <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0" />
                  <span>حماية البيانات من الحذف في مصمم النماذج</span>
                </div>
                <p className="text-slate-600 leading-relaxed">
                  عند محاولة حذف خطوة Wizard أو قسم أو حقل سبق إدخال بيانات عليه، يفحص النظام الطلبات السابقة ويمنع الحذف حفاظاً على سلامة البيانات، مع إتاحة تحويله إلى <strong>غير نشط</strong>.
                </p>

                {/* Simulated Field Row in Form Designer */}
                <div
                  className={`p-3.5 rounded-xl border transition space-y-2 ${
                    legacyFieldActive
                      ? "bg-[#F8FAF9] border-slate-200"
                      : "bg-amber-50/50 border-dashed border-amber-400 opacity-80"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="font-extrabold text-slate-900">حقل: رقم رخصة البلدية</div>
                      <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-sky-50 border border-sky-200 text-sky-800 text-[10px] font-bold">
                        مستخدم في 14 طلباً سابقاً
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setLegacyFieldActive((v) => !v);
                          setFieldDeleteAlert(false);
                        }}
                        className={`px-2.5 py-1.5 rounded-lg border font-bold cursor-pointer ${
                          legacyFieldActive
                            ? "bg-emerald-50 border-emerald-200 text-[#146C43]"
                            : "bg-slate-200 border-slate-300 text-slate-700"
                        }`}
                      >
                        {legacyFieldActive ? "نشط (Active)" : "غير نشط (Inactive)"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setFieldDeleteAlert(true)}
                        className="p-2 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                        title="جرّب الحذف"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>

                {fieldDeleteAlert && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 font-bold leading-relaxed">
                    ✕ تم منع الحذف: لا يمكن حذف الحقل «رقم رخصة البلدية» لوجود بيانات مدخلة عليه في 14 طلباً سابقاً. يمكنك فقط تحويل حالته إلى «غير نشط».
                  </div>
                )}
              </div>

              <div className="bg-[#F0F7F4] rounded-2xl border border-emerald-200 p-4 space-y-2">
                <div className="font-extrabold text-[#146C43]">قدرات إضافية في المصمم:</div>
                <ul className="space-y-1.5 text-slate-700">
                  <li>• <strong>خريطة تفاعلية (Map):</strong> حفظ إحداثية واحدة أو جدول إحداثيات متعددة.</li>
                  <li>• <strong>Regex جاهز:</strong> تحقق فوري للهوية، السجل، الجوال، الإيبان، بحد 255 حرف.</li>
                  <li>• <strong>نسخ النماذج:</strong> نسخ نموذج كامل أو أقسام محددة من خدمة إلى أخرى.</li>
                </ul>
              </div>
            </div>
          </div>
        )}

        {/* ==================== SLIDE 05: LIVE 3-LANE WORKFLOW & PERMISSIONS ==================== */}
        {slideIdx === 4 && (
          <div className="space-y-5 text-xs">
            {/* Live Action Bar above Flowchart */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <GitBranch className="w-5 h-5 text-[#1B8354]" />
                <div>
                  <div className="font-extrabold text-sm text-slate-900">
                    المخطط الهندسي الحي لمسار العمل (نفس محرك النظام الفعلي)
                  </div>
                  <div className="text-slate-500">
                    اضغط الزر المقابل لإضافة أو إزالة مرحلة «بانتظار سداد الرسوم» ومشاهدة الرسمة تتحدث فوراً:
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={toggleLivePaymentBranch}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-extrabold cursor-pointer transition ${
                  paymentBranchAdded
                    ? "bg-amber-100 text-amber-900 border border-amber-300"
                    : "bg-[#1B8354] hover:bg-[#146C43] text-white shadow-xs"
                }`}
              >
                <Plus className="w-4 h-4" />
                <span>
                  {paymentBranchAdded
                    ? "إعادة المسار للوضع القياسي"
                    : "جرّب إضافة إجراء ومرحلة «سداد الرسوم» حياً على الرسمة"}
                </span>
              </button>
            </div>

            {/* REAL WorkflowVisualFlowchart Component! */}
            <WorkflowVisualFlowchart
              stages={demoStages}
              selectedStageId={selectedStageId}
              onSelectStage={setSelectedStageId}
            />

            {/* Stage-Level vs Action-Level Permissions Simulator */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
              <div className="lg:col-span-5 space-y-2">
                <div className="inline-flex items-center gap-1.5 text-[#1B8354] font-extrabold">
                  <Lock className="w-4 h-4" />
                  <span>صلاحيات سير العمل على مستويين (المرحلة أو الإجراء)</span>
                </div>
                <p className="text-slate-600 leading-relaxed">
                  يمكن منح صلاحية فتح المرحلة لعدة مجموعات، مع تقييد أزرار حساسة مثل <strong>الاعتماد النهائي أو الرفض</strong> على مجموعة محددة فقط، بالإضافة إلى نماذج المهام الداخلية (تحديد موعد زيارة وإسناد مفتش تلقائياً أو يدوياً).
                </p>
              </div>

              <div className="lg:col-span-7 p-4 rounded-xl bg-[#F8FAF9] border border-slate-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-extrabold text-slate-800">
                    معاينة أزرار القرار الظاهرة في مرحلة «المعالجة الفنية»:
                  </span>
                  <div className="inline-flex rounded-lg bg-white border border-slate-200 p-0.5">
                    <button
                      type="button"
                      onClick={() => setActiveRole("REVIEWER")}
                      className={`px-3 py-1 rounded-md font-bold cursor-pointer ${
                        activeRole === "REVIEWER" ? "bg-[#1B8354] text-white" : "text-slate-600"
                      }`}
                    >
                      دور: موظف مراجعة فنية
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveRole("MANAGER")}
                      className={`px-3 py-1 rounded-md font-bold cursor-pointer ${
                        activeRole === "MANAGER" ? "bg-[#0B4F32] text-white" : "text-slate-600"
                      }`}
                    >
                      دور: مدير الإدارة
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <span className="px-3.5 py-2 rounded-lg bg-[#F5B014] text-slate-900 font-extrabold">
                    إرجاع للاستكمال (صلاحية المرحلة)
                  </span>
                  <span className="px-3.5 py-2 rounded-lg bg-slate-600 text-white font-extrabold">
                    تعليق مؤقت (صلاحية المرحلة)
                  </span>
                  {activeRole === "MANAGER" ? (
                    <>
                      <span className="px-3.5 py-2 rounded-lg bg-[#1B8354] text-white font-extrabold">
                        ✓ اعتماد نهائي (صلاحية مدير الإدارة)
                      </span>
                      <span className="px-3.5 py-2 rounded-lg bg-[#DC3545] text-white font-extrabold">
                        ✕ رفض الطلب (صلاحية مدير الإدارة)
                      </span>
                    </>
                  ) : (
                    <span className="px-3 py-2 rounded-lg bg-white border border-dashed border-slate-300 text-slate-400 font-semibold">
                      🔒 زرا «اعتماد نهائي» و «رفض الطلب» مقيدان بصلاحية مدير الإدارة
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ==================== SLIDE 06: UNIFIED BENEFICIARY STATUSES & CERTIFICATE ==================== */}
        {slideIdx === 5 && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start text-xs">
            {/* Right 6 Cols: 5 Unified External Statuses */}
            <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-2xs">
              <h3 className="font-extrabold text-sm text-slate-900">
                عزل الإجراءات الداخلية: 5 حالات خارجية واضحة فقط للمستفيد
              </h3>
              <p className="text-slate-600 leading-relaxed">
                مهما تعددت مراحل الموظفين ونقاط التحقق الآلي داخلياً، لا يرى المستفيد الخارجي ملاحظات الموظفين الداخلية أو تنقلاتهم، بل يرى فقط إحدى الحالات الخمس المعتمدة:
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {(
                  [
                    { k: "DRAFT", lbl: "مسودة" },
                    { k: "UNDER_REVIEW", lbl: "تحت الإجراء" },
                    { k: "RETURNED", lbl: "معاد للمستفيد" },
                    { k: "PAYMENT", lbl: "بانتظار الدفع" },
                    { k: "COMPLETED", lbl: "الطلب مكتمل" },
                  ] as const
                ).map((s) => (
                  <button
                    key={s.k}
                    type="button"
                    onClick={() => setExtStatus(s.k)}
                    className={`py-2 px-2.5 rounded-xl border font-extrabold cursor-pointer transition ${
                      extStatus === s.k
                        ? "bg-[#1B8354] text-white border-[#1B8354]"
                        : "bg-[#F8FAF9] border-slate-200 text-slate-700 hover:border-[#1B8354]"
                    }`}
                  >
                    {s.lbl}
                  </button>
                ))}
              </div>

              <div className="p-4 rounded-xl bg-[#F0F7F4] border border-emerald-200 space-y-1.5">
                {extStatus === "DRAFT" && (
                  <>
                    <div className="font-extrabold text-[#146C43]">حالة: مسودة محفوظة</div>
                    <p className="text-slate-700">تُحفظ لدى المستفيد لاستكمالها لاحقاً من «طلباتي» ولا تظهر في صندوق وارد الموظفين حتى يتم إرسالها.</p>
                  </>
                )}
                {extStatus === "UNDER_REVIEW" && (
                  <>
                    <div className="font-extrabold text-[#146C43]">حالة: تحت الإجراء</div>
                    <p className="text-slate-700">تغطي جميع المراجعات الفنية واللجان وتكاملات WSO2 الداخلية دون كشف أسماء الموظفين أو الملاحظات الداخلية.</p>
                  </>
                )}
                {extStatus === "RETURNED" && (
                  <>
                    <div className="font-extrabold text-amber-800">حالة: تم إرجاع الطلب للمستفيد</div>
                    <p className="text-slate-700">يظهر سبب الإرجاع فقط مع فتح نفس شاشة التقديم لتعديل البيانات وإعادة الإرسال مباشرة.</p>
                  </>
                )}
                {extStatus === "PAYMENT" && (
                  <>
                    <div className="font-extrabold text-violet-800">حالة: بانتظار الدفع (سداد)</div>
                    <p className="text-slate-700">يحدد الموظف الرسوم فتصدر فاتورة سداد إلكترونية، وبمجرد السداد والتحقق يعود الطلب تلقائياً للموظف لاستكمال الاعتماد.</p>
                  </>
                )}
                {extStatus === "COMPLETED" && (
                  <>
                    <div className="font-extrabold text-[#146C43]">حالة: الطلب مكتمل (مقبول / مرفوض)</div>
                    <p className="text-slate-700">تظهر النتيجة النهائية ورسالة المعتمد النهائي، وعند القبول يتاح تحميل الشهادة الرسمية الموثقة بـ QR Code فوراً.</p>
                  </>
                )}
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-3">
                <BellRing className="w-5 h-5 text-[#1B8354] shrink-0 mt-0.5" />
                <div>
                  <div className="font-extrabold text-slate-900">إشعارات ديناميكية فورية (SMS / Email / داخل المنصة)</div>
                  <p className="text-slate-600 mt-0.5">تُربط قوالب الإشعارات بكل مرحلة في مسار العمل لإبلاغ المستفيد والموظف تلقائياً.</p>
                </div>
              </div>
            </div>

            {/* Left 6 Cols: Official Naama A4 Digital Certificate Preview */}
            <div className="lg:col-span-6 rounded-2xl border-2 border-[#182A36] bg-white overflow-hidden shadow-lg">
              <div className="bg-[#182A36] text-white px-6 py-4 flex items-center justify-between border-b-4 border-[#1B8354]">
                <MewaOfficialEmblem variant="white" />
                <NaamaOfficialLogo variant="white" size="sm" />
              </div>

              <div className="p-6 space-y-4 bg-white">
                <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
                  <div>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#E6F4EC] text-[#146C43] font-extrabold text-[11px]">
                      وثيقة إلكترونية رسمية معتمدة
                    </span>
                    <h4 className="text-lg font-extrabold text-slate-900 mt-1.5">
                      ترخيص تشغيل مشروع ثروة حيوانية
                    </h4>
                    <div className="text-slate-500 font-mono mt-0.5">
                      رقم الترخيص: MEWA-2026-842910
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl border-2 border-emerald-200 bg-[#F0F7F4] text-center">
                    <QrCode className="w-14 h-14 text-[#0B4F32] mx-auto" />
                    <div className="text-[9px] font-bold text-[#146C43] mt-1">امسح للتحقق الفوري</div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-lg bg-[#F8FAF9] border border-slate-200">
                    <div className="text-slate-500 text-[11px]">اسم المرخص له</div>
                    <div className="font-extrabold text-slate-900 mt-0.5">شركة تحاي للزراعة والمياه</div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#F8FAF9] border border-slate-200">
                    <div className="text-slate-500 text-[11px]">السجل التجاري / الهوية</div>
                    <div className="font-mono font-extrabold text-slate-900 mt-0.5">7001477913</div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#F8FAF9] border border-slate-200">
                    <div className="text-slate-500 text-[11px]">حالة السريان</div>
                    <div className="font-extrabold text-[#1B8354] mt-0.5">✓ ساري المفعول</div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#F8FAF9] border border-slate-200">
                    <div className="text-slate-500 text-[11px]">بوابة التحقق العام</div>
                    <div className="font-mono font-bold text-[#0B4F32] mt-0.5">/verify/MEWA-2026...</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ==================== SLIDE 07: GOVERNANCE & LIVE SYSTEM LAUNCHPAD ==================== */}
        {slideIdx === 6 && (
          <div className="space-y-6 text-xs">
            {/* 3 Governance Pillars */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2 shadow-2xs">
                <div className="w-10 h-10 rounded-xl bg-[#E6F4EC] text-[#1B8354] flex items-center justify-center">
                  <History className="w-5 h-5" />
                </div>
                <h3 className="font-extrabold text-sm text-slate-900">سجل التدقيق الشامل (Audit Log)</h3>
                <p className="text-slate-600 leading-relaxed">
                  رصد آلي تفصيلي لكل عملية إضافة أو تعديل أو حذف على الخدمات والنماذج ومسارات العمل بالتاريخ والوقت واسم الموظف وقائمة الفروقات.
                </p>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2 shadow-2xs">
                <div className="w-10 h-10 rounded-xl bg-[#E6F4EC] text-[#1B8354] flex items-center justify-center">
                  <Plug className="w-5 h-5" />
                </div>
                <h3 className="font-extrabold text-sm text-slate-900">بوابة تكاملات WSO2 الديناميكية</h3>
                <p className="text-slate-600 leading-relaxed">
                  تعريف واختبار الموصلات الحكومية (وزارة التجارة، العدل، نفاذ، السجل الزراعي، المخالفات، سداد، البيئة) وربط مدخلاتها ومخرجاتها بدون كود.
                </p>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2 shadow-2xs">
                <div className="w-10 h-10 rounded-xl bg-[#E6F4EC] text-[#1B8354] flex items-center justify-center">
                  <Database className="w-5 h-5" />
                </div>
                <h3 className="font-extrabold text-sm text-slate-900">جاهزية التوسع المؤسسي</h3>
                <p className="text-slate-600 leading-relaxed">
                  بنية حديثة (TypeScript + Next.js 15 + PostgreSQL/Prisma) قابلة للتوسع نحو المسارات المتوازية، تصعيد SLA الآلي، وطوابير الرسائل المؤسسية.
                </p>
              </div>
            </div>

            {/* Grand Finale: Direct Live System Launchpad */}
            <div className="rounded-3xl bg-gradient-to-l from-[#0B4F32] via-[#115E3C] to-[#1B8354] text-white p-7 sm:p-9 shadow-lg space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-emerald-100 font-bold">
                    <Rocket className="w-3.5 h-3.5" />
                    الانتقال المباشر للاستعراض الحي أمام الإدارة العليا
                  </span>
                  <h2 className="text-2xl sm:text-3xl font-extrabold">
                    انطلق الآن لتجربة المنظومة الحية مباشرة
                  </h2>
                  <p className="text-sm text-emerald-100/90">
                    اختر الشاشة التي ترغب في بدء العرض العملي الحي منها بضغطة زر واحدة:
                  </p>
                </div>
                <NaamaOfficialLogo variant="white" size="lg" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                {[
                  {
                    href: "/",
                    title: "بوابة المستفيد الخارجية",
                    sub: "استعراض دليل الخدمات، الدخول بنفاذ، وتقديم طلب حي",
                    badge: "واجهة المستفيد",
                  },
                  {
                    href: "/admin/services",
                    title: "استوديو الخدمات والنماذج",
                    sub: "إنشاء خدمة جديدة، مصمم الحقول، والمحرر المتقدم",
                    badge: "لوحة الأدمن",
                  },
                  {
                    href: "/admin/rules",
                    title: "مكتبة القواعد العامة",
                    sub: "إدارة شروط الأهلية عبر الفئات الخمس ورموز ISIC",
                    badge: "محرك الأهلية",
                  },
                  {
                    href: "/admin/workflows",
                    title: "مصمم مسارات العمل",
                    sub: "المخطط التفاعلي وصلاحيات المراحل والإجراءات",
                    badge: "محرك BPM",
                  },
                ].map((card) => (
                  <Link
                    key={card.href}
                    href={card.href}
                    className="group rounded-2xl bg-white text-slate-900 p-4 hover:bg-emerald-50 transition shadow-md flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1.5">
                      <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#E6F4EC] text-[#146C43] font-extrabold text-[10px]">
                        {card.badge}
                      </span>
                      <div className="font-extrabold text-sm text-[#0B4F32] group-hover:text-[#1B8354] flex items-center justify-between">
                        <span>{card.title}</span>
                        <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-1" />
                      </div>
                      <p className="text-slate-600 text-[11px] leading-relaxed">{card.sub}</p>
                    </div>
                    <div className="text-[11px] font-extrabold text-[#1B8354] pt-2 border-t border-slate-100">
                      فتح الشاشة الحية ↗
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* 5. Official Slim Presentation Footer */}
      <footer className="bg-[#F3F5F4] border-t border-slate-200 py-3 px-4 sm:px-6 text-[11px] text-slate-500 shrink-0">
        <div className="max-w-[1400px] mx-auto flex flex-wrap items-center justify-between gap-2">
          <div>منصة نما دينامكس (NaamaDynamics) — العرض التنفيذي التفاعلي بهوية منصة نما المعتمدة</div>
          <div className="flex items-center gap-4 font-semibold">
            <Link href="/" className="hover:text-[#1B8354]">
              دليل الخدمات
            </Link>
            <Link href="/admin" className="hover:text-[#1B8354]">
              بوابة الأدمن
            </Link>
            <Link href="/admin/audit-logs" className="hover:text-[#1B8354]">
              سجل التدقيق
            </Link>
          </div>
        </div>
      </footer>

      {/* Slide Overview Grid Modal */}
      {overviewOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs p-4 sm:p-8 overflow-y-auto flex items-center justify-center">
          <div className="max-w-4xl w-full bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-3">
                <NaamaOfficialLogo size="sm" />
                <div>
                  <h2 className="font-extrabold text-base text-slate-900">فهرس محاور العرض التنفيذي</h2>
                  <p className="text-xs text-slate-500">اختر أي محور للانتقال المباشر إليه</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOverviewOpen(false)}
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              {SLIDES.map((s, i) => (
                <button
                  key={s.num}
                  type="button"
                  onClick={() => {
                    goSlide(i);
                    setOverviewOpen(false);
                  }}
                  className={`p-4 rounded-xl border-2 text-right transition cursor-pointer space-y-1.5 ${
                    i === slideIdx
                      ? "border-[#1B8354] bg-[#F0F7F4]"
                      : "border-slate-200 bg-white hover:border-emerald-300"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="px-2 py-0.5 rounded bg-[#0B4F32] text-white font-mono font-bold">
                      {s.num}
                    </span>
                    {i === slideIdx && (
                      <span className="text-[#1B8354] font-extrabold">الشريحة الحالية</span>
                    )}
                  </div>
                  <div className="font-extrabold text-sm text-slate-900">{s.shortTitle}</div>
                  <div className="text-slate-500 leading-snug">{s.badge}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
