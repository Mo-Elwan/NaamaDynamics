export interface MockWso2Result {
  ok: boolean;
  statusCode: number;
  gateway: string;
  latencyMs: number;
  body: Record<string, unknown>;
}

export async function dispatchMockWso2(
  endpointPath: string,
  payload: Record<string, unknown>
): Promise<MockWso2Result> {
  const start = Date.now();
  // Simulate realistic WSO2 API Manager gateway latency
  await new Promise((r) => setTimeout(r, 180));

  const normalized = endpointPath.trim().toLowerCase();

  // Optional failure simulation for demoing Retry: if any value contains "FAIL"
  const rawStr = JSON.stringify(payload);
  if (rawStr.includes("SIMULATE_FAIL")) {
    return {
      ok: false,
      statusCode: 503,
      gateway: "WSO2 API Manager 4.3 (Mock Gateway)",
      latencyMs: Date.now() - start,
      body: {
        success: false,
        errorCode: "WSO2_UPSTREAM_TIMEOUT",
        message: "تعذر الوصول للجهة الخارجية عبر قناة التكامل WSO2. يرجى إعادة المحاولة.",
      },
    };
  }

  if (normalized.includes("cr-verify")) {
    const cr = String(payload.crNumber || "7001477913");
    const isValid = !cr.endsWith("00");
    return {
      ok: true,
      statusCode: 200,
      gateway: "WSO2 API Manager 4.3 -> MCI CR Service",
      latencyMs: Date.now() - start,
      body: {
        success: true,
        transactionId: `WSO2-CR-${Math.floor(100000 + Math.random() * 900000)}`,
        data: {
          crNumber: cr,
          isValid,
          crStatus: isValid ? "سجل تجاري نشط (ACTIVE)" : "سجل تجاري منتهي / غير نشط",
          expiryDate: isValid ? "1450/04/15" : "1445/01/01",
          isicCodes: ["0141", "0146", "0161", "22003", "712041"],
          activityMatch: "مطابق للنشاط المطلوب",
          entityName: payload.entityName || "منشأة مسجلة",
        },
      },
    };
  }

  if (normalized.includes("env-check")) {
    return {
      ok: true,
      statusCode: 200,
      gateway: "WSO2 API Manager 4.3 -> NCEC Environmental API",
      latencyMs: Date.now() - start,
      body: {
        success: true,
        transactionId: `WSO2-ENV-${Math.floor(100000 + Math.random() * 900000)}`,
        data: {
          complianceStatus: "مطابق للاشتراطات البيئية (COMPLIANT)",
          clearanceCode: `NCEC-2026-${Math.floor(10000 + Math.random() * 89999)}`,
          region: payload.region || "الرياض",
        },
      },
    };
  }

  if (normalized.includes("issue-certificate")) {
    return {
      ok: true,
      statusCode: 200,
      gateway: "WSO2 API Manager 4.3 -> MEWA Digital Certificates",
      latencyMs: Date.now() - start,
      body: {
        success: true,
        transactionId: `WSO2-CERT-${Math.floor(100000 + Math.random() * 900000)}`,
        data: {
          certificateNumber: `NAAMA-CERT-2026-${Math.floor(10000 + Math.random() * 89999)}`,
          issuedAt: new Date().toISOString().split("T")[0],
          status: "ISSUED",
          verifyUrl: "https://naama.sa/verify",
        },
      },
    };
  }

  if (normalized.includes("suppliers") || normalized.includes("list")) {
    const filter = String(payload.parentValue || "");
    const allSuppliers = [
      { code: "SUP-01", label: "الشركة الوطنية للمياه - الرياض", region: "الرياض" },
      { code: "SUP-02", label: "شركة ينابيع نجد المرخصة", region: "الرياض" },
      { code: "SUP-03", label: "مؤسسة مصادر الشرقية للمياه", region: "الشرقية" },
      { code: "SUP-04", label: "شركة تحلية الخليج الصناعية", region: "الشرقية" },
      { code: "SUP-05", label: "شركة موارد الحجاز للمياه", region: "مكة المكرمة" },
      { code: "SUP-06", label: "مؤسسة سقيا المدينة المعتمدة", region: "المدينة المنورة" },
    ];
    const items = filter
      ? allSuppliers.filter((s) => s.region === filter || s.label.includes(filter))
      : allSuppliers;
    return {
      ok: true,
      statusCode: 200,
      gateway: "WSO2 API Manager 4.3 -> Licensed Suppliers Registry",
      latencyMs: Date.now() - start,
      body: {
        success: true,
        data: {
          items: items.length > 0 ? items : allSuppliers,
        },
      },
    };
  }

  if (normalized.includes("deed-verify")) {
    const deedNo = String(payload.deedNumber || payload.deed_number || "").trim();
    if (deedNo.startsWith("000")) {
      return {
        ok: true,
        statusCode: 200,
        gateway: "WSO2 API Manager 4.3 -> MOJ Real Estate Deeds",
        latencyMs: Date.now() - start,
        body: {
          success: false,
          transactionId: `WSO2-DEED-${Math.floor(100000 + Math.random() * 900000)}`,
          data: {
            valid: false,
            deedNumber: deedNo,
            errorMessage:
              "عذراً، رقم الصك المدخل غير ساري أو لا يعود لمقدم الطلب في نظام وزارة العدل. يرجى التحقق من رقم الصك.",
          },
        },
      };
    }
    return {
      ok: true,
      statusCode: 200,
      gateway: "WSO2 API Manager 4.3 -> MOJ Real Estate Deeds",
      latencyMs: Date.now() - start,
      body: {
        success: true,
        transactionId: `WSO2-DEED-${Math.floor(100000 + Math.random() * 900000)}`,
        data: {
          valid: true,
          deedNumber: deedNo || "310114025891",
          ownerName: payload.applicantName || "عبدالله عبدالرحمن الدخيل",
          deedArea: "6500",
          deedStatus: "صك إلكتروني ساري وموثق",
        },
      },
    };
  }

  if (normalized.includes("pre-submit-eligibility")) {
    const projectName = String(payload.projectName || payload.project_name || "");
    const deedNo = String(payload.deedNumber || payload.deed_number || "");
    if (projectName.includes("مخالف") || deedNo.startsWith("999")) {
      return {
        ok: true,
        statusCode: 200,
        gateway: "WSO2 API Manager 4.3 -> MEWA Eligibility Gate",
        latencyMs: Date.now() - start,
        body: {
          success: false,
          transactionId: `WSO2-ELIG-${Math.floor(100000 + Math.random() * 900000)}`,
          data: {
            eligible: false,
            errorMessage:
              "تعذر حفظ الطلب: يوجد طلب مماثل مفتوح حالياً أو مخالفة قائمة على هذا الموقع في أنظمة الوزارة.",
          },
        },
      };
    }
    return {
      ok: true,
      statusCode: 200,
      gateway: "WSO2 API Manager 4.3 -> MEWA Eligibility Gate",
      latencyMs: Date.now() - start,
      body: {
        success: true,
        transactionId: `WSO2-ELIG-${Math.floor(100000 + Math.random() * 900000)}`,
        data: {
          eligible: true,
          clearanceRef: `ELIG-2026-${Math.floor(1000 + Math.random() * 8999)}`,
          message: "المستفيد مؤهل ولا توجد مخالفات أو طلبات مكررة.",
        },
      },
    };
  }

  if (normalized.includes("post-submit-sadad")) {
    const reqNo = String(payload.requestNumber || "2026-00000");
    return {
      ok: true,
      statusCode: 200,
      gateway: "WSO2 API Manager 4.3 -> SADAD Billing Gateway",
      latencyMs: Date.now() - start,
      body: {
        success: true,
        transactionId: `WSO2-SADAD-${Math.floor(100000 + Math.random() * 900000)}`,
        data: {
          issued: true,
          requestNumber: reqNo,
          invoiceNumber: `SADAD-1448-${Math.floor(100000 + Math.random() * 899999)}`,
          amount: "250 ريال",
          status: "تم إصدار فاتورة سداد بنجاح",
        },
      },
    };
  }

  if (normalized.includes("fetch-livestock")) {
    return {
      ok: true,
      statusCode: 200,
      gateway: "WSO2 API Manager 4.3 -> Anaam Livestock Registry",
      latencyMs: Date.now() - start,
      body: {
        success: true,
        transactionId: `WSO2-ANIM-${Math.floor(100000 + Math.random() * 900000)}`,
        data: {
          found: true,
          animals: [
            { animal_type: "إبل", animal_count: "35" },
            { animal_type: "أغنام", animal_count: "120" },
          ],
        },
      },
    };
  }

  if (normalized.includes("payment-verify")) {
    return {
      ok: true,
      statusCode: 200,
      gateway: "WSO2 API Manager 4.3 -> SADAD Payment Gateway",
      latencyMs: Date.now() - start,
      body: {
        success: true,
        transactionId: `WSO2-PAY-${Math.floor(100000 + Math.random() * 900000)}`,
        data: {
          paid: true,
          invoiceNo: payload.invoiceNo || `SDD-${new Date().getFullYear()}-100001`,
          paymentRef: `PAY-${Math.floor(10000000 + Math.random() * 89999999)}`,
          status: "تم تأكيد السداد بنجاح",
        },
      },
    };
  }

  if (normalized.includes("agri-record-verify")) {
    const idVal = String(payload.crNumber || payload.nationalId || "1016391953");
    const isValid = !idVal.endsWith("00");
    return {
      ok: true,
      statusCode: 200,
      gateway: "WSO2 API Manager 4.3 -> MEWA Agricultural Registry",
      latencyMs: Date.now() - start,
      body: {
        success: true,
        transactionId: `WSO2-AGR-${Math.floor(100000 + Math.random() * 900000)}`,
        data: {
          isValid,
          recordNumber: `AGR-1447-${idVal.slice(-5)}`,
          expiryDate: isValid ? "1449/08/20" : "1445/02/10",
          status: isValid ? "سجل زراعي ساري المفعول" : "لا يوجد سجل زراعي ساري",
        },
      },
    };
  }

  if (normalized.includes("violations-check")) {
    const idVal = String(payload.crNumber || payload.nationalId || "1016391953");
    const hasViolations = idVal.endsWith("99");
    return {
      ok: true,
      statusCode: 200,
      gateway: "WSO2 API Manager 4.3 -> MEWA Violations & Fines",
      latencyMs: Date.now() - start,
      body: {
        success: true,
        transactionId: `WSO2-VIO-${Math.floor(100000 + Math.random() * 900000)}`,
        data: {
          hasViolations,
          violationCount: hasViolations ? 2 : 0,
          status: hasViolations
            ? "توجد مخالفات قائمة غير مسددة"
            : "لا توجد مخالفات قائمة",
        },
      },
    };
  }

  if (normalized.includes("nafath-profile")) {
    const nid = String(payload.nationalId || "1016391953");
    const isResident = nid.startsWith("2");
    const age = nid.endsWith("17") ? 17 : nid.endsWith("19") ? 19 : 29;
    return {
      ok: true,
      statusCode: 200,
      gateway: "WSO2 API Manager 4.3 -> NIC / Nafath Profile",
      latencyMs: Date.now() - start,
      body: {
        success: true,
        transactionId: `WSO2-NIC-${Math.floor(100000 + Math.random() * 900000)}`,
        data: {
          nationalId: nid,
          age,
          nationalityCode: isResident ? "RESIDENT" : "SA",
          nationalityAr: isResident ? "مقيم" : "سعودي",
        },
      },
    };
  }

  if (normalized.includes("calculate-fee") || normalized.includes("fee-quote")) {
    const rawCount =
      Number(
        payload.count ??
          payload.quantity ??
          payload.area ??
          payload.animalCount ??
          payload.heads ??
          1
      ) || 1;
    const baseFee = Number(payload.baseFee ?? 150) || 150;
    const unitPrice = 50;
    const computed = Math.max(0, Math.round(baseFee + Math.max(0, rawCount - 1) * unitPrice));
    return {
      ok: true,
      statusCode: 200,
      gateway: "WSO2 API Manager 4.3 -> MEWA Revenue & Fees Engine",
      latencyMs: Date.now() - start,
      body: {
        success: true,
        transactionId: `WSO2-FEE-${Math.floor(100000 + Math.random() * 900000)}`,
        data: {
          feeAmount: computed,
          amount: computed,
          currency: "SAR",
          breakdown: `رسم أساسي (${baseFee} ر.س) + معامل العدد (${rawCount})`,
          status: "تم احتساب رسوم الخدمة بنجاح",
        },
      },
    };
  }

  // Generic dynamic WSO2 mock response for any custom endpoint defined by Admin
  return {
    ok: true,
    statusCode: 200,
    gateway: `WSO2 API Manager 4.3 -> ${endpointPath}`,
    latencyMs: Date.now() - start,
    body: {
      success: true,
      transactionId: `WSO2-GEN-${Math.floor(100000 + Math.random() * 900000)}`,
      data: {
        status: "تم التنفيذ بنجاح (SUCCESS)",
        referenceCode: `REF-${Math.floor(100000 + Math.random() * 899999)}`,
        echoPayload: payload,
      },
    },
  };
}
