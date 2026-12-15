import { prisma } from "./prisma";
import { packFormSchema, unpackFormSchema } from "./rules-engine";
import type { BusinessRule, FormStep, WorkflowStepDef } from "./types";

interface SysMapEntry {
  id: string;
  code: string;
  subGroups: Array<{ id: string; code: string }>;
}

/**
 * Idempotently seeds WSO2 connectors, realistic Naama demo services (showcasing
 * cascading lookups, repeatable tables with duplicate prevention, interactive maps,
 * and Advanced Editor business rules), and sample requests whenever the database is empty.
 */
export async function ensureDemoDataSeeded(
  sysByCode: Map<string, SysMapEntry>,
  defaultWorkflowId: string | null
) {
  // 1. Seed WSO2 Connectors if empty
  const connCount = await prisma.wso2Connector.count();
  if (connCount === 0) {
    await prisma.wso2Connector.createMany({
      data: [
        {
          id: "wso2-cr-verify",
          name: "التحقق من السجل التجاري (WSO2 - وزارة التجارة)",
          description:
            "التحقق اللحظي من حالة السجل التجاري والنشاط المضاف عبر بوابة التكامل WSO2 API Manager",
          baseUrl: "INTERNAL_MOCK",
          endpointPath: "/api/mock-wso2/cr-verify",
          httpMethod: "POST",
          authType: "OAUTH2",
          authConfig: JSON.stringify({
            tokenUrl: "https://gw.naama.gov.sa/oauth2/token",
            clientId: "naama-dynamics-client",
            scope: "cr.read",
          }),
          requestTemplate: JSON.stringify(
            {
              crNumber: "{{applicant.crNumber}}",
              nationalId: "{{applicant.nationalId}}",
              entityName: "{{applicant.orgName}}",
            },
            null,
            2
          ),
          responseMapping: JSON.stringify([
            { sourcePath: "data.crStatus", targetKey: "cr_status", label: "حالة السجل التجاري" },
            { sourcePath: "data.expiryDate", targetKey: "cr_expiry", label: "تاريخ انتهاء السجل" },
          ]),
        },
        {
          id: "wso2-env-check",
          name: "التحقق من الامتثال البيئي (WSO2 - NCEC)",
          description:
            "الاستعلام عن حالة الامتثال البيئي للمنشأة لدى المركز الوطني للرقابة على الالتزام البيئي عبر WSO2",
          baseUrl: "INTERNAL_MOCK",
          endpointPath: "/api/mock-wso2/env-check",
          httpMethod: "POST",
          authType: "OAUTH2",
          authConfig: JSON.stringify({
            tokenUrl: "https://gw.naama.gov.sa/oauth2/token",
            clientId: "naama-dynamics-client",
            scope: "ncec.verify",
          }),
          requestTemplate: JSON.stringify(
            {
              nationalId: "{{applicant.nationalId}}",
              region: "{{form.region}}",
              facilityName: "{{form.facility_name}}",
            },
            null,
            2
          ),
          responseMapping: JSON.stringify([
            { sourcePath: "data.complianceStatus", targetKey: "env_status", label: "حالة الامتثال البيئي" },
            { sourcePath: "data.clearanceCode", targetKey: "env_clearance", label: "رمز التصريح البيئي" },
          ]),
        },
        {
          id: "wso2-issue-cert",
          name: "إصدار الشهادة / التصريح الإلكتروني (WSO2)",
          description: "إصدار رقم الشهادة النهائية وتوثيقها إلكترونياً وإشعار المستفيد عبر WSO2",
          baseUrl: "INTERNAL_MOCK",
          endpointPath: "/api/mock-wso2/issue-certificate",
          httpMethod: "POST",
          authType: "OAUTH2",
          authConfig: JSON.stringify({
            tokenUrl: "https://gw.naama.gov.sa/oauth2/token",
            clientId: "naama-dynamics-client",
            scope: "certs.issue",
          }),
          requestTemplate: JSON.stringify(
            {
              requestNumber: "{{request.requestNumber}}",
              applicantName: "{{applicant.fullName}}",
              nationalId: "{{applicant.nationalId}}",
            },
            null,
            2
          ),
          responseMapping: JSON.stringify([
            { sourcePath: "data.certificateNumber", targetKey: "certificate_no", label: "رقم الشهادة الصادرة" },
            { sourcePath: "data.issuedAt", targetKey: "issued_at", label: "تاريخ الإصدار" },
          ]),
        },
      ],
      skipDuplicates: true,
    });
  }

  // Ensure the 4 Lifecycle API Demo Connectors exist (idempotent)
  await prisma.wso2Connector.createMany({
    data: [
      {
        id: "wso2-deed-verify",
        name: "التحقق اللحظي من صك الملكية (WSO2 - وزارة العدل)",
        description:
          "يتحقق من سريان صك الملكية ومطابقته لمقدم الطلب (يُرجع خطأ مانع إذا بدأ الرقم بـ 000 للتجربة)",
        baseUrl: "INTERNAL_MOCK",
        endpointPath: "/api/mock-wso2/deed-verify",
        httpMethod: "POST",
        authType: "OAUTH2",
        authConfig: JSON.stringify({ scope: "moj.deeds" }),
        requestTemplate: JSON.stringify(
          {
            deedNumber: "{{form.deed_number}}",
            nationalId: "{{applicant.nationalId}}",
            applicantName: "{{applicant.fullName}}",
          },
          null,
          2
        ),
        responseMapping: JSON.stringify([
          { sourcePath: "data.deedStatus", targetKey: "deed_status", label: "حالة الصك" },
          { sourcePath: "data.deedArea", targetKey: "deed_area", label: "مساحة الصك" },
        ]),
      },
      {
        id: "wso2-pre-submit-elig",
        name: "بوابة التحقق من الأهلية قبل الحفظ (WSO2 - أنعام)",
        description:
          "فحص عدم وجود مخالفات أو طلب مكرر قبل حفظ الطلب (يمنع الحفظ إذا احتوى اسم المشروع على كلمة 'مخالف' أو بدأ الصك بـ 999)",
        baseUrl: "INTERNAL_MOCK",
        endpointPath: "/api/mock-wso2/pre-submit-eligibility",
        httpMethod: "POST",
        authType: "OAUTH2",
        authConfig: JSON.stringify({ scope: "anaam.eligibility" }),
        requestTemplate: JSON.stringify(
          {
            nationalId: "{{applicant.nationalId}}",
            projectName: "{{form.project_name}}",
            deedNumber: "{{form.deed_number}}",
          },
          null,
          2
        ),
        responseMapping: JSON.stringify([
          { sourcePath: "data.clearanceRef", targetKey: "eligibility_ref", label: "مرجع الأهلية" },
        ]),
      },
      {
        id: "wso2-post-submit-sadad",
        name: "إصدار فاتورة سداد تلقائياً بعد الإرسال (WSO2 - SADAD)",
        description:
          "يُصدر فاتورة سداد برقم الطلب بعد الحفظ مباشرةً ويحفظ رقم الفاتورة والمبلغ في الطلب",
        baseUrl: "INTERNAL_MOCK",
        endpointPath: "/api/mock-wso2/post-submit-sadad",
        httpMethod: "POST",
        authType: "OAUTH2",
        authConfig: JSON.stringify({ scope: "sadad.issue" }),
        requestTemplate: JSON.stringify(
          {
            requestNumber: "{{request.requestNumber}}",
            nationalId: "{{applicant.nationalId}}",
          },
          null,
          2
        ),
        responseMapping: JSON.stringify([
          { sourcePath: "data.invoiceNumber", targetKey: "sadad_invoice", label: "رقم فاتورة سداد" },
          { sourcePath: "data.amount", targetKey: "sadad_amount", label: "مبلغ الفاتورة" },
        ]),
      },
      {
        id: "wso2-fetch-livestock",
        name: "جلب سجل الحيوانات المسجلة للمستفيد (WSO2 - أنعام Array)",
        description:
          "يسترجع مصفوفة الحيوانات المسجلة باسم المستفيد لتعبئة جدول القسم المتعدد تلقائياً",
        baseUrl: "INTERNAL_MOCK",
        endpointPath: "/api/mock-wso2/fetch-livestock",
        httpMethod: "POST",
        authType: "OAUTH2",
        authConfig: JSON.stringify({ scope: "anaam.livestock" }),
        requestTemplate: JSON.stringify({ nationalId: "{{applicant.nationalId}}" }, null, 2),
        responseMapping: JSON.stringify([
          { sourcePath: "data.animals", targetKey: "sec-animals", label: "قائمة الحيوانات" },
        ]),
      },
    ],
    skipDuplicates: true,
  });

  const anaamApiLifecycleRules: BusinessRule[] = [
    {
      id: "rule-api-deed-verify",
      name: "التحقق اللحظي من صك الملكية عبر وزارة العدل (جرّب 000 لاختبار رسالة الخطأ)",
      enabled: true,
      trigger: "ON_FIELD_CHANGE",
      triggerFieldKey: "deed_number",
      logic: "AND",
      conditions: [
        {
          id: "c-deed-ne",
          source: "FIELD",
          fieldKey: "deed_number",
          operator: "is_not_empty",
          value: "",
        },
      ],
      actions: [
        {
          id: "a-deed-api",
          type: "CALL_API",
          targetType: "FIELD",
          targetId: "",
          apiConfig: {
            connectorId: "wso2-deed-verify",
            endpointPath: "/api/mock-wso2/deed-verify",
            httpMethod: "POST",
            requestBodyTemplate: JSON.stringify(
              {
                deedNumber: "{{form.deed_number}}",
                nationalId: "{{applicant.nationalId}}",
                applicantName: "{{applicant.fullName}}",
              },
              null,
              2
            ),
            successPath: "data.valid",
            successValue: "true",
            errorMessagePath: "data.errorMessage",
            onFailurePolicy: "BLOCK",
            responseMappings: [
              {
                sourcePath: "data.deedStatus",
                targetKind: "OUTPUT",
                targetKey: "deed_status",
                label: "حالة التحقق من الصك",
              },
            ],
          },
        },
      ],
    },
    {
      id: "rule-api-pre-submit-elig",
      name: "بوابة التحقق من الأهلية قبل الحفظ (جرّب كلمة 'مخالف' في اسم المشروع لمنع الحفظ)",
      enabled: true,
      trigger: "BEFORE_SUBMIT",
      logic: "AND",
      conditions: [],
      actions: [
        {
          id: "a-elig-api",
          type: "CALL_API",
          targetType: "FIELD",
          targetId: "",
          apiConfig: {
            connectorId: "wso2-pre-submit-elig",
            endpointPath: "/api/mock-wso2/pre-submit-eligibility",
            httpMethod: "POST",
            requestBodyTemplate: JSON.stringify(
              {
                nationalId: "{{applicant.nationalId}}",
                projectName: "{{form.project_name}}",
                deedNumber: "{{form.deed_number}}",
              },
              null,
              2
            ),
            successPath: "data.eligible",
            successValue: "true",
            errorMessagePath: "data.errorMessage",
            onFailurePolicy: "BLOCK",
            responseMappings: [
              {
                sourcePath: "data.clearanceRef",
                targetKind: "OUTPUT",
                targetKey: "eligibility_ref",
                label: "مرجع التحقق من الأهلية قبل الحفظ",
              },
            ],
          },
        },
      ],
    },
    {
      id: "rule-api-post-submit-sadad",
      name: "إصدار فاتورة سداد تلقائياً بعد حفظ الطلب (WSO2)",
      enabled: true,
      trigger: "AFTER_SUBMIT",
      logic: "AND",
      conditions: [],
      actions: [
        {
          id: "a-sadad-api",
          type: "CALL_API",
          targetType: "FIELD",
          targetId: "",
          apiConfig: {
            connectorId: "wso2-post-submit-sadad",
            endpointPath: "/api/mock-wso2/post-submit-sadad",
            httpMethod: "POST",
            requestBodyTemplate: JSON.stringify(
              {
                requestNumber: "{{request.requestNumber}}",
                nationalId: "{{applicant.nationalId}}",
              },
              null,
              2
            ),
            successPath: "data.issued",
            successValue: "true",
            errorMessagePath: "data.errorMessage",
            onFailurePolicy: "WARN_ONLY",
            responseMappings: [
              {
                sourcePath: "data.invoiceNumber",
                targetKind: "OUTPUT",
                targetKey: "sadad_invoice",
                label: "رقم فاتورة سداد",
              },
              {
                sourcePath: "data.amount",
                targetKind: "OUTPUT",
                targetKey: "sadad_amount",
                label: "مبلغ الفاتورة",
              },
            ],
          },
        },
      ],
    },
  ];

  // 2. Seed Demo Services if empty (or upgrade ANAAM-PROJ-02 with the new API lifecycle demo rules)
  const srvCount = await prisma.service.count();
  if (srvCount > 0) {
    const existingAnaam = await prisma.service.findUnique({ where: { code: "ANAAM-PROJ-02" } });
    if (existingAnaam) {
      const unpacked = unpackFormSchema(existingAnaam.formSchema);
      const hasApiRules = unpacked.businessRules.some((r) => r.id === "rule-api-pre-submit-elig");
      if (!hasApiRules) {
        await prisma.service.update({
          where: { id: existingAnaam.id },
          data: {
            formSchema: packFormSchema(unpacked.steps, [
              ...unpacked.businessRules,
              ...anaamApiLifecycleRules,
            ]),
          },
        });
      }
    }
    return;
  }

  const waterSys = sysByCode.get("WATER");
  const anaamSys = sysByCode.get("ANAAM");
  const ziraieSys = sysByCode.get("ZIRAIE");

  const defaultWfSteps: WorkflowStepDef[] = [
    {
      id: "wf-1",
      name: "مراجعة وتدقيق الطلب",
      type: "HUMAN",
      assignedRole: "فريق المراجعة الأولية",
      description: "التأكد من اكتمال البيانات والمرفقات المطلوبة.",
      allowReturn: true,
    },
    {
      id: "wf-2",
      name: "التحقق الآلي عبر WSO2",
      type: "WSO2",
      connectorId: "wso2-cr-verify",
      description: "التحقق من السجل التجاري والامتثال البيئي.",
    },
    {
      id: "wf-3",
      name: "الاعتماد النهائي وإصدار الترخيص",
      type: "HUMAN",
      assignedRole: "مدير الإدارة المختصة",
      description: "اعتماد الطلب وإصدار الوثيقة الإلكترونية.",
      allowReturn: true,
    },
  ];

  // SERVICE 1: Water Source Certification
  const waterSteps: FormStep[] = [
    {
      id: "step-water-1",
      title: "بيانات المصنع والموقع",
      sections: [
        {
          id: "sec-water-factory",
          title: "بيانات المصنع الأساسية",
          description: "أدخل بيانات مصنع المياه المعبأة والمنطقة والمحافظة.",
          fields: [
            {
              id: "fld-w-name",
              key: "facility_name",
              label: "اسم المصنع",
              type: "text",
              required: true,
              maxLength: 120,
              colSpan: 2,
            },
            {
              id: "fld-w-cr",
              key: "cr_number",
              label: "رقم السجل التجاري",
              type: "text",
              required: true,
              validationPreset: "SA_CR_NUMBER",
              maxLength: 10,
              colSpan: 1,
            },
            {
              id: "fld-w-region",
              key: "region",
              label: "المنطقة",
              type: "dynamic_select",
              dynamicSourceType: "LOOKUP",
              lookupCategory: "regions",
              required: true,
              colSpan: 1,
            },
            {
              id: "fld-w-gov",
              key: "governorate",
              label: "المحافظة",
              type: "dynamic_select",
              dynamicSourceType: "LOOKUP",
              lookupCategory: "governorates",
              dependsOnFieldKey: "region",
              required: true,
              colSpan: 1,
            },
            {
              id: "fld-w-wso2",
              key: "cr_live_status",
              label: "حالة السجل التجاري (مباشر من WSO2)",
              type: "integration_display",
              readonlySourceType: "WSO2",
              integrationConnectorId: "wso2-cr-verify",
              integrationEndpoint: "/api/mock-wso2/cr-verify",
              integrationResponsePath: "data.crStatus",
              required: false,
              colSpan: 1,
            },
            {
              id: "fld-w-map",
              key: "factory_location",
              label: "تحديد موقع المصنع على الخريطة",
              type: "map",
              required: false,
              allowMultipleCoords: false,
              colSpan: 3,
            },
          ],
        },
      ],
    },
    {
      id: "step-water-2",
      title: "بيانات مصدر المياه والمرفقات",
      sections: [
        {
          id: "sec-water-source",
          title: "تفاصيل مصدر المياه",
          description: "حدد نوع مصدر المياه والطاقة الإنتاجية اليومية وأرفق الرخصة.",
          fields: [
            {
              id: "fld-w-src",
              key: "water_source_type",
              label: "نوع مصدر المياه",
              type: "select",
              options: ["بئر مرخصة", "شبكة مياه محلاة", "عقد توريد مع شركة مياه"],
              required: true,
              colSpan: 1,
            },
            {
              id: "fld-w-cap",
              key: "daily_capacity",
              label: "الطاقة الإنتاجية اليومية (م³)",
              type: "number",
              required: true,
              colSpan: 1,
            },
            {
              id: "fld-w-date",
              key: "inspection_date",
              label: "التاريخ المفضل للزيارة الميدانية",
              type: "date",
              required: true,
              colSpan: 1,
            },
            {
              id: "fld-w-file",
              key: "license_attachment",
              label: "صورة رخصة البئر أو عقد التوريد",
              type: "file",
              required: true,
              colSpan: 3,
            },
          ],
        },
      ],
    },
  ];

  // SERVICE 2: Anaam Livestock Project (Showcases Advanced Editor + Repeatable Table + Map!)
  const anaamSteps: FormStep[] = [
    {
      id: "step-anaam-1",
      title: "بيانات المشروع وصك الملكية",
      sections: [
        {
          id: "sec-anaam-ownership",
          title: "نوع وثيقة الملكية",
          description: "اختر نوع الصك أو العقد لتظهر لك الحقول الخاصة به تلقائياً عبر المحرر المتقدم.",
          fields: [
            {
              id: "fld-a-name",
              key: "project_name",
              label: "اسم المشروع الحيواني",
              type: "text",
              required: true,
              maxLength: 150,
              colSpan: 2,
            },
            {
              id: "fld-a-own",
              key: "ownership_type",
              label: "نوع صك الملكية",
              type: "select",
              options: ["صك ملكية", "عقد إيجار", "حصر ورثة", "وكيل ورثة"],
              required: true,
              colSpan: 1,
            },
          ],
        },
        {
          id: "sec-deed",
          title: "بيانات صك الملكية",
          description: "أدخل تفاصيل صك الملكية الإلكتروني.",
          fields: [
            {
              id: "fld-deed-no",
              key: "deed_number",
              label: "رقم صك الملكية",
              type: "text",
              required: true,
              validationPreset: "NUMBERS_ONLY",
              maxLength: 20,
              colSpan: 1,
            },
            {
              id: "fld-deed-date",
              key: "deed_date",
              label: "تاريخ إصدار الصك",
              type: "date",
              required: true,
              colSpan: 1,
            },
            {
              id: "fld-deed-file",
              key: "deed_attachment",
              label: "مرفق صك الملكية",
              type: "file",
              required: true,
              colSpan: 1,
            },
          ],
        },
        {
          id: "sec-lease",
          title: "بيانات عقد الإيجار",
          description: "أدخل بيانات عقد الإيجار الموثق في منصة إيجار.",
          fields: [
            {
              id: "fld-lease-no",
              key: "lease_number",
              label: "رقم عقد الإيجار",
              type: "text",
              required: true,
              maxLength: 30,
              colSpan: 1,
            },
            {
              id: "fld-lease-end",
              key: "lease_end_date",
              label: "تاريخ انتهاء العقد",
              type: "date",
              required: true,
              colSpan: 1,
            },
            {
              id: "fld-lease-file",
              key: "lease_attachment",
              label: "مرفق عقد الإيجار",
              type: "file",
              required: true,
              colSpan: 1,
            },
          ],
        },
        {
          id: "sec-heirs",
          title: "بيانات صك حصر الورثة",
          description: "أدخل بيانات صك حصر الورثة وموافقة الورثة.",
          fields: [
            {
              id: "fld-heirs-no",
              key: "heirs_deed_number",
              label: "رقم صك حصر الورثة",
              type: "text",
              required: true,
              maxLength: 25,
              colSpan: 1,
            },
            {
              id: "fld-heirs-count",
              key: "heirs_count",
              label: "عدد الورثة",
              type: "number",
              required: true,
              colSpan: 1,
            },
            {
              id: "fld-heirs-file",
              key: "heirs_attachment",
              label: "مرفق صك حصر الورثة",
              type: "file",
              required: true,
              colSpan: 1,
            },
          ],
        },
        {
          id: "sec-agent",
          title: "بيانات وكيل الورثة والوكالة الشرعية",
          description: "أدخل رقم الوكالة الشرعية السارية وبيانات الوكيل.",
          fields: [
            {
              id: "fld-agent-no",
              key: "agency_number",
              label: "رقم الوكالة الشرعية",
              type: "text",
              required: true,
              validationPreset: "NUMBERS_ONLY",
              maxLength: 20,
              colSpan: 1,
            },
            {
              id: "fld-agent-id",
              key: "agent_national_id",
              label: "رقم هوية الوكيل",
              type: "text",
              required: true,
              validationPreset: "SA_NATIONAL_ID",
              maxLength: 10,
              colSpan: 1,
            },
            {
              id: "fld-agent-file",
              key: "agency_attachment",
              label: "مرفق الوكالة الشرعية",
              type: "file",
              required: true,
              colSpan: 1,
            },
          ],
        },
      ],
    },
    {
      id: "step-anaam-2",
      title: "بيانات الحيوانات والموقع الجغرافي",
      sections: [
        {
          id: "sec-animals",
          title: "بيانات الحيوانات",
          description: "أضف أنواع الحيوانات وأعدادها (يمنع تكرار نفس نوع الحيوان مرتين).",
          isRepeatable: true,
          addButtonLabel: "إضافة إلى بيانات الحيوانات",
          fields: [
            {
              id: "fld-animal-type",
              key: "animal_type",
              label: "نوع الحيوان",
              type: "select",
              options: ["إبل", "أغنام", "ماعز", "أبقار", "خيول"],
              required: true,
              preventDuplicate: true,
              colSpan: 2,
            },
            {
              id: "fld-animal-count",
              key: "animal_count",
              label: "العدد",
              type: "number",
              required: true,
              colSpan: 1,
            },
          ],
        },
        {
          id: "sec-anaam-map",
          title: "إحداثيات حدود المشروع",
          description: "حدد إحداثية واحدة أو أكثر لحدود المشروع الحيواني على الخريطة.",
          fields: [
            {
              id: "fld-anaam-coords",
              key: "project_coords",
              label: "إحداثيات موقع المشروع",
              type: "map",
              required: false,
              allowMultipleCoords: true,
              colSpan: 3,
            },
          ],
        },
      ],
    },
  ];

  const anaamRules: BusinessRule[] = [
    {
      id: "rule-deed",
      name: "إظهار قسم صك الملكية",
      enabled: true,
      logic: "AND",
      conditions: [
        { id: "c1", source: "FIELD", fieldKey: "ownership_type", operator: "equals", value: "صك ملكية" },
      ],
      actions: [{ id: "a1", type: "SHOW", targetType: "SECTION", targetId: "sec-deed" }],
    },
    {
      id: "rule-lease",
      name: "إظهار قسم عقد الإيجار",
      enabled: true,
      logic: "AND",
      conditions: [
        { id: "c2", source: "FIELD", fieldKey: "ownership_type", operator: "equals", value: "عقد إيجار" },
      ],
      actions: [{ id: "a2", type: "SHOW", targetType: "SECTION", targetId: "sec-lease" }],
    },
    {
      id: "rule-heirs",
      name: "إظهار قسم حصر الورثة",
      enabled: true,
      logic: "AND",
      conditions: [
        { id: "c3", source: "FIELD", fieldKey: "ownership_type", operator: "equals", value: "حصر ورثة" },
      ],
      actions: [{ id: "a3", type: "SHOW", targetType: "SECTION", targetId: "sec-heirs" }],
    },
    {
      id: "rule-agent",
      name: "إظهار قسم وكيل الورثة",
      enabled: true,
      logic: "AND",
      conditions: [
        { id: "c4", source: "FIELD", fieldKey: "ownership_type", operator: "equals", value: "وكيل ورثة" },
      ],
      actions: [{ id: "a4", type: "SHOW", targetType: "SECTION", targetId: "sec-agent" }],
    },
    ...anaamApiLifecycleRules,
  ];

  // SERVICE 3: Veterinary Clinic License
  const vetSteps: FormStep[] = [
    {
      id: "step-vet-1",
      title: "بيانات العيادة البيطرية",
      sections: [
        {
          id: "sec-vet-main",
          title: "البيانات الأساسية للعيادة",
          description: "أدخل بيانات العيادة البيطرية وموقعها وبيانات الطبيب المشرف.",
          fields: [
            {
              id: "fld-v-name",
              key: "clinic_name",
              label: "اسم العيادة البيطرية",
              type: "text",
              required: true,
              maxLength: 120,
              colSpan: 2,
            },
            {
              id: "fld-v-mobile",
              key: "contact_mobile",
              label: "رقم جوال التواصل",
              type: "text",
              required: true,
              validationPreset: "SA_MOBILE",
              maxLength: 10,
              colSpan: 1,
            },
            {
              id: "fld-v-region",
              key: "region",
              label: "المنطقة",
              type: "dynamic_select",
              dynamicSourceType: "LOOKUP",
              lookupCategory: "regions",
              required: true,
              colSpan: 1,
            },
            {
              id: "fld-v-gov",
              key: "governorate",
              label: "المحافظة",
              type: "dynamic_select",
              dynamicSourceType: "LOOKUP",
              lookupCategory: "governorates",
              dependsOnFieldKey: "region",
              required: true,
              colSpan: 1,
            },
            {
              id: "fld-v-type",
              key: "clinic_type",
              label: "تصنيف العيادة",
              type: "select",
              options: ["عيادة بيطرية عامة", "مستشفى بيطري متكامل", "عيادة متنقلة"],
              required: true,
              colSpan: 1,
            },
          ],
        },
      ],
    },
  ];

  // SERVICE 4: Electronic Agricultural Record
  const ziraieSteps: FormStep[] = [
    {
      id: "step-zir-1",
      title: "بيانات المزرعة والسجل الزراعي",
      sections: [
        {
          id: "sec-zir-main",
          title: "بيانات المزرعة",
          description: "أدخل بيانات المزرعة والنشاط الزراعي الرئيسي.",
          fields: [
            {
              id: "fld-z-name",
              key: "farm_name",
              label: "اسم المزرعة",
              type: "text",
              required: true,
              maxLength: 120,
              colSpan: 2,
            },
            {
              id: "fld-z-area",
              key: "farm_area",
              label: "المساحة الإجمالية (هكتار)",
              type: "number",
              required: true,
              colSpan: 1,
            },
            {
              id: "fld-z-region",
              key: "region",
              label: "المنطقة",
              type: "dynamic_select",
              dynamicSourceType: "LOOKUP",
              lookupCategory: "regions",
              required: true,
              colSpan: 1,
            },
            {
              id: "fld-z-gov",
              key: "governorate",
              label: "المحافظة",
              type: "dynamic_select",
              dynamicSourceType: "LOOKUP",
              lookupCategory: "governorates",
              dependsOnFieldKey: "region",
              required: true,
              colSpan: 1,
            },
            {
              id: "fld-z-activity",
              key: "activity",
              label: "النشاط الزراعي",
              type: "dynamic_select",
              dynamicSourceType: "LOOKUP",
              lookupCategory: "activities",
              required: true,
              colSpan: 1,
            },
          ],
        },
      ],
    },
  ];

  const createdWater = await prisma.service.create({
    data: {
      code: "WATER-CERT-01",
      name: "إصدار تصديق مصدر المياه لمصانع المياه المعبأة",
      nameEn: "Water Source Certification",
      description:
        "خدمة إلكترونية تتيح لمصانع المياه المعبأة التقدم بطلب تصديق مصدر المياه والتحقق الآلي عبر بوابة التكامل WSO2.",
      overview:
        "تهدف هذه الخدمة إلى توثيق واعتماد مصادر المياه المستخدمة في مصانع المياه المعبأة والتأكد من مطابقتها للاشتراطات الفنية والبيئية المعتمدة من الوزارة.",
      processingMechanism:
        "1. تعبئة بيانات المصنع ومصدر المياه وتحديد الموقع على الخريطة. 2. التحقق الآلي من السجل التجاري عبر WSO2. 3. مراجعة واعتماد المختصين وإصدار الشهادة الإلكترونية.",
      beneficiaryTypes: JSON.stringify(["BUSINESS", "GOVERNMENT"]),
      tags: JSON.stringify(["المياه", "تراخيص", "قطاع أعمال"]),
      slaDuration: "3 أيام عمل",
      responseTime: "فوري",
      fees: "مجاناً",
      launchDate: "1447/01/01",
      requiredDocs: JSON.stringify([
        "سجل تجاري ساري المفعول يتضمن نشاط تعبئة المياه",
        "رخصة البئر أو عقد التوريد المعتمد",
      ]),
      terms: JSON.stringify([
        "أتعهد بصحة جميع البيانات والمستندات المدخلة في هذا الطلب.",
        "الالتزام بكافة اشتراطات نظام المياه ولائحته التنفيذية.",
      ]),
      formSchema: packFormSchema(waterSteps, []),
      workflowSteps: JSON.stringify(defaultWfSteps),
      systemId: waterSys?.id || null,
      subGroupId: waterSys?.subGroups?.[0]?.id || null,
      workflowId: defaultWorkflowId,
      status: "PUBLISHED",
      version: 1,
    },
  });

  const createdAnaam = await prisma.service.create({
    data: {
      code: "ANAAM-PROJ-02",
      name: "ترخيص مشروع إنتاج حيواني (أنعام)",
      nameEn: "Livestock Production Project License",
      description:
        "إصدار ترخيص لمشاريع الإنتاج الحيواني مع تحديد نوع صك الملكية ديناميكياً، وإضافة جدول الحيوانات، وتحديد إحداثيات الموقع على الخريطة.",
      overview:
        "تتيح الخدمة للأفراد والمنشآت إصدار تراخيص مشاريع الثروة الحيوانية بطريقة ديناميكية بالكامل تشمل التحقق من وثائق الملكية وجدول أعداد الحيوانات.",
      processingMechanism:
        "يتم تقديم الطلب وتعبئة وثيقة الملكية وجدول الحيوانات وإحداثيات الموقع، ثم مراجعة الطلب عبر فريق أنعام وإصدار الترخيص.",
      beneficiaryTypes: JSON.stringify(["INDIVIDUAL", "BUSINESS"]),
      tags: JSON.stringify(["أنعام", "ثروة حيوانية", "تراخيص"]),
      slaDuration: "5 أيام عمل",
      responseTime: "فوري",
      fees: "مجاناً",
      launchDate: "1447/02/15",
      requiredDocs: JSON.stringify([
        "صك الملكية أو عقد الإيجار أو صك حصر الورثة",
        "إحداثيات موقع المشروع الحيواني",
      ]),
      terms: JSON.stringify([
        "أتعهد بصحة بيانات أعداد الحيوانات وموقع المشروع.",
        "الالتزام بالضوابط البيطرية والوقائية المعتمدة لدى الوزارة.",
      ]),
      formSchema: packFormSchema(anaamSteps, anaamRules),
      workflowSteps: JSON.stringify(defaultWfSteps),
      systemId: anaamSys?.id || null,
      subGroupId: anaamSys?.subGroups?.[0]?.id || null,
      workflowId: defaultWorkflowId,
      status: "PUBLISHED",
      version: 1,
    },
  });

  await prisma.service.create({
    data: {
      code: "ANAAM-VET-03",
      name: "ترخيص عيادة بيطرية خاصة",
      nameEn: "Private Veterinary Clinic License",
      description:
        "خدمة تتيح للقطاع الخاص والأطباء البيطريين التقدم بطلب ترخيص فتح وتشغيل عيادة أو مستشفى بيطري.",
      overview:
        "تنظيم وإصدار تراخيص العيادات والمستشفيات البيطرية الخاصة وفق المعايير الفنية والطبية المعتمدة في المملكة.",
      processingMechanism:
        "تقديم بيانات العيادة والموقع عبر نموذج مبسط، يتبعه الفحص الفني وإصدار الترخيص الإلكتروني.",
      beneficiaryTypes: JSON.stringify(["INDIVIDUAL", "BUSINESS"]),
      tags: JSON.stringify(["أنعام", "العيادات البيطرية"]),
      slaDuration: "4 أيام عمل",
      responseTime: "فوري",
      fees: "مجاناً",
      launchDate: "1447/03/01",
      requiredDocs: JSON.stringify(["رخصة مزاولة المهنة للطبيب البيطري", "السجل التجاري"]),
      terms: JSON.stringify(["الالتزام بلائحة المنشآت البيطرية الخاصة."]),
      formSchema: packFormSchema(vetSteps, []),
      workflowSteps: JSON.stringify(defaultWfSteps),
      systemId: anaamSys?.id || null,
      subGroupId: anaamSys?.subGroups?.[1]?.id || anaamSys?.subGroups?.[0]?.id || null,
      workflowId: defaultWorkflowId,
      status: "PUBLISHED",
      version: 1,
    },
  });

  await prisma.service.create({
    data: {
      code: "ZIRAIE-REC-04",
      name: "إصدار سجل زراعي إلكتروني",
      nameEn: "Electronic Agricultural Record",
      description:
        "إصدار وتوثيق السجل الزراعي للمزارع والمشاريع الزراعية للاستفادة من خدمات ودعم الوزارة.",
      overview:
        "يوثّق السجل الزراعي بيانات المزرعة ومساحتها ونشاطها الزراعي إلكترونياً لربطها بخدمات الوزارة وبرامج الدعم.",
      processingMechanism:
        "تعبئة بيانات المزرعة والنشاط الزراعي، وتدقيق الطلب من فرع المنطقة وإصدار السجل إلكترونياً.",
      beneficiaryTypes: JSON.stringify(["INDIVIDUAL", "BUSINESS"]),
      tags: JSON.stringify(["زراعي", "السجلات الزراعية"]),
      slaDuration: "2 أيام عمل",
      responseTime: "فوري",
      fees: "مجاناً",
      launchDate: "1447/04/01",
      requiredDocs: JSON.stringify(["صك الملكية أو عقد الإيجار للمزرعة"]),
      terms: JSON.stringify(["أتعهد بصحة المساحة والنشاط الزراعي المدخل."]),
      formSchema: packFormSchema(ziraieSteps, []),
      workflowSteps: JSON.stringify(defaultWfSteps),
      systemId: ziraieSys?.id || null,
      subGroupId: ziraieSys?.subGroups?.[0]?.id || null,
      workflowId: defaultWorkflowId,
      status: "PUBLISHED",
      version: 1,
    },
  });

  // 3. Seed Sample Requests (so Admin Inbox, Outbox, and My Requests have rich demo data)
  const reqCount = await prisma.serviceRequest.count();
  if (reqCount === 0) {
    const req1 = await prisma.serviceRequest.create({
      data: {
        requestNumber: "2026-10041",
        serviceId: createdAnaam.id,
        serviceName: createdAnaam.name,
        serviceVersion: 1,
        systemId: anaamSys?.id || null,
        applicantName: "عبدالله عبدالرحمن عبدالله الدخيل",
        applicantNationalId: "1016391953",
        applicantType: "INDIVIDUAL",
        applicantEmail: "a.aldakhil@example.sa",
        applicantPhone: "0551234567",
        applicantAddress: "الرياض - حي الملقا",
        formData: JSON.stringify({
          project_name: "مزرعة النخبة للإنتاج الحيواني",
          ownership_type: "صك ملكية",
          deed_number: "310114025891",
          deed_date: "2024-05-12",
          deed_attachment: "deed_310114025891.pdf",
          "sec-animals": [
            { animal_type: "إبل", animal_count: "45" },
            { animal_type: "أغنام", animal_count: "180" },
          ],
          project_coords: [
            { lat: 24.774265, lng: 46.738586, label: "البوابة الرئيسية" },
            { lat: 24.776112, lng: 46.74122, label: "الحد الشرقي" },
          ],
        }),
        formSchemaSnapshot: createdAnaam.formSchema,
        workflowSnapshot: createdAnaam.workflowSteps,
        integrationOutputs: JSON.stringify({}),
        currentStepIndex: 0,
        currentStageCode: "InitialReview",
        currentStageName: "المراجعة الأولية وتقييم الطلب",
        status: "IN_PROGRESS",
      },
    });

    await prisma.requestLog.create({
      data: {
        requestId: req1.id,
        stepIndex: -1,
        stepName: "تقديم الطلب",
        stepType: "SUBMIT",
        actorName: "عبدالله عبدالرحمن عبدالله الدخيل",
        actorRole: "مستفيد (INDIVIDUAL)",
        action: "SUBMITTED",
        comment: "تم تقديم الطلب بنجاح والموافقة على اتفاقية الاستخدام عبر نفاذ.",
      },
    });

    const req2 = await prisma.serviceRequest.create({
      data: {
        requestNumber: "2026-10042",
        serviceId: createdWater.id,
        serviceName: createdWater.name,
        serviceVersion: 1,
        systemId: waterSys?.id || null,
        applicantName: "شركة ينابيع المملكة للمياه المعبأة",
        applicantNationalId: "7001458920",
        applicantType: "BUSINESS",
        applicantEmail: "info@yanabee.sa",
        applicantPhone: "0509876543",
        applicantOrgName: "شركة ينابيع المملكة للمياه المعبأة",
        applicantCrNumber: "1010456789",
        applicantAddress: "الرياض - المدينة الصناعية الثانية",
        formData: JSON.stringify({
          facility_name: "مصنع ينابيع المملكة للمياه",
          cr_number: "1010456789",
          region: "الرياض",
          governorate: "مدينة الرياض",
          cr_live_status: "نشط وساري المفعول",
          water_source_type: "بئر مرخصة",
          daily_capacity: "450",
          inspection_date: "2026-12-22",
          license_attachment: "well_license_2026.pdf",
          factory_location: { lat: 24.5536, lng: 46.8942 },
        }),
        formSchemaSnapshot: createdWater.formSchema,
        workflowSnapshot: createdWater.workflowSteps,
        integrationOutputs: JSON.stringify({
          cr_status: {
            label: "حالة السجل التجاري",
            value: "نشط وساري المفعول",
            stepName: "التحقق الآلي عبر WSO2",
          },
          certificate_no: {
            label: "رقم الشهادة الصادرة",
            value: "MEWA-WTR-2026-88412",
            stepName: "إصدار الشهادة الإلكترونية",
          },
        }),
        currentStepIndex: 3,
        currentStageCode: "ApprovedCompleted",
        currentStageName: "مقبول ومكتمل",
        status: "COMPLETED",
      },
    });

    await prisma.requestLog.createMany({
      data: [
        {
          requestId: req2.id,
          stepIndex: -1,
          stepName: "تقديم الطلب",
          stepType: "SUBMIT",
          actorName: "شركة ينابيع المملكة للمياه المعبأة",
          actorRole: "مستفيد (BUSINESS)",
          action: "SUBMITTED",
          comment: "تم تقديم الطلب بنجاح عبر نفاذ.",
        },
        {
          requestId: req2.id,
          stepIndex: 0,
          stepName: "المراجعة الأولية وتقييم الطلب",
          stepType: "HUMAN",
          actorName: "م. سلمان الحربي",
          actorRole: "فريق المراجعة الأولية",
          action: "APPROVE",
          comment: "البيانات والمرفقات مكتملة وتمت المطابقة عبر WSO2.",
        },
        {
          requestId: req2.id,
          stepIndex: 2,
          stepName: "الاعتماد النهائي",
          stepType: "HUMAN",
          actorName: "محمد عبدالرحيم علوان",
          actorRole: "مدير النظام",
          action: "APPROVE",
          comment: "تم اعتماد الطلب وإصدار شهادة تصديق مصدر المياه رقم MEWA-WTR-2026-88412.",
        },
      ],
    });
  }
}
