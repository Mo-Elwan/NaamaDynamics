"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ShieldCheck,
  XCircle,
  FileText,
  Calendar,
  Building2,
  User,
  CheckCircle2,
  ArrowRight,
} from "lucide-react";
import { BENEFICIARY_LABELS } from "@/lib/types";
import type { BeneficiaryType } from "@/lib/types";

interface VerifyResponse {
  valid: boolean;
  expired?: boolean;
  error?: string;
  certificate?: {
    requestId: string;
    certificateNumber: string;
    requestNumber: string;
    serviceName: string;
    applicantName: string;
    applicantType: BeneficiaryType;
    applicantOrgName: string | null;
    applicantCrNumber: string | null;
    issuedAt: string;
    expiresAt: string | null;
  };
}

export default function VerifyCertificatePage() {
  const params = useParams<{ code: string }>();
  const [data, setData] = useState<VerifyResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch(`/api/verify/${encodeURIComponent(params.code)}`);
        const json = (await res.json()) as VerifyResponse;
        setData(json);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [params.code]);

  return (
    <div className="max-w-2xl mx-auto px-4 py-12">
      {loading ? (
        <div className="h-64 bg-slate-100 rounded-2xl animate-pulse" />
      ) : !data || !data.valid || !data.certificate ? (
        <div className="bg-white rounded-2xl border-2 border-rose-200 p-8 text-center space-y-4 shadow-sm">
          <div className="w-16 h-16 mx-auto rounded-full bg-rose-50 text-rose-600 flex items-center justify-center">
            <XCircle className="w-9 h-9" />
          </div>
          <h1 className="text-xl font-extrabold text-slate-900">
            تعذر التحقق من الوثيقة / الشهادة
          </h1>
          <p className="text-sm text-slate-600">
            {data?.expired
              ? "هذه الوثيقة منتهية الصلاحية."
              : data?.error || "رقم الشهادة غير مسجل أو غير ساري في منصة نما."}
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#182A36] text-white text-xs font-bold"
          >
            <ArrowRight className="w-4 h-4" />
            العودة للبوابة الرئيسية
          </Link>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border-2 border-[#1B8354]/40 overflow-hidden shadow-lg">
          <div className="bg-[#182A36] text-white p-6 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-[#1B8354] flex items-center justify-center">
                <ShieldCheck className="w-7 h-7 text-white" />
              </div>
              <div>
                <div className="text-xs text-emerald-300 font-bold">
                  بوابة التحقق الفوري من التراخيص والشهادات — نما
                </div>
                <h1 className="text-lg font-extrabold mt-0.5">
                  وثيقة إلكترونية موثقة وسارية
                </h1>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#1B8354] text-white text-xs font-bold">
              <CheckCircle2 className="w-4 h-4" />
              ساري المفعول
            </span>
          </div>

          <div className="p-6 space-y-5 text-xs">
            <div className="p-4 rounded-xl bg-[#F0F7F4] border border-emerald-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-slate-500 font-semibold">رقم الشهادة / التصريح</div>
                <div className="font-mono font-extrabold text-lg text-[#146C43] mt-0.5">
                  {data.certificate.certificateNumber}
                </div>
              </div>
              <div className="text-left">
                <div className="text-slate-500 font-semibold">رقم الطلب المرجعي</div>
                <div className="font-mono font-bold text-slate-900 mt-0.5">
                  #{data.certificate.requestNumber}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 sm:col-span-2">
                <div className="text-slate-500 flex items-center gap-1">
                  <FileText className="w-3.5 h-3.5 text-[#1B8354]" />
                  الخدمة / نوع التصريح
                </div>
                <div className="font-extrabold text-slate-900 text-sm mt-1">
                  {data.certificate.serviceName}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-slate-500 flex items-center gap-1">
                  <User className="w-3.5 h-3.5 text-[#1B8354]" />
                  المستفيد / المفوض
                </div>
                <div className="font-bold text-slate-900 mt-1">
                  {data.certificate.applicantName}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {BENEFICIARY_LABELS[data.certificate.applicantType]}
                </div>
              </div>

              {data.certificate.applicantOrgName && (
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-slate-500 flex items-center gap-1">
                    <Building2 className="w-3.5 h-3.5 text-[#1B8354]" />
                    المنشأة / السجل التجاري
                  </div>
                  <div className="font-bold text-slate-900 mt-1">
                    {data.certificate.applicantOrgName}
                  </div>
                  {data.certificate.applicantCrNumber && (
                    <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                      سجل: {data.certificate.applicantCrNumber}
                    </div>
                  )}
                </div>
              )}

              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-slate-500 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-[#1B8354]" />
                  تاريخ الإصدار
                </div>
                <div className="font-mono font-bold text-slate-900 mt-1">
                  {new Date(data.certificate.issuedAt).toLocaleDateString("ar-SA")}
                </div>
              </div>

              {data.certificate.expiresAt && (
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-slate-500 flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-[#1B8354]" />
                    تاريخ الانتهاء
                  </div>
                  <div className="font-mono font-bold text-[#146C43] mt-1">
                    {new Date(data.certificate.expiresAt).toLocaleDateString("ar-SA")}
                  </div>
                </div>
              )}
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
              <Link
                href={`/requests/${data.certificate.requestId}/certificate`}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#1B8354] hover:bg-[#146C43] text-white font-bold"
              >
                <FileText className="w-4 h-4" />
                عرض وطباعة الوثيقة الرسمية (PDF)
              </Link>
              <Link href="/" className="text-slate-500 hover:text-slate-800 font-semibold">
                العودة لبوابة نما
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
