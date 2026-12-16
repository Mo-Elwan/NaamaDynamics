"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import QRCode from "qrcode";
import { Printer, ArrowRight, ShieldCheck, ExternalLink } from "lucide-react";
import type { ParsedRequest } from "@/lib/types";
import { BENEFICIARY_LABELS } from "@/lib/types";
import { evaluateBusinessRules } from "@/lib/rules-engine";

export default function CertificatePdfPage() {
  const params = useParams<{ id: string }>();
  const [reqData, setReqData] = useState<ParsedRequest | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [verifyUrl, setVerifyUrl] = useState<string>("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch(`/api/requests/${params.id}`);
        if (res.ok) {
          const parsed = (await res.json()) as ParsedRequest;
          setReqData(parsed);
          const certCode = parsed.certificateNumber || parsed.requestNumber;
          const url = `${window.location.origin}/verify/${encodeURIComponent(certCode)}`;
          setVerifyUrl(url);
          const dataUrl = await QRCode.toDataURL(url, {
            width: 180,
            margin: 1,
            color: { dark: "#182A36", light: "#FFFFFF" },
          });
          setQrDataUrl(dataUrl);
        }
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [params.id]);

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto p-10">
        <div className="h-[680px] bg-slate-100 rounded-2xl animate-pulse" />
      </div>
    );
  }

  if (!reqData || !reqData.certificateNumber) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <p className="text-slate-600 text-sm">
          لم يتم إصدار شهادة أو تصريح إلكتروني لهذا الطلب بعد.
        </p>
        <Link
          href={`/requests/${params.id}`}
          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#182A36] text-white text-xs font-bold"
        >
          <ArrowRight className="w-4 h-4" />
          العودة لتفاصيل الطلب
        </Link>
      </div>
    );
  }

  const rulesEval = evaluateBusinessRules(
    reqData.businessRulesSnapshot,
    reqData.formData,
    reqData.applicantType
  );

  // Collect concise non-empty scalar fields for the certificate table
  const certFields: Array<{ label: string; value: string }> = [];
  for (const step of reqData.formSchemaSnapshot) {
    if (rulesEval.hiddenSteps.has(step.id)) continue;
    for (const sec of step.sections) {
      if (rulesEval.hiddenSections.has(sec.id)) continue;
      if (sec.isRepeatable) {
        const rows = Array.isArray(reqData.formData[sec.id])
          ? (reqData.formData[sec.id] as Array<Record<string, unknown>>)
          : [];
        if (rows.length > 0) {
          certFields.push({
            label: sec.title,
            value: `${rows.length} سجلات مسجلة`,
          });
        }
        continue;
      }
      for (const fld of sec.fields) {
        if (fld.hidden || rulesEval.hiddenFields.has(fld.key)) continue;
        const val = reqData.formData[fld.key];
        if (val === undefined || val === null || val === "") continue;
        let display = "";
        if (fld.type === "checkbox") {
          display = val ? "نعم" : "لا";
        } else if (fld.type === "map") {
          if (Array.isArray(val)) {
            display = `${val.length} إحداثيات جغرافية`;
          } else if (typeof val === "object" && val !== null && "lat" in val && "lng" in val) {
            const c = val as { lat: number; lng: number };
            display = `${Number(c.lat).toFixed(5)}, ${Number(c.lng).toFixed(5)}`;
          } else {
            display = String(val);
          }
        } else {
          display = String(val);
        }
        certFields.push({ label: fld.label, value: display });
      }
    }
  }

  return (
    <div className="min-h-screen bg-slate-100 py-8 px-4 print:bg-white print:p-0">
      <style jsx global>{`
        @media print {
          @page {
            size: A4;
            margin: 10mm;
          }
          body {
            background: #ffffff !important;
          }
          header,
          footer,
          nav {
            display: none !important;
          }
        }
      `}</style>

      {/* Top Action Bar (hidden when printing / saving PDF) */}
      <div className="max-w-[820px] mx-auto mb-5 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href={`/requests/${reqData.id}`}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700"
        >
          <ArrowRight className="w-4 h-4" />
          العودة لتفاصيل الطلب
        </Link>
        <div className="flex items-center gap-2.5">
          <Link
            href={`/verify/${encodeURIComponent(reqData.certificateNumber)}`}
            target="_blank"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-emerald-300 bg-[#F0F7F4] text-[#146C43] text-xs font-bold"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            صفحة التحقق الفوري
          </Link>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#1B8354] hover:bg-[#146C43] text-white text-xs font-bold shadow-sm cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            طباعة / تحميل بصيغة PDF
          </button>
        </div>
      </div>

      {/* Official A4 Naama Certificate Sheet */}
      <div className="max-w-[820px] mx-auto bg-white border-2 border-[#182A36] rounded-xl overflow-hidden shadow-xl print:shadow-none print:rounded-none">
        {/* Top Naama Official Banner */}
        <div className="bg-[#182A36] text-white px-8 py-6 flex items-center justify-between gap-4 border-b-4 border-[#1B8354]">
          <div className="flex items-center gap-4">
            <svg width="42" height="42" viewBox="0 0 36 36" fill="none" aria-hidden="true">
              <path d="M18 4L25 11V31L18 24V4Z" fill="#FFFFFF" />
              <path d="M10 10L16 16V31L10 25V10Z" fill="#A7F3D0" />
              <path d="M26 12L31 17V29L26 24V12Z" fill="#6EE7B7" />
            </svg>
            <div>
              <div className="text-[11px] text-emerald-300 font-bold">
                المملكة العربية السعودية — وزارة البيئة والمياه والزراعة
              </div>
              <div className="text-xl font-extrabold mt-0.5">
                منصة نما الإلكترونية — وثيقة / تصريح رسمي معتمد
              </div>
              <div className="text-[10px] text-slate-300 tracking-wider mt-0.5">
                MINISTRY OF ENVIRONMENT, WATER &amp; AGRICULTURE — NAAMA PLATFORM
              </div>
            </div>
          </div>
          <div className="text-left shrink-0">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#1B8354] text-white text-xs font-bold">
              <ShieldCheck className="w-4 h-4" />
              وثيقة سارية ومعتمدة
            </span>
          </div>
        </div>

        {/* Certificate Body */}
        <div className="p-8 space-y-6 text-xs">
          {/* Certificate Header Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 rounded-xl bg-[#F0F7F4] border border-emerald-200">
            <div>
              <div className="text-slate-500">رقم الشهادة / التصريح</div>
              <div className="font-mono font-extrabold text-sm text-[#146C43] mt-0.5">
                {reqData.certificateNumber}
              </div>
            </div>
            <div>
              <div className="text-slate-500">رقم الطلب المرجعي</div>
              <div className="font-mono font-bold text-slate-900 mt-0.5">
                #{reqData.requestNumber}
              </div>
            </div>
            <div>
              <div className="text-slate-500">تاريخ الإصدار</div>
              <div className="font-mono font-bold text-slate-900 mt-0.5">
                {reqData.certificateIssuedAt
                  ? new Date(reqData.certificateIssuedAt).toLocaleDateString("ar-SA")
                  : new Date(reqData.updatedAt).toLocaleDateString("ar-SA")}
              </div>
            </div>
            <div>
              <div className="text-slate-500">تاريخ الانتهاء</div>
              <div className="font-mono font-bold text-[#146C43] mt-0.5">
                {reqData.certificateExpiresAt
                  ? new Date(reqData.certificateExpiresAt).toLocaleDateString("ar-SA")
                  : "ساري"}
              </div>
            </div>
          </div>

          {/* Service Title */}
          <div className="text-center py-2 border-b border-slate-200">
            <div className="text-[11px] text-slate-500 font-semibold">نوع الخدمة / التصريح</div>
            <h1 className="text-lg font-extrabold text-slate-900 mt-1">{reqData.serviceName}</h1>
          </div>

          {/* Beneficiary Info */}
          <div>
            <h2 className="font-extrabold text-[#1B8354] mb-2.5 text-sm">
              بيانات المستفيد / الجهة الصادر لها التصريح
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-4 rounded-xl border border-slate-200 bg-slate-50/60">
              <div>
                <div className="text-slate-500">الاسم الكامل / المفوض</div>
                <div className="font-bold text-slate-900 mt-0.5">{reqData.applicantName}</div>
              </div>
              <div>
                <div className="text-slate-500">رقم الهوية الوطنية</div>
                <div className="font-mono font-bold text-slate-900 mt-0.5">
                  {reqData.applicantNationalId}
                </div>
              </div>
              <div>
                <div className="text-slate-500">فئة المستفيد</div>
                <div className="font-bold text-slate-900 mt-0.5">
                  {BENEFICIARY_LABELS[reqData.applicantType]}
                </div>
              </div>
              {reqData.applicantOrgName && (
                <div>
                  <div className="text-slate-500">اسم المنشأة / الجهة</div>
                  <div className="font-bold text-slate-900 mt-0.5">{reqData.applicantOrgName}</div>
                </div>
              )}
              {reqData.applicantCrNumber && (
                <div>
                  <div className="text-slate-500">رقم السجل التجاري</div>
                  <div className="font-mono font-bold text-slate-900 mt-0.5">
                    {reqData.applicantCrNumber}
                  </div>
                </div>
              )}
              {reqData.applicantAddress && (
                <div>
                  <div className="text-slate-500">العنوان</div>
                  <div className="font-bold text-slate-900 mt-0.5">{reqData.applicantAddress}</div>
                </div>
              )}
            </div>
          </div>

          {/* Dynamic Form Fields Summary */}
          {certFields.length > 0 && (
            <div>
              <h2 className="font-extrabold text-[#1B8354] mb-2.5 text-sm">
                بيانات وتفاصيل التصريح المعتمدة
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {certFields.map((item, i) => (
                  <div
                    key={i}
                    className="p-3 rounded-lg border border-slate-200 bg-white flex flex-col gap-0.5"
                  >
                    <span className="text-[11px] text-slate-500">{item.label}</span>
                    <span className="font-bold text-slate-900">{item.value}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Approval Note */}
          {reqData.finalDecisionMessage && (
            <div className="p-3.5 rounded-xl bg-[#F0F7F4] border border-emerald-200">
              <div className="font-bold text-[#146C43] mb-0.5">ملاحظات الاعتماد الرسمي:</div>
              <p className="text-slate-800">{reqData.finalDecisionMessage}</p>
            </div>
          )}

          {/* Footer: Official Seal + Real QR Code */}
          <div className="pt-5 border-t-2 border-dashed border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-6">
            <div className="space-y-2 text-center sm:text-right">
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border-2 border-[#1B8354] text-[#146C43] font-extrabold">
                <ShieldCheck className="w-5 h-5" />
                <span>مصدّقة إلكترونياً من منصة نما — لا تحتاج توقيعاً أو ختماً يدوياً</span>
              </div>
              <p className="text-[11px] text-slate-500 max-w-md leading-relaxed">
                يمكن لأي جهة حكومية أو رقابية التحقق الفوري من صحة وسريان هذه الوثيقة عبر مسح رمز
                الاستجابة السريعة (QR Code) أو زيارة رابط التحقق الإلكتروني.
              </p>
              {verifyUrl && (
                <div className="text-[10px] font-mono text-slate-400 break-all" dir="ltr">
                  {verifyUrl}
                </div>
              )}
            </div>

            {qrDataUrl && (
              <div className="shrink-0 p-2.5 rounded-xl border-2 border-[#182A36] bg-white text-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={qrDataUrl}
                  alt={`QR Verification for ${reqData.certificateNumber}`}
                  className="w-32 h-32 mx-auto"
                />
                <div className="text-[10px] font-mono font-bold text-[#182A36] mt-1">
                  امسح للتحقق
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
