"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import QRCode from "qrcode";
import { Printer, ArrowRight, CheckCircle2, Loader2 } from "lucide-react";
import { NaamaOfficialLogo, MewaOfficialEmblem } from "@/components/NaamaBrandMarks";
import {
  computeVatBreakdown,
  getPaymentMethodLabel,
} from "@/lib/payment-methods";
import type { ParsedRequest } from "@/lib/types";

export default function RequestTaxInvoicePage() {
  const params = useParams<{ id: string }>();
  const requestId = params?.id;

  const [reqData, setReqData] = useState<ParsedRequest | null>(null);
  const [loading, setLoading] = useState(true);
  const [qrUrl, setQrUrl] = useState<string>("");
  const [paymentMethodLabel, setPaymentMethodLabel] = useState<string>(
    getPaymentMethodLabel(null)
  );

  useEffect(() => {
    if (!requestId) return;
    fetch(`/api/requests/${requestId}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then(async (data: ParsedRequest | null) => {
        if (!data) return;
        setReqData(data);

        const payLog = (data.logs || []).find((l) => l.action === "PAYMENT_VERIFIED");
        if (payLog?.payloadSnapshot) {
          try {
            const snap = JSON.parse(payLog.payloadSnapshot) as {
              paymentMethod?: string;
              paymentMethodLabel?: string;
            };
            if (snap.paymentMethodLabel) {
              setPaymentMethodLabel(snap.paymentMethodLabel);
            } else if (snap.paymentMethod) {
              setPaymentMethodLabel(getPaymentMethodLabel(snap.paymentMethod));
            }
          } catch {
            // ignore
          }
        }

        const vat = computeVatBreakdown(Number(data.paymentAmount ?? 0));
        const qrPayload = JSON.stringify({
          seller: "MEWA - Naama Platform",
          vatNumber: "310000000000003",
          invoiceNo: data.paymentInvoiceNo || data.requestNumber,
          paymentRef: data.paymentRef || "",
          total: vat.total,
          vat: vat.vatAmount,
          paidAt: data.paidAt || data.updatedAt,
        });
        const qr = await QRCode.toDataURL(qrPayload, {
          width: 180,
          margin: 1,
          color: { dark: "#0B4F32", light: "#FFFFFF" },
        }).catch(() => "");
        setQrUrl(qr);
      })
      .finally(() => setLoading(false));
  }, [requestId]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center gap-2 text-slate-600">
        <Loader2 className="w-5 h-5 animate-spin text-[#1B8354]" />
        <span className="font-bold text-sm">جاري تجهيز الفاتورة الضريبية...</span>
      </div>
    );
  }

  if (!reqData) {
    return (
      <div className="max-w-xl mx-auto py-20 px-6 text-center space-y-4">
        <p className="font-bold text-slate-700">الفاتورة غير متوفرة.</p>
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
  const paidDate = reqData.paidAt
    ? new Date(reqData.paidAt).toLocaleString("ar-SA")
    : new Date(reqData.updatedAt).toLocaleString("ar-SA");

  return (
    <div className="min-h-screen bg-[#F4F6F5] print:bg-white py-8 px-4 print:p-0">
      {/* Toolbar (hidden when printing) */}
      <div className="max-w-[210mm] mx-auto mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href={`/requests/${reqData.id}`}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700"
        >
          <ArrowRight className="w-4 h-4" />
          العودة إلى تفاصيل الطلب
        </Link>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#1B8354] hover:bg-[#146C43] text-white text-xs font-bold shadow-sm cursor-pointer"
        >
          <Printer className="w-4 h-4" />
          طباعة / حفظ كـ PDF
        </button>
      </div>

      {/* A4 Tax Invoice Sheet */}
      <div className="max-w-[210mm] mx-auto bg-white border border-slate-200 print:border-0 rounded-2xl print:rounded-none shadow-sm print:shadow-none overflow-hidden">
        {/* Top Green Accent Band */}
        <div className="h-2 bg-gradient-to-l from-[#0B4F32] via-[#1B8354] to-[#146C43]" />

        <div className="p-8 md:p-10 space-y-7 text-xs">
          {/* Header */}
          <div className="flex flex-wrap items-start justify-between gap-6 border-b border-slate-200 pb-6">
            <div className="space-y-2">
                <div className="flex items-center gap-4">
                  <NaamaOfficialLogo size="md" />
                  <div className="h-8 w-px bg-slate-200" />
                  <MewaOfficialEmblem />
                </div>
              <div className="text-slate-600 pt-1">
                وزارة البيئة والمياه والزراعة — منصة نما الإلكترونية
              </div>
              <div className="text-[11px] text-slate-500">
                الرقم الضريبي: <span className="font-mono font-bold text-slate-800">310000000000003</span> (تجريبي)
              </div>
            </div>

            <div className="text-left space-y-1">
              <h1 className="text-xl font-extrabold text-[#182A36]">
                فاتورة ضريبية مبسطة
              </h1>
              <div className="text-[11px] font-mono text-slate-500">
                Simplified Tax Invoice
              </div>
              <div className="inline-flex items-center gap-1.5 mt-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[#146C43] font-bold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {reqData.paymentStatus === "PAID" ? "مدفوعة (PAID)" : "بانتظار السداد (UNPAID)"}
              </div>
            </div>
          </div>

          {/* Invoice & Beneficiary Metadata */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2">
              <div className="font-extrabold text-slate-900 border-b border-slate-200 pb-1.5">
                بيانات الفاتورة والدفع
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">رقم الفاتورة</span>
                <span className="font-mono font-bold text-slate-900">
                  {reqData.paymentInvoiceNo || `INV-${reqData.requestNumber}`}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">الرقم المرجعي للدفع</span>
                <span className="font-mono font-extrabold text-[#146C43]">
                  {reqData.paymentRef || "—"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">رقم الطلب</span>
                <span className="font-mono font-bold text-slate-900">
                  {reqData.requestNumber}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">طريقة الدفع</span>
                <span className="font-bold text-slate-900">{paymentMethodLabel}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">تاريخ ووقت الإصدار</span>
                <span className="font-bold text-slate-900">{paidDate}</span>
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2">
              <div className="font-extrabold text-slate-900 border-b border-slate-200 pb-1.5">
                بيانات المستفيد (العميل)
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">الاسم</span>
                <span className="font-bold text-slate-900">
                  {reqData.applicantOrgName || reqData.applicantName}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">رقم الهوية / السجل</span>
                <span className="font-mono font-bold text-slate-900">
                  {reqData.applicantCrNumber || reqData.applicantNationalId}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">البريد الإلكتروني</span>
                <span className="font-mono text-slate-800">{reqData.applicantEmail}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">رقم الجوال</span>
                <span className="font-mono text-slate-800">{reqData.applicantPhone}</span>
              </div>
            </div>
          </div>

          {/* Items Table */}
          <div className="rounded-xl border border-slate-200 overflow-hidden">
            <table className="w-full text-right">
              <thead className="bg-[#182A36] text-white">
                <tr>
                  <th className="p-3 font-bold">البيان (الخدمة)</th>
                  <th className="p-3 font-bold text-center">الكمية</th>
                  <th className="p-3 font-bold text-center">السعر قبل الضريبة</th>
                  <th className="p-3 font-bold text-center">الضريبة (15%)</th>
                  <th className="p-3 font-bold text-center">الإجمالي شامل الضريبة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                <tr>
                  <td className="p-3.5">
                    <div className="font-extrabold text-slate-900">
                      رسوم خدمة: {reqData.serviceName}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      طلب رقم {reqData.requestNumber}
                    </div>
                  </td>
                  <td className="p-3.5 text-center font-mono">1</td>
                  <td className="p-3.5 text-center font-mono">
                    {vat.subtotal.toLocaleString("en-US", { minimumFractionDigits: 2 })} ر.س
                  </td>
                  <td className="p-3.5 text-center font-mono">
                    {vat.vatAmount.toLocaleString("en-US", { minimumFractionDigits: 2 })} ر.س
                  </td>
                  <td className="p-3.5 text-center font-mono font-extrabold text-[#1B8354]">
                    {vat.total.toLocaleString("en-US", { minimumFractionDigits: 2 })} ر.س
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Totals + QR */}
          <div className="flex flex-wrap items-center justify-between gap-6 pt-2">
            <div className="flex items-center gap-4">
              {qrUrl && (
                <div className="p-2 rounded-xl border border-slate-200 bg-white">
                  <img
                    src={qrUrl}
                    alt="QR Tax Invoice"
                    className="w-28 h-28 object-contain"
                  />
                </div>
              )}
              <div className="text-[11px] text-slate-500 space-y-1 max-w-xs">
                <div className="font-bold text-slate-800">
                  رمز التحقق الإلكتروني (QR)
                </div>
                <p>
                  فاتورة صادرة إلكترونياً من منصة نما ولا تحتاج إلى توقيع أو ختم يدوي.
                </p>
              </div>
            </div>

            <div className="w-full sm:w-72 rounded-xl bg-[#F0F7F4] border border-emerald-200 p-4 space-y-2">
              <div className="flex justify-between text-slate-600">
                <span>المجموع قبل الضريبة</span>
                <span className="font-mono font-bold">
                  {vat.subtotal.toLocaleString("en-US", { minimumFractionDigits: 2 })} ر.س
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>ضريبة القيمة المضافة (15%)</span>
                <span className="font-mono font-bold">
                  {vat.vatAmount.toLocaleString("en-US", { minimumFractionDigits: 2 })} ر.س
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-emerald-200 text-sm">
                <span className="font-extrabold text-[#0B4F32]">الإجمالي المدفوع</span>
                <span className="font-mono font-extrabold text-[#1B8354]">
                  {vat.total.toLocaleString("en-US", { minimumFractionDigits: 2 })} ر.س
                </span>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="pt-5 border-t border-slate-200 text-center text-[11px] text-slate-400">
            منصة نما الإلكترونية — وزارة البيئة والمياه والزراعة | نموذج فاتورة ضريبية تجريبية (محاكاة)
          </div>
        </div>
      </div>
    </div>
  );
}
