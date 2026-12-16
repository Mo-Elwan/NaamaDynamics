import { prisma } from "./prisma";
import { ensureLookupsSeeded } from "./lookups-seed";
import { ensureDemoDataSeeded } from "./demo-seed";

let bootstrapped = false;
let bootstrapPromise: Promise<void> | null = null;

export async function ensureEnterpriseSeeded() {
  if (bootstrapped) return;
  if (!bootstrapPromise) {
    bootstrapPromise = runEnterpriseSeed().finally(() => {
      bootstrapPromise = null;
    });
  }
  return bootstrapPromise;
}

async function runEnterpriseSeed() {
  if (bootstrapped) return;

  // Fast-path: 1 parallel round-trip on cold start when DB is already seeded
  const [sysCount, lookupCount, complaintsSrv, paymentStage] = await Promise.all([
    prisma.ministrySystem.count(),
    prisma.lookupItem.count(),
    prisma.service.findUnique({
      where: { code: "GEN-REPORT-05" },
      select: { id: true },
    }),
    prisma.workflowStage.findFirst({
      where: { code: "AwaitingPayment" },
      select: { id: true },
    }),
  ]);
  if (sysCount > 0 && lookupCount > 0 && complaintsSrv && paymentStage) {
    bootstrapped = true;
    return;
  }

  await ensureLookupsSeeded();

  // 1. Seed Ministry Systems & SubGroups
  if (sysCount === 0) {
    const systemsData = [
      {
        code: "GENERAL",
        nameAr: "عام",
        nameEn: "General & Shared",
        description: "الإعدادات المشتركة وجداول الـ Lookups العامة لجميع أنظمة الوزارة",
        icon: "Globe",
        sortOrder: 1,
        subGroups: [
          { code: "GEN_SERVICES", nameAr: "الخدمات العامة", nameEn: "General Services", sortOrder: 1 },
          { code: "GEN_COMPLAINTS", nameAr: "البلاغات والاستفسارات", nameEn: "Inquiries", sortOrder: 2 },
        ],
      },
      {
        code: "ANAAM",
        nameAr: "أنعام",
        nameEn: "Anaam (Livestock)",
        description: "منظومة خدمات الثروة الحيوانية والتراخيص البيطرية والمحاجر والعيادات",
        icon: "Shield",
        sortOrder: 2,
        subGroups: [
          { code: "ANAAM_LICENSES", nameAr: "التراخيص", nameEn: "Licenses", sortOrder: 1 },
          { code: "ANAAM_CLINICS", nameAr: "أعمال العيادات", nameEn: "Clinics", sortOrder: 2 },
          { code: "ANAAM_LABS", nameAr: "أعمال المختبر", nameEn: "Labs", sortOrder: 3 },
          { code: "ANAAM_QUARANTINE", nameAr: "أعمال المحجر", nameEn: "Quarantine", sortOrder: 4 },
          { code: "ANAAM_SURVEY", nameAr: "أعمال المسح", nameEn: "Survey", sortOrder: 5 },
          { code: "ANAAM_EQUINE", nameAr: "أعمال الفروسية والإبل", nameEn: "Equine & Camels", sortOrder: 6 },
          { code: "ANAAM_OPERATIONAL", nameAr: "نظام التراخيص التشغيلية", nameEn: "Operational Permits", sortOrder: 7 },
        ],
      },
      {
        code: "HASAD",
        nameAr: "حصاد",
        nameEn: "Hasad",
        description: "خدمات المحاصيل والإنتاج الزراعي والمواسم",
        icon: "Sprout",
        sortOrder: 3,
        subGroups: [
          { code: "HASAD_CROPS", nameAr: "تراخيص المحاصيل", nameEn: "Crop Permits", sortOrder: 1 },
          { code: "HASAD_SUPPORT", nameAr: "دعم المزارعين", nameEn: "Farmer Support", sortOrder: 2 },
        ],
      },
      {
        code: "ZIRAIE",
        nameAr: "زراعي",
        nameEn: "Ziraie",
        description: "السجلات الزراعية والبيوت المحمية والمشاريع الزراعية",
        icon: "TreePine",
        sortOrder: 4,
        subGroups: [
          { code: "ZIR_RECORDS", nameAr: "السجلات الزراعية", nameEn: "Agri Records", sortOrder: 1 },
          { code: "ZIR_PROJECTS", nameAr: "المشاريع الزراعية", nameEn: "Agri Projects", sortOrder: 2 },
        ],
      },
      {
        code: "LABOR",
        nameAr: "العمالة",
        nameEn: "Agricultural Labor",
        description: "تأشيرات وطلبات العمالة الزراعية والرعوية",
        icon: "Users",
        sortOrder: 5,
        subGroups: [
          { code: "LAB_VISAS", nameAr: "طلبات العمالة الزراعية", nameEn: "Labor Visas", sortOrder: 1 },
          { code: "LAB_TRANSFERS", nameAr: "نقل الخدمات", nameEn: "Transfers", sortOrder: 2 },
        ],
      },
      {
        code: "LANDS",
        nameAr: "الأراضي",
        nameEn: "Agricultural Lands",
        description: "تخصيص وتأجير وإدارة الأراضي الزراعية والمنح",
        icon: "MapPin",
        sortOrder: 6,
        subGroups: [
          { code: "LND_LEASES", nameAr: "عقود تأجير الأراضي", nameEn: "Land Leases", sortOrder: 1 },
          { code: "LND_PERMITS", nameAr: "تصاريح استثمار الأراضي", nameEn: "Investment Permits", sortOrder: 2 },
        ],
      },
      {
        code: "WATER",
        nameAr: "المياه",
        nameEn: "Water Resources",
        description: "رخص مصادر المياه والآبار وعقود التوريد لمصانع المياه",
        icon: "Droplets",
        sortOrder: 7,
        subGroups: [
          { code: "WTR_SOURCES", nameAr: "رخص مصادر المياه", nameEn: "Water Source Licenses", sortOrder: 1 },
          { code: "WTR_SUPPLY", nameAr: "عقود التوريد والتعبئة", nameEn: "Supply Contracts", sortOrder: 2 },
        ],
      },
    ];

    for (const s of systemsData) {
      const created = await prisma.ministrySystem.create({
        data: {
          code: s.code,
          nameAr: s.nameAr,
          nameEn: s.nameEn,
          description: s.description,
          icon: s.icon,
          sortOrder: s.sortOrder,
          settings: JSON.stringify({
            defaultSla: "3-5 أيام",
            requestPrefix: s.code.slice(0, 3),
            emailNotifications: true,
          }),
        },
      });
      for (const sg of s.subGroups) {
        await prisma.systemSubGroup.create({
          data: {
            systemId: created.id,
            code: sg.code,
            nameAr: sg.nameAr,
            nameEn: sg.nameEn,
            sortOrder: sg.sortOrder,
          },
        });
      }
    }
  }

  const allSystems = await prisma.ministrySystem.findMany({ include: { subGroups: true } });
  const sysByCode = new Map(allSystems.map((s) => [s.code, s]));

  // Attach unlinked LookupTables to GENERAL system
  const generalSys = sysByCode.get("GENERAL");
  if (generalSys) {
    await prisma.lookupTable.updateMany({
      where: { systemId: null },
      data: { systemId: generalSys.id },
    });
  }

  // Ensure existing seeded admin email is updated automatically
  await prisma.groupMember.updateMany({
    where: { username: "m.alwan@mewa.gov.sa" },
    data: { username: "melwan@mewa.gov.sa" },
  });

  // 2. Seed Employee Groups & Members
  const grpCount = await prisma.employeeGroup.count();
  if (grpCount === 0) {
    const groupsData = [
      {
        code: "SYSTEM_ADMIN",
        nameAr: "مديرو النظام",
        nameEn: "System Administrators",
        scope: "ALL_BRANCHES",
        systemCode: "GENERAL",
        members: [
          { username: "melwan@mewa.gov.sa", displayName: "محمد عبدالرحيم علوان" },
          { username: "admin@naama.gov.sa", displayName: "مدير منصة نما" },
        ],
      },
      {
        code: "INITIAL_REVIEW_TEAM",
        nameAr: "فريق المراجعة الأولية",
        nameEn: "Initial Review Team",
        scope: "ALL_BRANCHES",
        systemCode: "GENERAL",
        members: [
          { username: "f.alotaibi@mewa.gov.sa", displayName: "فهد العتيبي" },
          { username: "s.alharbi@mewa.gov.sa", displayName: "م. سلمان الحربي" },
        ],
      },
      {
        code: "TECHNICAL_PROCESSING_TEAM",
        nameAr: "فريق المعالجة الفنية",
        nameEn: "Technical Processing Team",
        scope: "ALL_BRANCHES",
        systemCode: "ANAAM",
        members: [
          { username: "k.alqahtani@mewa.gov.sa", displayName: "م. خالد القحطاني" },
          { username: "n.aldossary@mewa.gov.sa", displayName: "نورة الدوسري" },
        ],
      },
      {
        code: "WATER_LICENSING_TEAM",
        nameAr: "إدارة رخص مصادر المياه",
        nameEn: "Water Licensing Directorate",
        scope: "DEPARTMENT",
        systemCode: "WATER",
        members: [{ username: "a.alghamdi@mewa.gov.sa", displayName: "م. عبدالعزيز الغامدي" }],
      },
    ];

    for (const g of groupsData) {
      const created = await prisma.employeeGroup.create({
        data: {
          code: g.code,
          nameAr: g.nameAr,
          nameEn: g.nameEn,
          scope: g.scope,
          systemId: sysByCode.get(g.systemCode)?.id || null,
        },
      });
      for (const m of g.members) {
        await prisma.groupMember.create({
          data: {
            groupId: created.id,
            username: m.username,
            displayName: m.displayName,
          },
        });
      }
    }
  }

  // 3. Seed Workflow Dictionaries (Stages, Actions, Statuses)
  const dictCount = await prisma.workflowDictItem.count();
  if (dictCount === 0) {
    const dicts = [
      // Actions
      { dictType: "ACTION", code: "APPROVE", nameAr: "قبول الطلب", nameEn: "Approve Request", color: "green" },
      { dictType: "ACTION", code: "FORWARD", nameAr: "إحالة للمعالجة الفنية", nameEn: "Forward to Technical", color: "green" },
      { dictType: "ACTION", code: "RETURN", nameAr: "إرجاع لمقدم الطلب", nameEn: "Return to Applicant", color: "amber" },
      { dictType: "ACTION", code: "HOLD", nameAr: "تعليق مؤقت", nameEn: "Put On Hold", color: "slate" },
      { dictType: "ACTION", code: "REJECT", nameAr: "رفض الطلب", nameEn: "Reject Request", color: "red" },
      { dictType: "ACTION", code: "RESUME", nameAr: "استئناف المعالجة", nameEn: "Resume Processing", color: "indigo" },
      // Statuses
      { dictType: "STATUS", code: "DRAFT", nameAr: "مسودة", nameEn: "Draft", color: "slate" },
      { dictType: "STATUS", code: "NEW", nameAr: "طلب جديد", nameEn: "New", color: "indigo" },
      { dictType: "STATUS", code: "IN_REVIEW", nameAr: "قيد المراجعة", nameEn: "Under Review", color: "indigo" },
      { dictType: "STATUS", code: "RETURNED", nameAr: "معاد للاستكمال", nameEn: "Returned for Update", color: "amber" },
      { dictType: "STATUS", code: "ON_HOLD", nameAr: "معلق مؤقتاً", nameEn: "On Hold", color: "slate" },
      { dictType: "STATUS", code: "COMPLETED", nameAr: "مقبول ومكتمل", nameEn: "Approved & Completed", color: "green" },
      { dictType: "STATUS", code: "REJECTED", nameAr: "مرفوض", nameEn: "Rejected", color: "red" },
      // Stages
      { dictType: "STAGE", code: "SubmittedNew", nameAr: "طلب جديد - بانتظار المراجعة", nameEn: "SubmittedNew", color: "indigo" },
      { dictType: "STAGE", code: "InitialReview", nameAr: "تحت المراجعة الأولية", nameEn: "InitialReview", color: "indigo" },
      { dictType: "STAGE", code: "TechnicalProcessing", nameAr: "تحت المعالجة الفنية", nameEn: "TechnicalProcessing", color: "indigo" },
      { dictType: "STAGE", code: "Wso2Verification", nameAr: "التحقق الآلي عبر WSO2", nameEn: "Wso2Verification", color: "indigo" },
      { dictType: "STAGE", code: "ReturnedForUpdate", nameAr: "معاد لمقدم الطلب للاستكمال", nameEn: "ReturnedForUpdate", color: "amber" },
      { dictType: "STAGE", code: "TemporarilyOnHold", nameAr: "معلق مؤقتاً", nameEn: "TemporarilyOnHold", color: "slate" },
      { dictType: "STAGE", code: "ApprovedCompleted", nameAr: "مقبول ومكتمل", nameEn: "ApprovedCompleted", color: "green" },
      { dictType: "STAGE", code: "RejectedFinal", nameAr: "مرفوض", nameEn: "RejectedFinal", color: "red" },
    ];
    await prisma.workflowDictItem.createMany({ data: dicts });
  }

  // 4. Seed Default State-Machine Workflow (matching Worflow.png)
  const wfCount = await prisma.workflow.count();
  let defaultWorkflowId: string | null = null;
  if (wfCount === 0) {
    const groups = await prisma.employeeGroup.findMany();
    const grpByCode = new Map(groups.map((g) => [g.code, g.id]));

    const stdWf = await prisma.workflow.create({
      data: {
        code: "StandardRequestWorkflow",
        nameAr: "مسار معالجة الطلبات القياسي",
        nameEn: "Standard Request Workflow",
        description: "المسار المعتمد لمعالجة طلبات الخدمات الإلكترونية بمراحل المراجعة والمعالجة الفنية",
        isDefault: true,
        isActive: true,
      },
    });
    defaultWorkflowId = stdWf.id;

    const stageDefs = [
      {
        order: 1,
        code: "SubmittedNew",
        nameAr: "طلب جديد - بانتظار المراجعة",
        nameEn: "SubmittedNew",
        actorType: "EMPLOYEE_GROUP",
        statusName: "طلب جديد",
        isStart: true,
        isEnd: false,
        allowApplicantCancel: true,
        actors: ["INITIAL_REVIEW_TEAM", "SYSTEM_ADMIN"],
        transitions: [
          { order: 1, actionCode: "FORWARD", actionNameAr: "إحالة للمراجعة الأولية", actionColor: "green", toStageCode: "InitialReview", toStageNameAr: "تحت المراجعة الأولية", requiresComment: false },
          { order: 2, actionCode: "RETURN", actionNameAr: "إرجاع لمقدم الطلب", actionColor: "amber", toStageCode: "ReturnedForUpdate", toStageNameAr: "معاد لمقدم الطلب للاستكمال", requiresComment: true },
          { order: 3, actionCode: "REJECT", actionNameAr: "رفض الطلب", actionColor: "red", toStageCode: "RejectedFinal", toStageNameAr: "مرفوض", requiresComment: true },
        ],
      },
      {
        order: 2,
        code: "InitialReview",
        nameAr: "تحت المراجعة الأولية",
        nameEn: "InitialReview",
        actorType: "EMPLOYEE_GROUP",
        statusName: "قيد المراجعة",
        isStart: false,
        isEnd: false,
        allowApplicantCancel: true,
        actors: ["INITIAL_REVIEW_TEAM", "SYSTEM_ADMIN"],
        transitions: [
          { order: 1, actionCode: "FORWARD", actionNameAr: "إحالة للمعالجة الفنية", actionColor: "green", toStageCode: "TechnicalProcessing", toStageNameAr: "تحت المعالجة الفنية", requiresComment: false },
          { order: 2, actionCode: "RETURN", actionNameAr: "إرجاع لمقدم الطلب", actionColor: "amber", toStageCode: "ReturnedForUpdate", toStageNameAr: "معاد لمقدم الطلب للاستكمال", requiresComment: true },
          { order: 3, actionCode: "REJECT", actionNameAr: "رفض الطلب", actionColor: "red", toStageCode: "RejectedFinal", toStageNameAr: "مرفوض", requiresComment: true },
        ],
      },
      {
        order: 3,
        code: "TechnicalProcessing",
        nameAr: "تحت المعالجة الفنية",
        nameEn: "TechnicalProcessing",
        actorType: "EMPLOYEE_GROUP",
        statusName: "تحت المعالجة الفنية",
        isStart: false,
        isEnd: false,
        allowApplicantCancel: false,
        actors: ["TECHNICAL_PROCESSING_TEAM", "WATER_LICENSING_TEAM", "SYSTEM_ADMIN"],
        transitions: [
          { order: 1, actionCode: "APPROVE", actionNameAr: "قبول الطلب", actionColor: "green", toStageCode: "ApprovedCompleted", toStageNameAr: "مقبول ومكتمل", requiresComment: false },
          { order: 2, actionCode: "RETURN", actionNameAr: "إرجاع لمقدم الطلب", actionColor: "amber", toStageCode: "ReturnedForUpdate", toStageNameAr: "معاد لمقدم الطلب للاستكمال", requiresComment: true },
          { order: 3, actionCode: "HOLD", actionNameAr: "تعليق مؤقت", actionColor: "slate", toStageCode: "TemporarilyOnHold", toStageNameAr: "معلق مؤقتاً", requiresComment: true },
          { order: 4, actionCode: "REJECT", actionNameAr: "رفض الطلب", actionColor: "red", toStageCode: "RejectedFinal", toStageNameAr: "مرفوض", requiresComment: true },
        ],
      },
      {
        order: 4,
        code: "ReturnedForUpdate",
        nameAr: "معاد لمقدم الطلب للاستكمال",
        nameEn: "ReturnedForUpdate",
        actorType: "APPLICANT",
        statusName: "معاد للاستكمال",
        isStart: false,
        isEnd: false,
        allowApplicantCancel: true,
        actors: [],
        transitions: [
          { order: 1, actionCode: "RESUBMIT", actionNameAr: "إعادة إرسال الطلب", actionColor: "green", toStageCode: "InitialReview", toStageNameAr: "تحت المراجعة الأولية", requiresComment: false },
        ],
      },
      {
        order: 5,
        code: "TemporarilyOnHold",
        nameAr: "معلق مؤقتاً",
        nameEn: "TemporarilyOnHold",
        actorType: "EMPLOYEE_GROUP",
        statusName: "معلق مؤقتاً",
        isStart: false,
        isEnd: false,
        allowApplicantCancel: true,
        actors: ["TECHNICAL_PROCESSING_TEAM", "SYSTEM_ADMIN"],
        transitions: [
          { order: 1, actionCode: "RESUME", actionNameAr: "استئناف المعالجة الفنية", actionColor: "green", toStageCode: "TechnicalProcessing", toStageNameAr: "تحت المعالجة الفنية", requiresComment: false },
          { order: 2, actionCode: "REJECT", actionNameAr: "رفض الطلب", actionColor: "red", toStageCode: "RejectedFinal", toStageNameAr: "مرفوض", requiresComment: true },
        ],
      },
      {
        order: 6,
        code: "ApprovedCompleted",
        nameAr: "مقبول ومكتمل",
        nameEn: "ApprovedCompleted",
        actorType: "EMPLOYEE_GROUP",
        statusName: "مقبول ومكتمل",
        isStart: false,
        isEnd: true,
        allowApplicantCancel: false,
        actors: [],
        transitions: [],
      },
      {
        order: 7,
        code: "RejectedFinal",
        nameAr: "مرفوض",
        nameEn: "RejectedFinal",
        actorType: "EMPLOYEE_GROUP",
        statusName: "مرفوض",
        isStart: false,
        isEnd: true,
        allowApplicantCancel: false,
        actors: [],
        transitions: [],
      },
    ];

    for (const st of stageDefs) {
      const createdStage = await prisma.workflowStage.create({
        data: {
          workflowId: stdWf.id,
          order: st.order,
          code: st.code,
          nameAr: st.nameAr,
          nameEn: st.nameEn,
          actorType: st.actorType,
          statusName: st.statusName,
          isStart: st.isStart,
          isEnd: st.isEnd,
          allowApplicantCancel: st.allowApplicantCancel,
        },
      });
      for (const tr of st.transitions) {
        await prisma.stageTransition.create({
          data: {
            fromStageId: createdStage.id,
            ...tr,
          },
        });
      }
      for (const grpCode of st.actors) {
        const gid = grpByCode.get(grpCode);
        if (gid) {
          await prisma.stageActor.create({
            data: { stageId: createdStage.id, groupId: gid },
          });
        }
      }
    }
  } else {
    const defWf = await prisma.workflow.findFirst({ where: { isDefault: true } });
    defaultWorkflowId = defWf?.id || null;
  }

  // Link existing unlinked Services to appropriate Systems, SubGroups & Default Workflow
  const waterSys = sysByCode.get("WATER");
  const anaamSys = sysByCode.get("ANAAM");
  const unlinkedServices = await prisma.service.findMany({ where: { systemId: null } });
  for (const srv of unlinkedServices) {
    const isWater = srv.code.includes("WATER") || srv.name.includes("مياه");
    const targetSys = isWater ? waterSys : anaamSys || generalSys;
    const targetSub = targetSys?.subGroups?.[0];
    await prisma.service.update({
      where: { id: srv.id },
      data: {
        systemId: targetSys?.id || null,
        subGroupId: targetSub?.id || null,
        workflowId: srv.workflowId || defaultWorkflowId,
      },
    });
  }

  // Seed WSO2 Connectors, 4 Demo Services (with Advanced Editor, Repeatable Tables & Maps), and Sample Requests if empty
  await ensureDemoDataSeeded(sysByCode, defaultWorkflowId);

  // Idempotently ensure StandardRequestWorkflow has AwaitingPayment stage + transition
  if (!paymentStage && defaultWorkflowId) {
    const stdStages = await prisma.workflowStage.findMany({
      where: { workflowId: defaultWorkflowId },
    });
    const hasPayStage = stdStages.some((s) => s.code === "AwaitingPayment");
    if (!hasPayStage) {
      await prisma.workflowStage.create({
        data: {
          workflowId: defaultWorkflowId,
          order: 8,
          code: "AwaitingPayment",
          nameAr: "بانتظار سداد الرسوم",
          nameEn: "AwaitingPayment",
          actorType: "BENEFICIARY",
          statusName: "بانتظار الدفع",
          beneficiaryStatus: "AWAITING_PAYMENT",
          notifications: JSON.stringify([
            {
              id: "notif-await-pay",
              enabled: true,
              recipientType: "BENEFICIARY",
              channels: ["IN_APP", "SMS", "EMAIL"],
              titleTemplate: "فاتورة سداد جديدة للطلب #{{request.requestNumber}}",
              bodyTemplate:
                "عزيزي {{applicant.fullName}}، تم إصدار فاتورة سداد رقم {{payment.invoiceNo}} بمبلغ {{payment.amount}} ريال لخدمة {{service.name}}. يرجى إتمام السداد عبر بوابة نما.",
            },
          ]),
          isStart: false,
          isEnd: false,
          allowApplicantCancel: false,
          transitions: {
            create: [
              {
                order: 1,
                actionCode: "PAYMENT_CONFIRMED",
                actionNameAr: "تأكيد السداد وإعادة الطلب للموظف",
                actionColor: "green",
                toStageCode: "TechnicalProcessing",
                toStageNameAr: "تحت المعالجة الفنية",
                requiresComment: false,
              },
            ],
          },
        },
      });
      const initialReviewStage = stdStages.find((s) => s.code === "InitialReview");
      if (initialReviewStage) {
        await prisma.stageTransition.create({
          data: {
            fromStageId: initialReviewStage.id,
            order: 4,
            actionCode: "SEND_TO_PAYMENT",
            actionNameAr: "اعتماد مبدئي وإحالة للدفع",
            actionColor: "indigo",
            toStageCode: "AwaitingPayment",
            toStageNameAr: "بانتظار سداد الرسوم",
            requiresComment: false,
          },
        });
      }
    }
  }

  bootstrapped = true;
}
