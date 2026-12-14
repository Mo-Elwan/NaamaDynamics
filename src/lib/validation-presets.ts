export interface RegexPreset {
  key: string;
  label: string;
  pattern: string;
  errorMessage: string;
  example: string;
}

export const TEXT_VALIDATION_PRESETS: RegexPreset[] = [
  {
    key: "NONE",
    label: "بدون تحقق مخصص (أي نص)",
    pattern: "",
    errorMessage: "",
    example: "",
  },
  {
    key: "EMAIL",
    label: "البريد الإلكتروني (Email)",
    pattern: "^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$",
    errorMessage: "يرجى إدخال بريد إلكتروني صحيح (مثال: name@domain.com)",
    example: "name@mewa.gov.sa",
  },
  {
    key: "SA_MOBILE",
    label: "رقم الجوال السعودي (05xxxxxxxx)",
    pattern: "^(05|5|\\+9665|009665)[0-9]{8}$",
    errorMessage: "يرجى إدخال رقم جوال سعودي صحيح (مثال: 0551234567)",
    example: "0551234567",
  },
  {
    key: "SA_NATIONAL_ID",
    label: "رقم الهوية الوطنية / الإقامة (10 أرقام)",
    pattern: "^[12][0-9]{9}$",
    errorMessage: "يرجى إدخال رقم هوية وطنية أو إقامة صحيح مكون من 10 أرقام يبدأ بـ 1 أو 2",
    example: "1016391953",
  },
  {
    key: "SA_CR_NUMBER",
    label: "رقم السجل التجاري (10 أرقام)",
    pattern: "^[0-9]{10}$",
    errorMessage: "يرجى إدخال رقم سجل تجاري صحيح مكون من 10 أرقام",
    example: "1010123456",
  },
  {
    key: "SA_UNIFIED_NO",
    label: "الرقم الموحد للمنشأة (700xxxxxxx)",
    pattern: "^700[0-9]{7}$",
    errorMessage: "يرجى إدخال الرقم الموحد للمنشأة صحيحاً (10 أرقام تبدأ بـ 700)",
    example: "7001477913",
  },
  {
    key: "SA_IBAN",
    label: "رقم الآيبان السعودي (SA + 22 رقم)",
    pattern: "^SA[0-9]{22}$",
    errorMessage: "يرجى إدخال رقم آيبان سعودي صحيح يبدأ بـ SA متبوعاً بـ 22 رقماً",
    example: "SA0380000000608010167519",
  },
  {
    key: "ARABIC_ONLY",
    label: "حروف عربية فقط",
    pattern: "^[\\u0600-\\u06FF\\s]+$",
    errorMessage: "يرجى إدخال حروف عربية فقط بدون أرقام أو رموز",
    example: "المملكة العربية السعودية",
  },
  {
    key: "ENGLISH_ONLY",
    label: "حروف إنجليزية فقط",
    pattern: "^[A-Za-z\\s]+$",
    errorMessage: "يرجى إدخال حروف إنجليزية فقط",
    example: "Naama Platform",
  },
  {
    key: "NUMBERS_ONLY",
    label: "أرقام فقط",
    pattern: "^[0-9]+$",
    errorMessage: "يرجى إدخال أرقام فقط",
    example: "123456",
  },
  {
    key: "URL",
    label: "رابط موقع إلكتروني (URL)",
    pattern: "^https?:\\/\\/[^\\s/$.?#].[^\\s]*$",
    errorMessage: "يرجى إدخال رابط إلكتروني صحيح يبدأ بـ http:// أو https://",
    example: "https://naama.sa",
  },
  {
    key: "CUSTOM",
    label: "تعبير نمطي مخصص (Custom Regex)",
    pattern: "",
    errorMessage: "القيمة المدخلة لا تطابق التنسيق المطلوب",
    example: "",
  },
];

export function validateTextFieldValue(
  value: string,
  options: {
    label: string;
    maxLength?: number;
    validationPreset?: string;
    customRegex?: string;
    validationMessage?: string;
  }
): string | null {
  const limit = Math.min(Math.max(Number(options.maxLength) || 255, 1), 255);
  if (value.length > limit) {
    return `الحقل "${options.label}" يجب ألا يتجاوز ${limit} حرفاً.`;
  }

  if (!value.trim()) return null;

  const presetKey = options.validationPreset || "NONE";
  if (presetKey === "NONE") return null;

  let pattern = "";
  let defaultMsg = "القيمة المدخلة غير مطابقة للصيغة المطلوبة.";

  if (presetKey === "CUSTOM") {
    pattern = (options.customRegex || "").trim();
  } else {
    const found = TEXT_VALIDATION_PRESETS.find((p) => p.key === presetKey);
    if (found) {
      pattern = found.pattern;
      defaultMsg = found.errorMessage;
    }
  }

  if (!pattern) return null;

  try {
    const re = new RegExp(pattern);
    if (!re.test(value.trim())) {
      return `${options.label}: ${options.validationMessage?.trim() || defaultMsg}`;
    }
  } catch {
    // Ignore invalid custom regex at runtime
  }

  return null;
}
