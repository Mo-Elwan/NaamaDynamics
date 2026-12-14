import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding NaamaDynamics database...");

  // 1. Seed WSO2 Connectors
  const crConnector = await prisma.wso2Connector.upsert({
    where: { id: "wso2-cr-verify" },
    update: {},
    create: {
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
          serviceCode: "{{service.code}}",
        },
        null,
        2
      ),
      responseMapping: JSON.stringify([
        { sourcePath: "data.crStatus", targetKey: "cr_status", label: "حالة السجل التجاري" },
        { sourcePath: "data.expiryDate", targetKey: "cr_expiry", label: "تاريخ انتهاء السجل" },
        { sourcePath: "data.activityMatch", targetKey: "activity_match", label: "تطابق النشاط" },
      ]),
    },
  });

  const envConnector = await prisma.wso2Connector.upsert({
    where: { id: "wso2-env-check" },
    update: {},
    create: {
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
  });

  const certConnector = await prisma.wso2Connector.upsert({
    where: { id: "wso2-issue-cert" },
    update: {},
    create: {
      id: "wso2-issue-cert",
      name: "إصدار الشهادة / التصريح الإلكتروني (WSO2)",
      description:
        "إصدار رقم الشهادة النهائية وتوثيقها إلكترونياً وإشعار المستفيد عبر WSO2",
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
          serviceName: "{{service.name}}",
        },
        null,
        2
      ),
      responseMapping: JSON.stringify([
        { sourcePath: "data.certificateNumber", targetKey: "certificate_no", label: "رقم الشهادة الصادرة" },
        { sourcePath: "data.issuedAt", targetKey: "issued_at", label: "تاريخ الإصدار" },
      ]),
    },
  });

  // 2. Seed Service 1: Water Source Certification (matches screenshots 3, 4, 5)
  const waterFormSchema = [
    {
      id: "step-order-data",
      title: "بيانات الطلب",
      sections: [
        {
          id: "sec-factory",
          title: "بيانات المصنع",
          description:
            "هي البيانات الأساسية لمصانع إنتاج المياه المعبأة التي تمكّن من الحصول على شهادة اعتماد مصدر المياه المستخدم في عمليات الإنتاج.",
          fields: [
            {
              id: "f-factory-name",
              key: "factory_name",
              label: "اسم المصنع",
              type: "text",
              required: true,
              placeholder: "أدخل اسم المصنع",
              colSpan: 1,
            },
            {
              id: "f-region",
              key: "region",
              label: "المنطقة",
              type: "select",
              required: true,
              options: ["الرياض", "الشرقية", "مكة المكرمة", "المدينة المنورة", "القصيم", "عسير"],
              colSpan: 1,
            },
            {
              id: "f-governorate",
              key: "governorate",
              label: "المحافظة",
              type: "select",
              required: true,
              options: ["الرياض", "محافظة الخبر", "الدمام", "جدة", "المدينة المنورة", "بريدة"],
              colSpan: 1,
            },
            {
              id: "f-address",
              key: "detailed_address",
              label: "العنوان التفصيلي",
              type: "text",
              required: true,
              placeholder: "مثال: المملكة العربية السعودية - الرياض - المدينة الصناعية الثانية",
              colSpan: 3,
            },
            {
              id: "f-lease-file",
              key: "lease_contract_file",
              label: "عقد إيجار من الجهة المالكة للمدينة الصناعية",
              type: "file",
              required: true,
              helperText: "صيغة المرفقات المسموحة (pdf, jpg, jpeg, png)، حجم المرفق لا يتجاوز 5 ميجابايت",
              colSpan: 3,
            },
          ],
        },
        {
          id: "sec-supply-contract",
          title: "بيانات عقد التوريد",
          description:
            "تشمل جميع بيانات والمعلومات المتعلقة بعقد توريد المياه بين المصنع والمصدر المائي المعتمد.",
          fields: [
            {
              id: "f-supplier",
              key: "water_supplier",
              label: "الجهة الموردة للمياه",
              type: "text",
              required: true,
              placeholder: "اسم الجهة الموردة",
              colSpan: 1,
            },
            {
              id: "f-contract-no",
              key: "contract_number",
              label: "رقم عقد التوريد",
              type: "text",
              required: true,
              placeholder: "مثال: CNT-2026-881",
              colSpan: 1,
            },
            {
              id: "f-contract-date",
              key: "contract_start_date",
              label: "تاريخ بداية عقد التوريد",
              type: "date",
              required: true,
              colSpan: 1,
            },
            {
              id: "f-duration",
              key: "contract_duration_months",
              label: "مدة عقد التوريد (شهر)",
              type: "number",
              required: true,
              placeholder: "12",
              colSpan: 1,
            },
            {
              id: "f-daily-qty",
              key: "daily_water_qty",
              label: "كمية المياه الموردة (م3/اليوم)",
              type: "number",
              required: true,
              placeholder: "30",
              colSpan: 1,
            },
            {
              id: "f-has-broker",
              key: "has_transporter",
              label: "هل للمورد وسيط أو ناقل؟",
              type: "checkbox",
              required: false,
              colSpan: 3,
            },
          ],
        },
      ],
    },
    {
      id: "step-water-source",
      title: "مصدر المياه",
      sections: [
        {
          id: "sec-source-details",
          title: "تفاصيل المصدر المائي",
          description: "تحديد نوع المصدر المائي المستخدم والبيانات الفنية للتأكد من مطابقته للاشتراطات.",
          fields: [
            {
              id: "f-source-type",
              key: "water_source_type",
              label: "نوع مصدر المياه",
              type: "select",
              required: true,
              options: ["مياه آبار جوفية", "مياه محلاة", "شبكة مياه صناعية معتمدة"],
              colSpan: 1,
            },
            {
              id: "f-license-no",
              key: "source_license_no",
              label: "رقم رخصة المصدر المائي",
              type: "text",
              required: true,
              placeholder: "مثال: WTR-99402",
              colSpan: 1,
            },
            {
              id: "f-notes",
              key: "technical_notes",
              label: "ملاحظات فنية إضافية",
              type: "textarea",
              required: false,
              placeholder: "أي تفاصيل إضافية تود توضيحها لفريق التدقيق...",
              colSpan: 3,
            },
          ],
        },
      ],
    },
  ];

  const waterWorkflow = [
    {
      id: "wf-1",
      name: "تدقيق بيانات الطلب والمرفقات",
      type: "HUMAN",
      assignedRole: "مدقق الطلبات - وكالة المياه",
      description: "مراجعة عقد التوريد ومطابقة بيانات المصنع والمرفقات.",
      allowReturn: true,
    },
    {
      id: "wf-2",
      name: "التحقق الآلي من السجل التجاري عبر WSO2",
      type: "WSO2",
      connectorId: crConnector.id,
      connectorName: crConnector.name,
      endpointPath: crConnector.endpointPath,
      httpMethod: crConnector.httpMethod,
      requestTemplate: crConnector.requestTemplate,
      responseMapping: JSON.parse(crConnector.responseMapping),
    },
    {
      id: "wf-3",
      name: "اعتماد مدير إدارة رخص المياه",
      type: "HUMAN",
      assignedRole: "مدير إدارة رخص مصادر المياه",
      description: "الاعتماد النهائي لإصدار شهادة اعتماد المصدر المائي.",
      allowReturn: true,
    },
    {
      id: "wf-4",
      name: "إصدار شهادة الاعتماد إلكترونياً عبر WSO2",
      type: "WSO2",
      connectorId: certConnector.id,
      connectorName: certConnector.name,
      endpointPath: certConnector.endpointPath,
      httpMethod: certConnector.httpMethod,
      requestTemplate: certConnector.requestTemplate,
      responseMapping: JSON.parse(certConnector.responseMapping),
    },
  ];

  const waterService = await prisma.service.upsert({
    where: { code: "SRV-WATER-CERT" },
    update: {},
    create: {
      code: "SRV-WATER-CERT",
      name: "إصدار شهادة اعتماد مصدر مائي (عقد توريد) لمصانع إنتاج مياه معبأة",
      description:
        "خدمة إلكترونية تمكّن مصانع إنتاج المياه المعبأة من الحصول على شهادة اعتماد مصدر مائي استناداً إلى عقد توريد ساري المفعول.",
      overview:
        "تتيح هذه الخدمة لمنشآت قطاع الأعمال إصدار شهادة اعتماد مصدر مائي (عقد توريد) لمصانع إنتاج المياه المعبأة وفق اشتراطات وزارة البيئة والمياه والزراعة والهيئة السعودية للمياه.",
      processingMechanism:
        "بعد تقديم الطلب عبر بوابة نما، يتم تدقيق المرفقات وعقد التوريد من قبل المختص، ثم التحقق الآلي من السجل التجاري عبر بوابة التكامل WSO2، يلي ذلك الاعتماد النهائي وإصدار الشهادة الإلكترونية تلقائياً.",
      beneficiaryTypes: JSON.stringify(["BUSINESS"]),
      tags: JSON.stringify(["رخص مصادر المياه واستخداماتها", "رخص استخدام مصادر المياه"]),
      slaDuration: "3-5 أيام",
      responseTime: "فوري",
      fees: "مجاناً",
      launchDate: "27/08/1446",
      requiredDocs: JSON.stringify([
        "عقد إيجار ساري من الجهة المالكة للمدينة الصناعية",
        "عقد توريد مياه معتمد متضمن الكمية اليومية ومدة العقد",
        "سجل تجاري ساري مضاف له نشاط إنتاج وتعبئة المياه",
      ]),
      terms: JSON.stringify([
        "أن يكون المصنع داخل المدن الصناعية المعتمدة.",
        "سجل تجاري ساري المفعول مضاف له نشاط إنتاج وتعبئة المياه المعبأة.",
        "توفر عقد إيجار ساري من الجهة المالكة للمدينة الصناعية.",
        "عقد توريد من جهة مرخصة من الوزارة أو الهيئة السعودية للمياه يتضمن رقم العقد وتاريخه وكمية المياه الموردة (م3/اليوم).",
      ]),
      formSchema: JSON.stringify(waterFormSchema),
      workflowSteps: JSON.stringify(waterWorkflow),
      status: "PUBLISHED",
      version: 1,
    },
  });

  // 3. Seed Service 2: Poultry Hatchery Permit (matches screenshot 2)
  const poultryFormSchema = [
    {
      id: "step-hatchery",
      title: "بيانات مشروع المفرخ",
      sections: [
        {
          id: "sec-hatchery-info",
          title: "بيانات المشروع والموقع",
          description: "أدخل البيانات الأساسية لمشروع مفرخ الدجاج المراد إصدار التصريح المبدئي له.",
          fields: [
            {
              id: "p-name",
              key: "facility_name",
              label: "اسم المشروع / المنشأة",
              type: "text",
              required: true,
              placeholder: "مثال: مفرخ النماء للدواجن",
              colSpan: 1,
            },
            {
              id: "p-region",
              key: "region",
              label: "المنطقة الإدارية",
              type: "select",
              required: true,
              options: ["الرياض", "القصيم", "الشرقية", "عسير", "حائل", "تبوك"],
              colSpan: 1,
            },
            {
              id: "p-capacity",
              key: "annual_capacity",
              label: "الطاقة الإنتاجية السنوية (طائر)",
              type: "number",
              required: true,
              placeholder: "500000",
              colSpan: 1,
            },
            {
              id: "p-land-deed",
              key: "land_deed_number",
              label: "رقم صك الأرض / عقد الإيجار",
              type: "text",
              required: true,
              placeholder: "أدخل رقم الصك",
              colSpan: 1,
            },
            {
              id: "p-area",
              key: "land_area_sqm",
              label: "مساحة الأرض (متر مربع)",
              type: "number",
              required: true,
              placeholder: "10000",
              colSpan: 1,
            },
            {
              id: "p-study",
              key: "feasibility_file",
              label: "إرفاق دراسة الجدوى والمخطط العام",
              type: "file",
              required: true,
              helperText: "يرجى إرفاق ملف PDF بحجم لا يتجاوز 5 ميجابايت",
              colSpan: 3,
            },
          ],
        },
      ],
    },
  ];

  const poultryWorkflow = [
    {
      id: "pwf-1",
      name: "مراجعة إدارة الثروة الحيوانية",
      type: "HUMAN",
      assignedRole: "أخصائي الثروة الحيوانية",
      description: "التحقق من استيفاء المساحة والطاقة الإنتاجية والموقع.",
      allowReturn: true,
    },
    {
      id: "pwf-2",
      name: "التحقق من الامتثال البيئي عبر WSO2",
      type: "WSO2",
      connectorId: envConnector.id,
      connectorName: envConnector.name,
      endpointPath: envConnector.endpointPath,
      httpMethod: envConnector.httpMethod,
      requestTemplate: envConnector.requestTemplate,
      responseMapping: JSON.parse(envConnector.responseMapping),
    },
    {
      id: "pwf-3",
      name: "اعتماد مدير عام التراخيص الزراعية",
      type: "HUMAN",
      assignedRole: "مدير عام التراخيص",
      description: "إصدار الموافقة المبدئية النهائية للمشروع.",
      allowReturn: true,
    },
  ];

  const poultryService = await prisma.service.upsert({
    where: { code: "SRV-POULTRY-PERMIT" },
    update: {},
    create: {
      code: "SRV-POULTRY-PERMIT",
      name: "تصريح مبدئي تشغيل مفارخ الدجاج",
      description:
        "هي خدمة تمنح المستفيد ما يفيد بالموافقة المبدئية من الوزارة لاستكمال الحصول على الموافقات والمستندات الرسمية تمهيداً لإصدار الترخيص الإنشائي.",
      overview:
        "التصريح المبدئي لمشاريع الدواجن هو خطوة أساسية يبدأ بها مشاريع الدواجن، يسمح هذا التصريح بالحصول على الموافقة المبدئية التي تمكن المستثمر من الحصول على الموافقات والتصاريح القانونية من الجهات ذات العلاقة مثل موافقة البلدية والتصريح البيئي من المركز الوطني للرقابة على الالتزام البيئي لضمان التزام المشروع بالقوانين البيئية والصحية والعمرانية.",
      processingMechanism:
        "يمر الطلب بمراجعة أخصائي الثروة الحيوانية، ثم التحقق الآلي من الامتثال البيئي عبر WSO2، وأخيراً اعتماد مدير عام التراخيص لإصدار التصريح المبدئي.",
      beneficiaryTypes: JSON.stringify(["INDIVIDUAL", "BUSINESS", "GOVERNMENT"]),
      tags: JSON.stringify(["خدمات الأراضي", "الثروة الحيوانية", "خدمات مشاريع الدواجن"]),
      slaDuration: "5-7 أيام",
      responseTime: "فوري",
      fees: "مجاناً",
      launchDate: "27/08/1446",
      requiredDocs: JSON.stringify([
        "صورة صك الأرض أو عقد إيجار ساري",
        "دراسة الجدوى الاقتصادية والمخطط العام للمشروع",
      ]),
      terms: JSON.stringify([
        "أن تكون الأرض مخصصة للاستخدام الزراعي أو الاستثماري المناسب.",
        "الالتزام بالمسافات الوقائية المعتمدة بين مشاريع الدواجن والنطاق العمراني.",
        "التعهد باستكمال التصريح البيئي وتراخيص البلدية قبل التشغيل الفعلي.",
      ]),
      formSchema: JSON.stringify(poultryFormSchema),
      workflowSteps: JSON.stringify(poultryWorkflow),
      status: "PUBLISHED",
      version: 1,
    },
  });

  // 4. Seed two sample requests so "طلباتي" & Employee Inbox look alive immediately
  const existingReqCount = await prisma.serviceRequest.count();
  if (existingReqCount === 0) {
    const req1 = await prisma.serviceRequest.create({
      data: {
        requestNumber: "34602",
        serviceId: waterService.id,
        serviceName: waterService.name,
        serviceVersion: waterService.version,
        applicantName: "عبدالله عبدالرحمن عبدالله الدخيل",
        applicantNationalId: "1016391953",
        applicantType: "BUSINESS",
        applicantEmail: "a.aldakhil@tuhami-agri.sa",
        applicantPhone: "0591933447",
        applicantOrgName: "شركة تحاي للزراعة والمياه",
        applicantCrNumber: "7001477913",
        applicantAddress: "2395، حي الجامعة، 42351، المدينة المنورة",
        formData: JSON.stringify({
          factory_name: "مصنع ينابيع الشرقية للمياه المعبأة",
          region: "الشرقية",
          governorate: "محافظة الخبر",
          detailed_address: "المملكة العربية السعودية - الخبر - المدينة الصناعية الثانية",
          lease_contract_file: "عقد_ايجار_المدينة_الصناعية.pdf",
          water_supplier: "الشركة الوطنية لإمداد المياه",
          contract_number: "CNT-2026-4410",
          contract_start_date: "2026-11-10",
          contract_duration_months: "24",
          daily_water_qty: "45",
          has_transporter: false,
          water_source_type: "مياه آبار جوفية",
          source_license_no: "WTR-88210",
          technical_notes: "تم إرفاق جميع المستندات المطلوبة وفق الاشتراطات.",
        }),
        formSchemaSnapshot: waterService.formSchema,
        workflowSnapshot: waterService.workflowSteps,
        integrationOutputs: JSON.stringify({}),
        currentStepIndex: 0,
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
        actorRole: "مستفيد (قطاع أعمال)",
        action: "SUBMITTED",
        comment: "تم تقديم الطلب بنجاح والموافقة على الشروط والأحكام عبر نفاذ.",
      },
    });

    const req2 = await prisma.serviceRequest.create({
      data: {
        requestNumber: "242060",
        serviceId: poultryService.id,
        serviceName: poultryService.name,
        serviceVersion: poultryService.version,
        applicantName: "عبدالله عبدالرحمن عبدالله الدخيل",
        applicantNationalId: "1016391953",
        applicantType: "INDIVIDUAL",
        applicantEmail: "a.aldakhil@example.sa",
        applicantPhone: "0591933447",
        applicantAddress: "الرياض، حي النرجس",
        formData: JSON.stringify({
          facility_name: "مفرخ الخير الحديث للدواجن",
          region: "القصيم",
          annual_capacity: "350000",
          land_deed_number: "310114029811",
          land_area_sqm: "12500",
          feasibility_file: "دراسة_الجدوى_مفرخ_الخير.pdf",
        }),
        formSchemaSnapshot: poultryService.formSchema,
        workflowSnapshot: poultryService.workflowSteps,
        integrationOutputs: JSON.stringify({
          env_status: {
            label: "حالة الامتثال البيئي",
            value: "مطابق للاشتراطات البيئية (COMPLIANT)",
            stepName: "التحقق من الامتثال البيئي عبر WSO2",
          },
          env_clearance: {
            label: "رمز التصريح البيئي",
            value: "NCEC-2026-77412",
            stepName: "التحقق من الامتثال البيئي عبر WSO2",
          },
        }),
        currentStepIndex: 3,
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
          actorName: "عبدالله عبدالرحمن عبدالله الدخيل",
          actorRole: "مستفيد (أفراد)",
          action: "SUBMITTED",
          comment: "تم تقديم الطلب والموافقة على اتفاقية الاستخدام.",
        },
        {
          requestId: req2.id,
          stepIndex: 0,
          stepName: "مراجعة إدارة الثروة الحيوانية",
          stepType: "HUMAN",
          actorName: "فهد العتيبي",
          actorRole: "أخصائي الثروة الحيوانية",
          action: "APPROVED",
          comment: "الموقع والمساحة مطابقة للاشتراطات المعتمدة.",
        },
        {
          requestId: req2.id,
          stepIndex: 1,
          stepName: "التحقق من الامتثال البيئي عبر WSO2",
          stepType: "WSO2",
          actorName: "محرك تكامل WSO2",
          actorRole: "WSO2 API Manager",
          action: "WSO2_SUCCESS",
          comment: "تم التحقق بنجاح عبر /api/mock-wso2/env-check",
          payloadSnapshot: JSON.stringify({
            request: { nationalId: "1016391953", region: "القصيم", facilityName: "مفرخ الخير الحديث للدواجن" },
            response: { success: true, data: { complianceStatus: "مطابق للاشتراطات البيئية (COMPLIANT)", clearanceCode: "NCEC-2026-77412" } },
          }),
        },
        {
          requestId: req2.id,
          stepIndex: 2,
          stepName: "اعتماد مدير عام التراخيص الزراعية",
          stepType: "HUMAN",
          actorName: "م. خالد القحطاني",
          actorRole: "مدير عام التراخيص",
          action: "APPROVED",
          comment: "تم الاعتماد النهائي وإصدار التصريح المبدئي.",
        },
      ],
    });
  }

  console.log("Seed completed successfully!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
