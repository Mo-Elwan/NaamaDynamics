export type PaymentMethodCode = "MADA" | "CARD" | "SADAD" | "APPLE_PAY";

export interface PaymentMethodDef {
  code: PaymentMethodCode;
  labelAr: string;
  labelEn: string;
  subtitle: string;
  badge: string;
  accentCls: string;
}

export const PAYMENT_METHODS: PaymentMethodDef[] = [
  {
    code: "MADA",
    labelAr: "بطاقة مدى",
    labelEn: "mada",
    subtitle: "الدفع الفوري عبر بطاقات مدى البنكية المحلية",
    badge: "الأكثر استخداماً",
    accentCls: "border-emerald-300 bg-emerald-50/60 text-[#146C43]",
  },
  {
    code: "CARD",
    labelAr: "بطاقة ائتمانية",
    labelEn: "Visa / Mastercard",
    subtitle: "الدفع باستخدام البطاقات الائتمانية العالمية",
    badge: "فوري",
    accentCls: "border-sky-300 bg-sky-50/60 text-sky-800",
  },
  {
    code: "SADAD",
    labelAr: "نظام سداد",
    labelEn: "SADAD",
    subtitle: "السداد عبر فاتورة سداد من خلال التطبيق البنكي",
    badge: "مفوتر 048",
    accentCls: "border-amber-300 bg-amber-50/60 text-amber-800",
  },
  {
    code: "APPLE_PAY",
    labelAr: "Apple Pay",
    labelEn: "Apple Pay",
    subtitle: "الدفع السريع والآمن عبر محفظة Apple Pay",
    badge: "سريع",
    accentCls: "border-slate-300 bg-slate-100 text-slate-900",
  },
];

export function getPaymentMethodLabel(code?: string | null): string {
  const found = PAYMENT_METHODS.find((m) => m.code === code);
  return found ? `${found.labelAr} (${found.labelEn})` : "مدى / سداد الإلكتروني";
}

export interface VatBreakdown {
  total: number;
  subtotal: number;
  vatRate: number;
  vatAmount: number;
}

export function computeVatBreakdown(totalInclusive: number, vatRate = 0.15): VatBreakdown {
  const total = Math.max(0, Number(totalInclusive) || 0);
  const subtotal = Math.round((total / (1 + vatRate)) * 100) / 100;
  const vatAmount = Math.round((total - subtotal) * 100) / 100;
  return {
    total: Math.round(total * 100) / 100,
    subtotal,
    vatRate,
    vatAmount,
  };
}
