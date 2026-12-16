import { prisma } from "./prisma";
import { packFormSchema, unpackFormSchema } from "./rules-engine";
import type { BusinessRule, FormStep, StageFormField, WorkflowStepDef } from "./types";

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
    await ensureComplaintsExampleSeeded(sysByCode);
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

  await ensureComplaintsExampleSeeded(sysByCode);
}

/**
 * Idempotently seeds the practical "تقديم بلاغ" (Submit Report) showcase:
 * 1) Dedicated Field Inspectors EmployeeGroup with 3 inspectors
 * 2) 6-stage "مسار معالجة البلاغات والزيارات الميدانية" workflow with stage-bound forms
 *    (including optional dynamic assignment on Stage 2)
 * 3) "تقديم بلاغ" service (GEN-REPORT-05) with 4 conditional report-type sections via Business Rules
 * 4) Sample request #2026-10099 ready in Inbox at Stage 1 for live end-to-end testing
 */
async function ensureComplaintsExampleSeeded(sysByCode: Map<string, SysMapEntry>) {
  // 1. Ensure Field Inspectors group + members exist
  let inspectorsGroup = await prisma.employeeGroup.findUnique({
    where: { code: "FIELD_INSPECTORS" },
  });
  if (!inspectorsGroup) {
    inspectorsGroup = await prisma.employeeGroup.create({
      data: {
        code: "FIELD_INSPECTORS",
        nameAr: "فريق المراقبين والمفتشين الميدانيين",
        nameEn: "Field Inspection Team",
        scope: "ALL_BRANCHES",
        members: {
          create: [
            {
              username: "t.alshammari",
              displayName: "م. طارق الشمري (مفتش ميداني أول)",
            },
            {
              username: "f.alotaibi",
              displayName: "م. فهد العتيبي (مراقب بيئي وميداني)",
            },
            {
              username: "n.aldosari",
              displayName: "م. ناصر الدوسري (مفتش ثروة حيوانية)",
            },
          ],
        },
      },
    });
  }

  const reviewersGroup = await prisma.employeeGroup.findFirst({
    where: { code: { in: ["INITIAL_REVIEWERS", "ANAAM_LICENSING_REVIEWERS"] } },
  });
  const managersGroup = await prisma.employeeGroup.findFirst({
    where: { code: { in: ["DEPARTMENT_MANAGERS", "SYSTEM_ADMINS"] } },
  });
  const fallbackGroupId = reviewersGroup?.id || inspectorsGroup.id;
  const managerGroupId = managersGroup?.id || fallbackGroupId;

  // 2. Ensure Complaints & Field Inspection Workflow exists
  let complaintsWf = await prisma.workflow.findUnique({
    where: { code: "ComplaintsInspectionWorkflow" },
  });

  if (!complaintsWf) {
    const stage1Form: StageFormField[] = [
      {
        id: "sf-rep-1-validity",
        key: "report_validity",
        label: "نتيجة الفرز والتحقق من صحة البلاغ",
        type: "select",
        required: true,
        options: [
          "بلاغ مكتمل وصحيح - يتطلب زيارة ميدانية",
          "بلاغ مكتمل - يُعالج مكتبياً",
          "بلاغ غير صحيح / كيدي",
        ],
        visibleToBeneficiary: false,
      },
      {
        id: "sf-rep-1-priority",
        key: "priority_level",
        label: "درجة أولوية البلاغ",
        type: "select",
        required: true,
        options: [
          "عاجل جداً (خلال 24 ساعة)",
          "متوسط (خلال 3 أيام)",
          "عادي (خلال 5 أيام)",
        ],
        visibleToBeneficiary: false,
      },
      {
        id: "sf-rep-1-notes",
        key: "verification_notes",
        label: "ملاحظات موظف الاستقبال والفرز",
        type: "textarea",
        required: false,
        placeholder: "أدخل ملخص التحقق الأولي من بيانات البلاغ...",
        visibleToBeneficiary: false,
      },
    ];

    const stage2Form: StageFormField[] = [
      {
        id: "sf-rep-2-dt",
        key: "visit_datetime",
        label: "تاريخ ووقت الزيارة الميدانية",
        type: "datetime",
        required: true,
        visibleToBeneficiary: true,
      },
      {
        id: "sf-rep-2-inspector",
        key: "assigned_inspector",
        label: "الموظف / المفتش القائم بالزيارة",
        type: "group_user",
        required: true,
        groupId: inspectorsGroup.id,
        assignNextStage: true, // Optional in Workflow Designer (enabled here as live example)
        visibleToBeneficiary: false,
      },
      {
        id: "sf-rep-2-instr",
        key: "visit_instructions",
        label: "توجيهات وتعليمات للمفتش قبل الخروج للموقع",
        type: "textarea",
        required: false,
        placeholder: "حدد نقاط الفحص المهمة أو الأدوات المطلوبة للزيارة...",
        visibleToBeneficiary: false,
      },
    ];

    const stage3Form: StageFormField[] = [
      {
        id: "sf-rep-3-outcome",
        key: "inspection_outcome",
        label: "نتيجة المعاينة الميدانية",
        type: "select",
        required: true,
        options: [
          "ثبوت المخالفة - يتطلب إجراء نظامي فوري",
          "مخالفة بسيطة - تم التنبيه وأخذ التعهد",
          "لا توجد مخالفة - الموقع مطابق للأنظمة",
          "تعذر الوصول للموقع - يتطلب إعادة جدولة",
        ],
        visibleToBeneficiary: false,
      },
      {
        id: "sf-rep-3-obs",
        key: "field_observations",
        label: "تقرير المعاينة والمشاهدات في الموقع",
        type: "textarea",
        required: true,
        placeholder: "وثّق جميع المشاهدات الميدانية ونتائج الفحص بالتفصيل...",
        visibleToBeneficiary: false,
      },
      {
        id: "sf-rep-3-map",
        key: "verified_location",
        label: "إحداثيات موقع المعاينة الفعلية",
        type: "map",
        required: false,
        visibleToBeneficiary: false,
      },
      {
        id: "sf-rep-3-photos",
        key: "inspection_photos",
        label: "صور الموقع ومحضر المعاينة الميدانية",
        type: "file",
        required: false,
        visibleToBeneficiary: false,
      },
      {
        id: "sf-rep-3-rec",
        key: "inspector_recommendation",
        label: "توصية المفتش الميداني",
        type: "select",
        required: true,
        options: [
          "إصدار مخالفة وإزالة الضرر",
          "إحالة للجنة النظر في المخالفات",
          "حفظ البلاغ وإغلاقه",
        ],
        visibleToBeneficiary: false,
      },
    ];

    const stage4Form: StageFormField[] = [
      {
        id: "sf-rep-4-decision",
        key: "final_decision",
        label: "الإجراء النظامي المتخذ",
        type: "select",
        required: true,
        options: [
          "تمت المعالجة وإزالة المخالفة بنجاح",
          "تم إصدار مخالفة وإحالتها للجهة المختصة",
          "تم حفظ البلاغ لعدم ثبوت المخالفة",
        ],
        visibleToBeneficiary: true,
      },
      {
        id: "sf-rep-4-ref",
        key: "penalty_ref",
        label: "رقم محضر المخالفة / المرجع النظامي (إن وجد)",
        type: "text",
        required: false,
        placeholder: "مثال: MEWA-VIO-2026-4410",
        visibleToBeneficiary: true,
      },
      {
        id: "sf-rep-4-summary",
        key: "beneficiary_summary",
        label: "ملخص الإجراء المرسل للمستفيد",
        type: "textarea",
        required: true,
        placeholder: "اكتب ملخص الإجراء المتخذ ليظهر للمستفيد في شاشة متابعة البلاغ...",
        visibleToBeneficiary: true,
      },
    ];

    complaintsWf = await prisma.workflow.create({
      data: {
        code: "ComplaintsInspectionWorkflow",
        nameAr: "مسار معالجة البلاغات والزيارات الميدانية",
        nameEn: "Complaints & Field Inspection Workflow",
        description:
          "مسار متكامل للبلاغات يشمل: استقبال البلاغ والتحقق من صحته، تعيين موعد الزيارة والمفتش (بإسناد تلقائي اختياري)، تنفيذ الزيارة وتعبئة نموذج المعاينة، واتخاذ الإجراء النظامي وإغلاق البلاغ.",
        isDefault: false,
        isActive: true,
        stages: {
          create: [
            {
              order: 1,
              code: "ReceiveVerifyReport",
              nameAr: "استقبال البلاغ والتحقق من صحته",
              nameEn: "Receive & Verify Report",
              actorType: "EMPLOYEE_GROUP",
              statusName: "قيد التحقق الأولي",
              isStart: true,
              isEnd: false,
              stageFormSchema: JSON.stringify(stage1Form),
              actors: { create: [{ groupId: fallbackGroupId }] },
              transitions: {
                create: [
                  {
                    order: 1,
                    actionCode: "APPROVE_TO_VISIT",
                    actionNameAr: "تأكيد صحة البلاغ وتحويله لجدولة الزيارة",
                    actionColor: "green",
                    toStageCode: "ScheduleFieldVisit",
                    toStageNameAr: "تعيين موعد الزيارة الميدانية والمفتش",
                    requiresComment: false,
                  },
                  {
                    order: 2,
                    actionCode: "RETURN",
                    actionNameAr: "إرجاع للمستفيد لاستكمال البيانات",
                    actionColor: "amber",
                    toStageCode: "ReturnedForUpdate",
                    toStageNameAr: "معاد للمستفيد للاستكمال",
                    requiresComment: true,
                  },
                  {
                    order: 3,
                    actionCode: "REJECT",
                    actionNameAr: "رفض البلاغ (غير صحيح / خارج الاختصاص)",
                    actionColor: "red",
                    toStageCode: "ReportClosed",
                    toStageNameAr: "تم إغلاق البلاغ",
                    requiresComment: true,
                  },
                ],
              },
            },
            {
              order: 2,
              code: "ScheduleFieldVisit",
              nameAr: "تعيين موعد الزيارة الميدانية والمفتش",
              nameEn: "Schedule Field Visit",
              actorType: "EMPLOYEE_GROUP",
              statusName: "بانتظار جدولة الزيارة",
              isStart: false,
              isEnd: false,
              stageFormSchema: JSON.stringify(stage2Form),
              actors: { create: [{ groupId: fallbackGroupId }] },
              transitions: {
                create: [
                  {
                    order: 1,
                    actionCode: "ASSIGN_VISIT",
                    actionNameAr: "اعتماد الموعد وإحالة الزيارة للمفتش",
                    actionColor: "green",
                    toStageCode: "FieldVisitExecution",
                    toStageNameAr: "تنفيذ الزيارة وتعبئة نموذج المعاينة",
                    requiresComment: false,
                  },
                  {
                    order: 2,
                    actionCode: "RETURN_VERIFY",
                    actionNameAr: "إعادة لمرحلة الفرز الأولي",
                    actionColor: "slate",
                    toStageCode: "ReceiveVerifyReport",
                    toStageNameAr: "استقبال البلاغ والتحقق من صحته",
                    requiresComment: true,
                  },
                ],
              },
            },
            {
              order: 3,
              code: "FieldVisitExecution",
              nameAr: "تنفيذ الزيارة وتعبئة نموذج المعاينة",
              nameEn: "Field Visit & Inspection Form",
              actorType: "EMPLOYEE_GROUP",
              statusName: "قيد المعاينة الميدانية",
              isStart: false,
              isEnd: false,
              stageFormSchema: JSON.stringify(stage3Form),
              actors: { create: [{ groupId: inspectorsGroup.id }] },
              transitions: {
                create: [
                  {
                    order: 1,
                    actionCode: "SUBMIT_REPORT",
                    actionNameAr: "رفع تقرير المعاينة للاعتماد والإجراء",
                    actionColor: "green",
                    toStageCode: "FinalActionClose",
                    toStageNameAr: "اتخاذ الإجراء النظامي وإغلاق البلاغ",
                    requiresComment: false,
                  },
                  {
                    order: 2,
                    actionCode: "RESCHEDULE",
                    actionNameAr: "طلب إعادة جدولة الزيارة",
                    actionColor: "amber",
                    toStageCode: "ScheduleFieldVisit",
                    toStageNameAr: "تعيين موعد الزيارة الميدانية والمفتش",
                    requiresComment: true,
                  },
                ],
              },
            },
            {
              order: 4,
              code: "FinalActionClose",
              nameAr: "اتخاذ الإجراء النظامي وإغلاق البلاغ",
              nameEn: "Final Action & Close Report",
              actorType: "EMPLOYEE_GROUP",
              statusName: "بانتظار الإجراء النهائي",
              isStart: false,
              isEnd: false,
              stageFormSchema: JSON.stringify(stage4Form),
              actors: { create: [{ groupId: managerGroupId }] },
              transitions: {
                create: [
                  {
                    order: 1,
                    actionCode: "COMPLETE",
                    actionNameAr: "اعتماد الإجراء وإغلاق البلاغ نهائياً",
                    actionColor: "green",
                    toStageCode: "ReportClosed",
                    toStageNameAr: "تم إغلاق البلاغ",
                    requiresComment: false,
                  },
                  {
                    order: 2,
                    actionCode: "RETURN_INSPECTOR",
                    actionNameAr: "إعادة للمفتش لاستكمال المعاينة",
                    actionColor: "amber",
                    toStageCode: "FieldVisitExecution",
                    toStageNameAr: "تنفيذ الزيارة وتعبئة نموذج المعاينة",
                    requiresComment: true,
                  },
                ],
              },
            },
            {
              order: 5,
              code: "ReportClosed",
              nameAr: "تم إغلاق البلاغ",
              nameEn: "Report Closed",
              actorType: "SYSTEM",
              statusName: "مغلق",
              isStart: false,
              isEnd: true,
              stageFormSchema: "[]",
            },
            {
              order: 6,
              code: "ReturnedForUpdate",
              nameAr: "معاد للمستفيد للاستكمال",
              nameEn: "Returned for Beneficiary Update",
              actorType: "BENEFICIARY",
              statusName: "معاد للمستفيد",
              isStart: false,
              isEnd: false,
              stageFormSchema: "[]",
              transitions: {
                create: [
                  {
                    order: 1,
                    actionCode: "RESUBMIT",
                    actionNameAr: "إعادة إرسال البلاغ بعد التعديل",
                    actionColor: "green",
                    toStageCode: "ReceiveVerifyReport",
                    toStageNameAr: "استقبال البلاغ والتحقق من صحته",
                    requiresComment: false,
                  },
                ],
              },
            },
          ],
        },
      },
    });
  }

  // 3. Ensure "تقديم بلاغ" Service (GEN-REPORT-05) exists
  const generalSys = sysByCode.get("GENERAL");
  let complaintsSubGroupId: string | null =
    generalSys?.subGroups.find((sg) => sg.code === "GEN_COMPLAINTS")?.id ||
    generalSys?.subGroups[0]?.id ||
    null;

  if (generalSys && !generalSys.subGroups.some((sg) => sg.code === "GEN_COMPLAINTS")) {
    const existingSg = await prisma.systemSubGroup.findFirst({
      where: { systemId: generalSys.id, code: "GEN_COMPLAINTS" },
    });
    if (existingSg) {
      complaintsSubGroupId = existingSg.id;
    } else {
      const createdSg = await prisma.systemSubGroup.create({
        data: {
          systemId: generalSys.id,
          code: "GEN_COMPLAINTS",
          nameAr: "البلاغات والرقابة الميدانية",
          nameEn: "Reports & Field Inspection",
        },
      });
      complaintsSubGroupId = createdSg.id;
    }
  }

  let reportService = await prisma.service.findUnique({
    where: { code: "GEN-REPORT-05" },
  });

  const reportSteps: FormStep[] = [
    {
      id: "step-rep-1",
      title: "تصنيف البلاغ والبيانات الأساسية",
      sections: [
        {
          id: "sec-rep-basic",
          title: "نوع البلاغ والمنطقة",
          description:
            "اختر نوع البلاغ لتظهر لك تلقائياً الحقول والبيانات الخاصة بكل نوع بلاغ عبر قواعد المحرر المتقدم.",
          fields: [
            {
              id: "fld-rep-type",
              key: "report_type",
              label: "نوع البلاغ",
              type: "select",
              options: [
                "بلاغ بيئي",
                "بلاغ ثروة حيوانية",
                "بلاغ تعدي على أراضي زراعية أو آبار",
                "بلاغ منشأة أو عيادة بيطرية مخالفة",
              ],
              required: true,
              colSpan: 2,
            },
            {
              id: "fld-rep-date",
              key: "incident_date",
              label: "تاريخ رصد الواقعة",
              type: "date",
              required: true,
              colSpan: 1,
            },
            {
              id: "fld-rep-region",
              key: "region",
              label: "المنطقة الإدارية",
              type: "dynamic_select",
              dynamicSourceType: "LOOKUP",
              lookupCategory: "regions",
              required: true,
              colSpan: 1,
            },
            {
              id: "fld-rep-gov",
              key: "governorate",
              label: "المحافظة",
              type: "dynamic_select",
              dynamicSourceType: "LOOKUP",
              lookupCategory: "governorates",
              dependsOnFieldKey: "region",
              required: true,
              colSpan: 2,
            },
          ],
        },
        // Conditional Section 1: Environmental Report
        {
          id: "sec-rep-env",
          title: "تفاصيل البلاغ البيئي",
          description: "بيانات خاصة بمخالفات التلوث والغطاء النباتي والنفايات.",
          fields: [
            {
              id: "fld-env-kind",
              key: "env_violation_kind",
              label: "تصنيف المخالفة البيئية",
              type: "select",
              options: [
                "تلوث هواء أو انبعاثات غير نظامية",
                "رمي نفايات أو مخلفات خطرة",
                "احتطاب أو إزالة غطاء نباتي",
                "صرف أو تلوث مياه",
              ],
              required: true,
              colSpan: 2,
            },
            {
              id: "fld-env-impact",
              key: "env_impact_level",
              label: "مستوى الضرر البيئي المرصود",
              type: "select",
              options: ["محدود", "متوسط", "شديد / يشكل خطراً صحياً"],
              required: true,
              colSpan: 1,
            },
            {
              id: "fld-env-source",
              key: "env_source_name",
              label: "الجهة أو المصدر المشتبه به (إن عُرف)",
              type: "text",
              required: false,
              maxLength: 150,
              colSpan: 3,
            },
          ],
        },
        // Conditional Section 2: Livestock Report
        {
          id: "sec-rep-livestock",
          title: "تفاصيل بلاغ الثروة الحيوانية",
          description: "بيانات خاصة بالأمراض الوبائية أو النفوق أو مخالفات نقل المواشي.",
          fields: [
            {
              id: "fld-ls-issue",
              key: "livestock_issue",
              label: "طبيعة بلاغ الثروة الحيوانية",
              type: "select",
              options: [
                "اشتباه بمرض وبائي أو نفوق جماعي",
                "تداول أدوية بيطرية غير مرخصة",
                "نقل مواشي بدون تصريح",
                "إهمال أو إساءة معاملة حيوانات",
              ],
              required: true,
              colSpan: 2,
            },
            {
              id: "fld-ls-species",
              key: "animal_species",
              label: "نوع الحيوانات",
              type: "select",
              options: ["أغنام / ماعز", "إبل", "أبقار", "دواجن", "خيول / طيور"],
              required: true,
              colSpan: 1,
            },
            {
              id: "fld-ls-count",
              key: "affected_count",
              label: "العدد التقريبي للحيوانات المتأثرة",
              type: "number",
              required: true,
              colSpan: 1,
            },
            {
              id: "fld-ls-symp",
              key: "suspected_symptoms",
              label: "الأعراض المرصودة أو تفاصيل الحالة",
              type: "textarea",
              required: false,
              colSpan: 2,
            },
          ],
        },
        // Conditional Section 3: Agricultural Land & Wells Encroachment
        {
          id: "sec-rep-land",
          title: "تفاصيل بلاغ التعدي على الأراضي الزراعية أو الآبار",
          description: "بيانات خاصة بحفر الآبار غير المرخصة أو التعدي على الأراضي الزراعية.",
          fields: [
            {
              id: "fld-land-type",
              key: "land_violation_type",
              label: "نوع التعدي أو المخالفة",
              type: "select",
              options: [
                "حفر بئر بدون رخصة",
                "تعدي أو تجريف أراضي زراعية",
                "استنزاف أو بيع مياه جوفية غير نظامي",
                "تحويل نشاط أرض زراعية بدون تصريح",
              ],
              required: true,
              colSpan: 2,
            },
            {
              id: "fld-land-equip",
              key: "has_equipment_onsite",
              label: "هل المعدات / الحفارة متواجدة حالياً بالموقع؟",
              type: "select",
              options: ["نعم - متواجدة حالياً بالموقع", "لا - تم الرصد بعد انتهاء العمل"],
              required: true,
              colSpan: 1,
            },
            {
              id: "fld-land-area",
              key: "estimated_area",
              label: "المساحة المتأثرة التقريبية (م²) أو عمق الحفر",
              type: "number",
              required: false,
              colSpan: 3,
            },
          ],
        },
        // Conditional Section 4: Veterinary Facility / Clinic Violation
        {
          id: "sec-rep-facility",
          title: "تفاصيل بلاغ المنشأة أو العيادة البيطرية المخالفة",
          description: "بيانات المنشأة أو الصيدلية البيطرية محل البلاغ.",
          fields: [
            {
              id: "fld-fac-name",
              key: "facility_name",
              label: "اسم المنشأة / العيادة / الصيدلية البيطرية",
              type: "text",
              required: true,
              maxLength: 150,
              colSpan: 2,
            },
            {
              id: "fld-fac-lic",
              key: "facility_license_no",
              label: "رقم الترخيص الظاهر على اللوحة (إن وجد)",
              type: "text",
              required: false,
              maxLength: 40,
              colSpan: 1,
            },
            {
              id: "fld-fac-vio",
              key: "facility_violation",
              label: "نوع المخالفة بالمنشأة",
              type: "select",
              options: [
                "مزاولة النشاط بدون ترخيص",
                "بيع أدوية أو أعلاف منتهية الصلاحية",
                "تدني مستوى النظافة والاشتراطات الفنية",
                "عدم وجود طبيب بيطري مرخص",
              ],
              required: true,
              colSpan: 3,
            },
          ],
        },
      ],
    },
    {
      id: "step-rep-2",
      title: "وصف البلاغ والموقع الجغرافي والمرفقات",
      sections: [
        {
          id: "sec-rep-details",
          title: "التفاصيل والموقع على الخريطة",
          description: "حدد موقع البلاغ بدقة على الخريطة وأرفق أي صور داعمة لتسهيل وصول المفتش الميداني.",
          fields: [
            {
              id: "fld-rep-desc",
              key: "report_description",
              label: "وصف تفصيلي للبلاغ",
              type: "textarea",
              required: true,
              placeholder: "اشرح تفاصيل المخالفة وأقرب معلم بارز للموقع...",
              colSpan: 3,
            },
            {
              id: "fld-rep-map",
              key: "report_location",
              label: "تحديد موقع البلاغ على الخريطة",
              type: "map",
              allowMultipleCoords: false,
              required: true,
              colSpan: 3,
            },
            {
              id: "fld-rep-file",
              key: "evidence_file",
              label: "صور أو مستندات داعمة للبلاغ (اختياري)",
              type: "file",
              required: false,
              colSpan: 2,
            },
            {
              id: "fld-rep-contact",
              key: "contact_preference",
              label: "وسيلة التواصل المفضلة للمتابعة",
              type: "select",
              options: [
                "الاتصال الهاتفي",
                "الرسائل النصية (SMS)",
                "متابعة عبر المنصة فقط بدون اتصال",
              ],
              required: true,
              colSpan: 1,
            },
          ],
        },
      ],
    },
  ];

  const reportBusinessRules: BusinessRule[] = [
    {
      id: "rule-rep-show-env",
      name: "إظهار تفاصيل البلاغ البيئي عند اختيار (بلاغ بيئي)",
      enabled: true,
      logic: "AND",
      conditions: [
        {
          id: "c-rep-env",
          source: "FIELD",
          fieldKey: "report_type",
          operator: "equals",
          value: "بلاغ بيئي",
        },
      ],
      actions: [{ id: "a-rep-env", type: "SHOW", targetType: "SECTION", targetId: "sec-rep-env" }],
    },
    {
      id: "rule-rep-show-livestock",
      name: "إظهار تفاصيل الثروة الحيوانية عند اختيار (بلاغ ثروة حيوانية)",
      enabled: true,
      logic: "AND",
      conditions: [
        {
          id: "c-rep-ls",
          source: "FIELD",
          fieldKey: "report_type",
          operator: "equals",
          value: "بلاغ ثروة حيوانية",
        },
      ],
      actions: [
        {
          id: "a-rep-ls",
          type: "SHOW",
          targetType: "SECTION",
          targetId: "sec-rep-livestock",
        },
      ],
    },
    {
      id: "rule-rep-show-land",
      name: "إظهار تفاصيل التعدي على الأراضي والآبار عند اختياره",
      enabled: true,
      logic: "AND",
      conditions: [
        {
          id: "c-rep-land",
          source: "FIELD",
          fieldKey: "report_type",
          operator: "equals",
          value: "بلاغ تعدي على أراضي زراعية أو آبار",
        },
      ],
      actions: [
        { id: "a-rep-land", type: "SHOW", targetType: "SECTION", targetId: "sec-rep-land" },
      ],
    },
    {
      id: "rule-rep-show-facility",
      name: "إظهار تفاصيل المنشأة أو العيادة البيطرية المخالفة عند اختياره",
      enabled: true,
      logic: "AND",
      conditions: [
        {
          id: "c-rep-fac",
          source: "FIELD",
          fieldKey: "report_type",
          operator: "equals",
          value: "بلاغ منشأة أو عيادة بيطرية مخالفة",
        },
      ],
      actions: [
        {
          id: "a-rep-fac",
          type: "SHOW",
          targetType: "SECTION",
          targetId: "sec-rep-facility",
        },
      ],
    },
  ];

  const reportWorkflowSteps: WorkflowStepDef[] = [
    {
      id: "rep-wf-1",
      name: "استقبال البلاغ والتحقق من صحته",
      type: "HUMAN",
      assignedRole: "فريق استقبال وفرز البلاغات",
      description: "التأكد من اكتمال بيانات البلاغ وتحديد أولويته.",
      allowReturn: true,
    },
    {
      id: "rep-wf-2",
      name: "تعيين موعد الزيارة الميدانية والمفتش",
      type: "HUMAN",
      assignedRole: "منسق الزيارات الميدانية",
      description: "تحديد موعد الزيارة وإسنادها للمفتش المختص.",
      allowReturn: false,
    },
    {
      id: "rep-wf-3",
      name: "تنفيذ الزيارة وتعبئة نموذج المعاينة",
      type: "HUMAN",
      assignedRole: "فريق المراقبين والمفتشين الميدانيين",
      description: "الخروج للموقع وتوثيق المشاهدات والصور ورفع التوصية.",
      allowReturn: false,
    },
    {
      id: "rep-wf-4",
      name: "اتخاذ الإجراء النظامي وإغلاق البلاغ",
      type: "HUMAN",
      assignedRole: "مدير الإدارة المختصة",
      description: "اعتماد الإجراء النظامي وإشعار المستفيد بالنتيجة النهائية.",
      allowReturn: false,
    },
  ];

  if (!reportService) {
    reportService = await prisma.service.create({
      data: {
        code: "GEN-REPORT-05",
        name: "تقديم بلاغ",
        nameEn: "Submit Environmental or Agricultural Report",
        description:
          "تتيح هذه الخدمة للأفراد وقطاع الأعمال والجهات الحكومية رفع البلاغات البيئية والزراعية والبيطرية ببيانات مخصصة لكل نوع بلاغ، ومتابعة جدولة الزيارة الميدانية ونتيجة المعالجة.",
        overview:
          "خدمة ديناميكية متكاملة لاستقبال البلاغات بمختلف أنواعها، حيث يتكيف نموذج التقديم تلقائياً حسب نوع البلاغ، ثم ينتقل البلاغ عبر مسار عمل يشمل التحقق الأولي، تعيين موعد الزيارة والمفتش، تعبئة نموذج المعاينة الميدانية، واتخاذ الإجراء النظامي وإغلاق البلاغ.",
        processingMechanism:
          "1. اختيار نوع البلاغ وتعبئة الحقول الخاصة به وتحديد الموقع على الخريطة. 2. استقبال البلاغ والتحقق من صحته. 3. جدولة موعد الزيارة الميدانية وتعيين المفتش. 4. تنفيذ الزيارة وتعبئة تقرير المعاينة. 5. اتخاذ الإجراء النظامي وإغلاق البلاغ وإشعار المستفيد.",
        beneficiaryTypes: JSON.stringify(["INDIVIDUAL", "BUSINESS", "GOVERNMENT"]),
        tags: JSON.stringify(["بلاغات", "زيارات ميدانية", "رقابة وتفتيش", "نموذج ديناميكي"]),
        slaDuration: "3 أيام عمل",
        responseTime: "24 ساعة للفرز الأولي",
        fees: "مجانية",
        launchDate: "2026-04-01",
        requiredDocs: JSON.stringify([
          "تحديد موقع المخالفة بدقة على الخريطة",
          "صور داعمة للمخالفة (اختياري - يُنصح بإرفاقها)",
        ]),
        terms: JSON.stringify([
          "أقر بأن جميع البيانات والمعلومات الواردة في البلاغ صحيحة ودقيقة.",
          "أتحمل المسؤولية النظامية في حال ثبوت عدم صحة البلاغ أو كيديته.",
          "أوافق على تواصل المختصين بالوزارة لاستيضاح أي تفاصيل إضافية تخص البلاغ.",
        ]),
        formSchema: packFormSchema(reportSteps, reportBusinessRules),
        workflowSteps: JSON.stringify(reportWorkflowSteps),
        systemId: generalSys?.id || null,
        subGroupId: complaintsSubGroupId,
        workflowId: complaintsWf.id,
        issueCertificate: false,
        status: "PUBLISHED",
      },
    });
  }

  // 4. Seed Sample Report Request #2026-10099 waiting at Stage 1 (ReceiveVerifyReport)
  const existingSampleReq = await prisma.serviceRequest.findUnique({
    where: { requestNumber: "2026-10099" },
  });
  if (!existingSampleReq && reportService) {
    const sampleReq = await prisma.serviceRequest.create({
      data: {
        requestNumber: "2026-10099",
        serviceId: reportService.id,
        serviceName: reportService.name,
        serviceVersion: reportService.version,
        systemId: reportService.systemId,
        applicantName: "خالد بن سعود الدوسري",
        applicantNationalId: "1055443322",
        applicantType: "INDIVIDUAL",
        applicantEmail: "k.aldosari@example.sa",
        applicantPhone: "0554321987",
        applicantAddress: "الرياض - حي النرجس",
        formData: JSON.stringify({
          report_type: "بلاغ بيئي",
          incident_date: "2026-12-14",
          region: "الرياض",
          governorate: "الرياض",
          env_violation_kind: "رمي نفايات أو مخلفات خطرة",
          env_impact_level: "شديد / يشكل خطراً صحياً",
          env_source_name: "شاحنة مخلفات صناعية مجهولة قرب وادي بنبان",
          report_description:
            "تم رصد تفريغ كميات كبيرة من المخلفات السائلة والصلبة ذات الرائحة النفاذة في المنطقة المفتوحة شمال طريق الملك سلمان بالقرب من المزارع المجاورة.",
          report_location: { lat: 24.9185, lng: 46.6312, label: "موقع التفريغ المخالف - شمال الرياض" },
          evidence_file: "env_violation_photo_01.jpg",
          contact_preference: "الاتصال الهاتفي",
        }),
        formSchemaSnapshot: reportService.formSchema,
        workflowSnapshot: reportService.workflowSteps,
        currentStepIndex: 0,
        currentStageCode: "ReceiveVerifyReport",
        currentStageName: "استقبال البلاغ والتحقق من صحته",
        status: "IN_PROGRESS",
      },
    });

    await prisma.requestLog.create({
      data: {
        requestId: sampleReq.id,
        stepIndex: -1,
        stepName: "تقديم البلاغ",
        stepType: "SUBMIT",
        actorName: "خالد بن سعود الدوسري",
        actorRole: "مستفيد (INDIVIDUAL)",
        action: "SUBMITTED",
        comment: "تم رفع بلاغ بيئي جديد وتحديد الموقع الجغرافي بنجاح عبر بوابة نما.",
      },
    });
  }
}

