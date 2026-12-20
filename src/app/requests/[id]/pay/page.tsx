"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  CreditCard,
  ShieldCheck,
  CheckCircle2,
  Copy,
  Check,
  Printer,
  ArrowRight,
  Lock,
  Loader2,
  Landmark,
  Smartphone,
  Wallet,
} from "lucide-react";
import { NaamaOfficialLogo } from "@/components/NaamaBrandMarks";
import {
  PAYMENT_METHODS,
  computeVatBreakdown,
  getPaymentMethodLabel,
  type PaymentMethodCode,
} from "@/lib/payment-methods";
import type { ParsedRequest } from "@/lib/types";

export default function RequestPaymentSimulatorPage() {
  const params = useParams<{ id: string }>();
  const requestId = params?.id;

  const [reqData, setReqData] = useState<ParsedRequest | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethodCode>("MADA");
  const [cardLast4, setCardLast4] = useState("4829");
  const [cardHolder, setCardHolder] = useState("");
  const [paying, setPaying] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedRef, setCopiedRef] = useState(false);
  const [paidMethodCode, setPaidMethodCode] = useState<PaymentMethodCode | null>(null);

  useEffect(() => {
    if (!requestId) return;
    fetch(`/api/requests/${requestId}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: ParsedRequest | null) => {
        if (data) {
          setReqData(data);
          setCardHolder(data.applicantName || "");
          // Extract stored paymentMethod if already paid
          const payLog = (data.logs || []).find((l) => l.action === "PAYMENT_VERIFIED");
          if (payLog?.payloadSnapshot) {
            try {
              const snap = JSON.parse(payLog.payloadSnapshot) as {
                paymentMethod?: PaymentMethodCode;
              };
              if (snap.paymentMethod) setPaidMethodCode(snap.paymentMethod);
            } catch {
              // ignore
            }
          }
        }
      })
      .finally(() => setLoading(false));
  }, [requestId]);

  const handleConfirmPayment = async () => {
    if (!reqData) return;
    setPaying(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/requests/${reqData.id}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "CONFIRM_PAYMENT",
          paymentMethod: selectedMethod,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setErrorMsg(err.error || "تعذر إتمام عملية السداد.");
        return;
      }
      const updated = (await res.json()) as ParsedRequest;
      setReqData(updated);
      setPaidMethodCode(selectedMethod);
    } catch {
      setErrorMsg("حدث خطأ أثناء الاتصال ببوابة الدفع.");
    } finally {
      setPaying(false);
    }
  };

  const handleCopyRef = async (ref: string) => {
    try {
      await navigator.clipboard.writeText(ref);
      setCopiedRef(true);
      setTimeout(() => setCopiedRef(false), 1800);
    } catch {
      // ignore
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-6 py-20 flex items-center justify-center gap-2 text-slate-600">
        <Loader2 className="w-5 h-5 animate-spin text-[#1B8354]" />
        <span className="font-bold text-sm">جاري تحميل بوابة السداد...</span>
      </div>
    );
  }

  if (!reqData) {
    return (
      <div className="max-w-2xl mx-auto px-6 py-20 text-center space-y-4">
        <p className="text-slate-600 font-bold">الطلب غير موجود.</p>
        <Link
          href="/my-requests"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#1B8354] text-white text-sm font-bold"
        >
          العودة إلى طلباتي
        </Link>
      </div>
    );
  }

  const amount = Number(reqData.paymentAmount ?? 0);
  const vat = computeVatBreakdown(amount);
  const isPaid = reqData.paymentStatus === "PAID" && Boolean(reqData.paymentRef);

  const methodIcon = (code: PaymentMethodCode) => {
    if (code === "MADA") return <CreditCard className="w-5 h-5" />;
    if (code === "CARD") return <Wallet className="w-5 h-5" />;
    if (code === "SADAD") return <Landmark className="w-5 h-5" />;
    return <Smartphone className="w-5 h-5" />;
  };

  return (
    <div className="min-h-[80vh] bg-[#F4F6F5] py-10 px-4">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <NaamaOfficialLogo size="md" />
            <div className="border-r border-slate-300 pr-3">
              <div className="text-sm font-extrabold text-[#182A36]">
                محاكي بوابة الدفع الإلكتروني
              </div>
              <div className="text-[11px] text-slate-500">
                بيئة تجريبية آمنة — وزارة البيئة والمياه والزراعة
              </div>
            </div>
          </div>

          <Link
            href={`/requests/${reqData.id}`}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700"
          >
            <ArrowRight className="w-4 h-4" />
            العودة إلى تفاصيل الطلب
          </Link>
        </div>

        {/* PAID SUCCESS STATE */}
        {isPaid ? (
          <div className="bg-white rounded-2xl border border-emerald-200 shadow-sm overflow-hidden">
            <div className="bg-[#1B8354] text-white p-8 text-center space-y-3">
              <div className="w-16 h-16 rounded-full bg-white/15 border border-white/30 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-9 h-9 text-white" />
              </div>
              <h1 className="text-2xl font-extrabold">تم سداد رسوم الخدمة بنجاح</h1>
              <p className="text-sm text-emerald-50">
                تم توثيق عملية الدفع وإعادة الطلب تلقائياً للجهة المختصة لاستكمال المعالجة.
              </p>
            </div>

            <div className="p-6 md:p-8 space-y-6">
              {/* Prominent Reference Box */}
              <div className="rounded-xl bg-[#F0F7F4] border-2 border-[#1B8354]/30 p-5 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-bold text-[#146C43]">
                    الرقم المرجعي للدفع (Payment Reference)
                  </div>
                  <div className="text-2xl font-extrabold font-mono text-[#0B4F32] mt-1 tracking-wider">
                    {reqData.paymentRef}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyRef(reqData.paymentRef || "")}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white border border-emerald-300 text-[#146C43] text-xs font-bold hover:bg-emerald-50 cursor-pointer"
                >
                  {copiedRef ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  {copiedRef ? "تم النسخ" : "نسخ الرقم المرجعي"}
                </button>
              </div>

              {/* Payment Summary Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-slate-500">رقم الطلب</div>
                  <div className="font-mono font-extrabold text-slate-900 mt-1">
                    {reqData.requestNumber}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-slate-500">رقم الفاتورة</div>
                  <div className="font-mono font-extrabold text-slate-900 mt-1">
                    {reqData.paymentInvoiceNo || "—"}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-slate-500">طريقة الدفع</div>
                  <div className="font-extrabold text-slate-900 mt-1">
                    {getPaymentMethodLabel(paidMethodCode)}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-slate-500">المبلغ المدفوع (شامل الضريبة)</div>
                  <div className="font-extrabold text-[#1B8354] mt-1">
                    {vat.total.toLocaleString("en-US", { minimumFractionDigits: 2 })} ر.س
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <Link
                  href={`/requests/${reqData.id}/invoice`}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#182A36] hover:bg-slate-800 text-white text-sm font-bold shadow-sm transition"
                >
                  <Printer className="w-4 h-4" />
                  <span>عرض وطباعة الفاتورة الضريبية</span>
                </Link>
                <Link
                  href={`/requests/${reqData.id}`}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#1B8354] hover:bg-[#146C43] text-white text-sm font-bold shadow-sm transition"
                >
                  <span>متابعة تفاصيل الطلب</span>
                </Link>
              </div>
            </div>
          </div>
        ) : (
          /* PAYMENT SIMULATOR CHECKOUT */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Right: Payment Methods Selection */}
            <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 space-y-5 shadow-xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h1 className="text-lg font-extrabold text-slate-900">
                    اختر طريقة الدفع المناسبة
                  </h1>
                  <p className="text-xs text-slate-500 mt-0.5">
                    هذه الصفحة تحاكي بوابة الدفع الإلكتروني لاختبار تجربة المستفيد كاملة.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[#146C43] text-[10px] font-bold">
                  <Lock className="w-3 h-3" />
                  اتصال آمن
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {PAYMENT_METHODS.map((m) => {
                  const active = selectedMethod === m.code;
                  return (
                    <button
                      key={m.code}
                      type="button"
                      onClick={() => setSelectedMethod(m.code)}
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
                        {methodIcon(m.code)}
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

              {/* Simulated Method Form */}
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3 text-xs">
                {(selectedMethod === "MADA" || selectedMethod === "CARD") && (
                  <>
                    <div className="font-bold text-slate-800">
                      بيانات البطاقة (تجريبية — لا يتم خصم أي مبلغ فعلي)
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-slate-600 mb-1">
                          اسم حامل البطاقة
                        </label>
                        <input
                          value={cardHolder}
                          onChange={(e) => setCardHolder(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-slate-600 mb-1">
                          رقم البطاقة (محاكاة)
                        </label>
                        <input
                          dir="ltr"
                          value={`**** **** **** ${cardLast4}`}
                          onChange={(e) =>
                            setCardLast4(e.target.value.replace(/\D/g, "").slice(-4) || "4829")
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono text-center"
                        />
                      </div>
                    </div>
                  </>
                )}

                {selectedMethod === "SADAD" && (
                  <div className="space-y-1.5">
                    <div className="font-bold text-slate-800">
                      بيانات فاتورة سداد (رقم المفوتر: 048)
                    </div>
                    <div className="flex items-center justify-between bg-white border border-amber-200 rounded-lg px-3 py-2">
                      <span className="text-slate-600">رقم الفاتورة</span>
                      <span className="font-mono font-extrabold text-amber-900">
                        {reqData.paymentInvoiceNo || "SDD-2026-000000"}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500">
                      اضغط زر التأكيد أدناه لمحاكاة إشعار السداد الفوري من نظام سداد.
                    </p>
                  </div>
                )}

                {selectedMethod === "APPLE_PAY" && (
                  <div className="flex items-center gap-3 text-slate-700">
                    <div className="w-9 h-9 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
                      <Smartphone className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="font-bold">الدفع السريع عبر Apple Pay</div>
                      <div className="text-[11px] text-slate-500">
                        سيتم تأكيد العملية وتوليد الرقم المرجعي فوراً عند الضغط على زر التأكيد.
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {errorMsg && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                  {errorMsg}
                </div>
              )}

              <button
                type="button"
                disabled={paying}
                onClick={handleConfirmPayment}
                className="w-full py-3.5 rounded-xl bg-[#1B8354] hover:bg-[#146C43] text-white text-sm font-extrabold flex items-center justify-center gap-2 shadow-sm transition cursor-pointer disabled:opacity-60"
              >
                {paying ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>جاري تنفيذ عملية السداد وإصدار المرجع...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>
                      تأكيد سداد {vat.total.toLocaleString("en-US", { minimumFractionDigits: 2 })} ر.س عبر{" "}
                      {PAYMENT_METHODS.find((m) => m.code === selectedMethod)?.labelAr}
                    </span>
                  </>
                )}
              </button>
            </div>

            {/* Left: Invoice Summary */}
            <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-xs">
              <h2 className="text-base font-extrabold text-slate-900 border-b border-slate-100 pb-3">
                ملخص الفاتورة الضريبية
              </h2>

              <div className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">الخدمة</span>
                  <span className="font-bold text-slate-900 text-left max-w-[60%]">
                    {reqData.serviceName}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">رقم الطلب</span>
                  <span className="font-mono font-bold text-slate-900">
                    {reqData.requestNumber}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">رقم الفاتورة</span>
                  <span className="font-mono font-bold text-slate-900">
                    {reqData.paymentInvoiceNo || "—"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">المستفيد</span>
                  <span className="font-bold text-slate-900">
                    {reqData.applicantName}
                  </span>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">المبلغ قبل الضريبة</span>
                  <span className="font-mono font-bold text-slate-800">
                    {vat.subtotal.toLocaleString("en-US", { minimumFractionDigits: 2 })} ر.س
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">ضريبة القيمة المضافة (15%)</span>
                  <span className="font-mono font-bold text-slate-800">
                    {vat.vatAmount.toLocaleString("en-US", { minimumFractionDigits: 2 })} ر.س
                  </span>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-sm">
                  <span className="font-extrabold text-slate-900">
                    الإجمالي المستحق
                  </span>
                  <span className="font-mono font-extrabold text-[#1B8354] text-lg">
                    {vat.total.toLocaleString("en-US", { minimumFractionDigits: 2 })} ر.س
                  </span>
                </div>
              </div>

              <div className="rounded-xl bg-[#F0F7F4] border border-emerald-200 p-3 text-[11px] text-[#146C43] leading-relaxed">
                بعد تأكيد السداد سيظهر لك <strong>الرقم المرجعي للدفع</strong> مباشرةً مع إمكانية طباعة <strong>الفاتورة الضريبية الرسمية</strong>.
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
