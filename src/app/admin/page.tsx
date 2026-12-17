"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Search, RotateCcw, FileText, ArrowLeft } from "lucide-react";
import type { ParsedRequest, ParsedService } from "@/lib/types";
import { BENEFICIARY_LABELS, REQUEST_STATUS_META } from "@/lib/types";

interface SystemOption {
  id: string;
  code: string;
  nameAr: string;
}

export default function AdminInboxPage() {
  const [systems, setSystems] = useState<SystemOption[]>([]);
  const [services, setServices] = useState<ParsedService[]>([]);
  const [requests, setRequests] = useState<ParsedRequest[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters matching user's exact screenshot
  const [selectedSystemId, setSelectedSystemId] = useState("");
  const [selectedServiceId, setSelectedServiceId] = useState("");
  const [requestNumber, setRequestNumber] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [stageFilter, setStageFilter] = useState("");
  const [accountTypeFilter, setAccountTypeFilter] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  useEffect(() => {
    Promise.all([
      fetch("/api/systems").then((r) => r.json()),
      fetch("/api/services").then((r) => r.json()),
      fetch("/api/requests").then((r) => r.json()),
    ])
      .then(([sysData, srvData, reqData]) => {
        if (Array.isArray(sysData)) setSystems(sysData);
        if (Array.isArray(srvData)) setServices(srvData);
        if (Array.isArray(reqData)) setRequests(reqData);
      })
      .finally(() => setLoading(false));
  }, []);

  // Cascading Services filtered by selected System
  const filteredServices = useMemo(() => {
    if (!selectedSystemId) return services;
    return services.filter((s) => s.systemId === selectedSystemId);
  }, [services, selectedSystemId]);

  // Distinct stages present in requests
  const stageOptions = useMemo(() => {
    const set = new Set<string>();
    requests.forEach((r) => {
      if (r.currentStageName) set.add(r.currentStageName);
      else if (r.workflowSnapshot[r.currentStepIndex]?.name) {
        set.add(r.workflowSnapshot[r.currentStepIndex].name);
      }
    });
    return Array.from(set);
  }, [requests]);

  const filteredRequests = useMemo(() => {
    return requests.filter((r) => {
      if (selectedSystemId) {
        const srv = services.find((s) => s.id === r.serviceId);
        if (r.systemId !== selectedSystemId && srv?.systemId !== selectedSystemId) return false;
      }
      if (selectedServiceId && r.serviceId !== selectedServiceId) return false;
      if (requestNumber.trim() && !r.requestNumber.includes(requestNumber.trim())) return false;
      if (statusFilter && r.status !== statusFilter) return false;
      if (accountTypeFilter && r.applicantType !== accountTypeFilter) return false;
      if (accountNumber.trim() && !r.applicantNationalId.includes(accountNumber.trim())) {
        return false;
      }
      const currentStage =
        r.currentStageName || r.workflowSnapshot[r.currentStepIndex]?.name || "";
      if (stageFilter && currentStage !== stageFilter) return false;
      if (dateFrom && new Date(r.createdAt) < new Date(dateFrom)) return false;
      if (dateTo && new Date(r.createdAt) > new Date(`${dateTo}T23:59:59`)) return false;
      return true;
    });
  }, [
    requests,
    services,
    selectedSystemId,
    selectedServiceId,
    requestNumber,
    statusFilter,
    stageFilter,
    accountTypeFilter,
    accountNumber,
    dateFrom,
    dateTo,
  ]);

  const handleReset = () => {
    setSelectedSystemId("");
    setSelectedServiceId("");
    setRequestNumber("");
    setStatusFilter("");
    setStageFilter("");
    setAccountTypeFilter("");
    setAccountNumber("");
    setDateFrom("");
    setDateTo("");
  };

  return (
    <div className="space-y-5 text-xs">
      {/* Page Title */}
      <div className="flex items-center gap-2 text-base font-extrabold text-slate-800">
        <Search className="w-5 h-5 text-[#1B8354]" />
        <h1>بحث في الوارد</h1>
      </div>

      {/* Search Filters Card (Exact 4-column grid matching screenshot) */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block font-bold text-slate-700 mb-1.5">النظام</label>
            <select
              value={selectedSystemId}
              onChange={(e) => {
                setSelectedSystemId(e.target.value);
                setSelectedServiceId("");
              }}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#1B8354]"
            >
              <option value="">كل الأنظمة</option>
              {systems.map((sys) => (
                <option key={sys.id} value={sys.id}>
                  {sys.nameAr}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1.5">الخدمة</label>
            <select
              value={selectedServiceId}
              onChange={(e) => setSelectedServiceId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#1B8354]"
            >
              <option value="">كل الخدمات</option>
              {filteredServices.map((srv) => (
                <option key={srv.id} value={srv.id}>
                  {srv.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1.5">رقم الطلب</label>
            <input
              value={requestNumber}
              onChange={(e) => setRequestNumber(e.target.value)}
              placeholder="ادخل رقم الطلب"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-[#1B8354]"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1.5">حالة الطلب</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#1B8354]"
            >
              <option value="">اختر الحالة</option>
              <option value="IN_PROGRESS">قيد المعالجة</option>
              <option value="RETURNED_FOR_EDIT">مُرجع للتعديل</option>
              <option value="ON_HOLD">معلق مؤقتاً</option>
              <option value="INTEGRATION_FAILED">فشل تكامل WSO2</option>
              <option value="COMPLETED">الطلب مكتمل</option>
              <option value="REJECTED">الطلب مرفوض</option>
            </select>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1.5">المرحلة</label>
            <select
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#1B8354]"
            >
              <option value="">اختر المرحلة</option>
              {stageOptions.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1.5">نوع الحساب</label>
            <select
              value={accountTypeFilter}
              onChange={(e) => setAccountTypeFilter(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#1B8354]"
            >
              <option value="">نوع الحساب</option>
              <option value="INDIVIDUAL">أفراد</option>
              <option value="BUSINESS">قطاع أعمال</option>
              <option value="GOVERNMENT">جهات حكومية</option>
              <option value="VISITOR">زوار المملكة</option>
              <option value="VOLUNTARY">الجمعيات التطوعية</option>
            </select>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1.5">رقم الحساب / الهوية</label>
            <input
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
              placeholder="ادخل رقم الحساب"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-[#1B8354]"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1.5">تاريخ الطلب من</label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-[#1B8354]"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1.5">تاريخ الطلب إلى</label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-[#1B8354]"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-bold cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            إعادة تعيين
          </button>
          <button
            type="button"
            className="inline-flex items-center gap-1.5 px-6 py-2 rounded-lg bg-[#1B8354] hover:bg-[#146C43] text-white font-bold cursor-pointer"
          >
            <Search className="w-3.5 h-3.5" />
            بحث
          </button>
        </div>
      </div>

      {/* Requests Table Card (Exact columns matching screenshot) */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-slate-800 flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#1B8354]" />
            قائمة الطلبات ({filteredRequests.length})
          </h2>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-right">
            <thead className="bg-[#F4F6F5] border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-3 px-3 font-bold">إسم الخدمة</th>
                <th className="py-3 px-3 font-bold">رقم الطلب</th>
                <th className="py-3 px-3 font-bold">حالة الطلب</th>
                <th className="py-3 px-3 font-bold">المرحلة</th>
                <th className="py-3 px-3 font-bold">اسم المستفيد</th>
                <th className="py-3 px-3 font-bold">رقم الحساب</th>
                <th className="py-3 px-3 font-bold">نوع الحساب</th>
                <th className="py-3 px-3 font-bold">تاريخ الطلب</th>
                <th className="py-3 px-3 font-bold text-left">التفاصيل</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-400">
                    جاري تحميل الطلبات الواردة...
                  </td>
                </tr>
              ) : filteredRequests.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-500">
                    لا توجد طلبات مطابقة
                  </td>
                </tr>
              ) : (
                filteredRequests.map((r) => {
                  const meta = REQUEST_STATUS_META[r.status] || REQUEST_STATUS_META.IN_PROGRESS;
                  const stageLabel =
                    r.currentStageName ||
                    r.workflowSnapshot[r.currentStepIndex]?.name ||
                    (r.status === "COMPLETED" ? "مقبول ومكتمل" : "—");
                  return (
                    <tr key={r.id} className="hover:bg-slate-50/80 transition">
                      <td className="py-3.5 px-3 font-bold text-slate-900 max-w-[220px] truncate">
                        {r.serviceName}
                      </td>
                      <td className="py-3.5 px-3 font-mono font-bold text-[#1B8354]">
                        {r.requestNumber}
                      </td>
                      <td className="py-3.5 px-3">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${meta.bg} ${meta.text}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                          {meta.label}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-slate-700 font-medium">{stageLabel}</td>
                      <td className="py-3.5 px-3 text-slate-800 font-semibold">{r.applicantName}</td>
                      <td className="py-3.5 px-3 font-mono text-slate-600">
                        {r.applicantNationalId}
                      </td>
                      <td className="py-3.5 px-3 text-slate-600">
                        {BENEFICIARY_LABELS[r.applicantType]}
                      </td>
                      <td className="py-3.5 px-3 font-mono text-slate-500">
                        {new Date(r.createdAt).toISOString().split("T")[0]}
                      </td>
                      <td className="py-3.5 px-3 text-left">
                        <Link
                          href={`/admin/requests/${r.id}`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-[#182A36] hover:bg-slate-800 text-white font-bold transition"
                        >
                          <span>معالجة</span>
                          <ArrowLeft className="w-3 h-3" />
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
