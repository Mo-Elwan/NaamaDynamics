"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  PlusCircle,
  Edit3,
  Trash2,
  ExternalLink,
  GitBranch,
  Layers,
  Plug,
  Play,
  CheckCircle2,
  XCircle,
  Sliders,
  Database,
} from "lucide-react";
import type { ParsedService } from "@/lib/types";
import { BENEFICIARY_LABELS } from "@/lib/types";
import { AdminLookupsManager } from "@/components/AdminLookupsManager";

interface ConnectorItem {
  id: string;
  name: string;
  description: string;
  baseUrl: string;
  endpointPath: string;
  httpMethod: string;
  authType: string;
  requestTemplate: string;
  responseMapping: Array<{ sourcePath: string; targetKey: string; label: string }>;
}

export default function AdminDashboardPage() {
  const [tab, setTab] = useState<"services" | "lookups" | "wso2">("services");
  const [services, setServices] = useState<ParsedService[]>([]);
  const [connectors, setConnectors] = useState<ConnectorItem[]>([]);
  const [loading, setLoading] = useState(true);

  // New connector form state
  const [showNewConn, setShowNewConn] = useState(false);
  const [newConn, setNewConn] = useState({
    name: "",
    description: "",
    baseUrl: "INTERNAL_MOCK",
    endpointPath: "/api/mock-wso2/custom-check",
    httpMethod: "POST",
    authType: "OAUTH2",
    requestTemplate: '{\n  "nationalId": "{{applicant.nationalId}}",\n  "requestNumber": "{{request.requestNumber}}"\n}',
  });
  const [testResult, setTestResult] = useState<Record<string, unknown> | null>(null);
  const [testingId, setTestingId] = useState<string | null>(null);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [sRes, cRes] = await Promise.all([
        fetch("/api/services"),
        fetch("/api/connectors"),
      ]);
      setServices((await sRes.json()) as ParsedService[]);
      setConnectors((await cRes.json()) as ConnectorItem[]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleDeleteService = async (id: string, name: string) => {
    if (!confirm(`هل أنت متأكد من حذف الخدمة "${name}"؟`)) return;
    await fetch(`/api/services/${id}`, { method: "DELETE" });
    loadAll();
  };

  const handleCreateConnector = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newConn.name.trim()) return;
    await fetch("/api/connectors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...newConn,
        responseMapping: [
          { sourcePath: "data.status", targetKey: "wso2_status", label: "حالة التكامل" },
          { sourcePath: "data.referenceCode", targetKey: "wso2_ref", label: "الرقم المرجعي" },
        ],
      }),
    });
    setShowNewConn(false);
    setNewConn({
      name: "",
      description: "",
      baseUrl: "INTERNAL_MOCK",
      endpointPath: "/api/mock-wso2/custom-check",
      httpMethod: "POST",
      authType: "OAUTH2",
      requestTemplate: '{\n  "nationalId": "{{applicant.nationalId}}",\n  "requestNumber": "{{request.requestNumber}}"\n}',
    });
    loadAll();
  };

  const handleDeleteConnector = async (id: string) => {
    if (!confirm("حذف موصل WSO2 هذا؟")) return;
    await fetch(`/api/connectors/${id}`, { method: "DELETE" });
    loadAll();
  };

  const handleTestConnector = async (c: ConnectorItem) => {
    setTestingId(c.id);
    setTestResult(null);
    try {
      const res = await fetch("/api/connectors/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          baseUrl: c.baseUrl,
          endpointPath: c.endpointPath,
          httpMethod: c.httpMethod,
          requestTemplate: c.requestTemplate,
        }),
      });
      setTestResult({ connectorName: c.name, ...(await res.json()) });
    } finally {
      setTestingId(null);
    }
  };

  return (
    <div>
      {/* Admin Mint Header */}
      <section className="bg-[#F0F7F4] border-b border-emerald-100">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-xs text-slate-500 flex items-center gap-1.5 mb-2">
                <Link href="/" className="hover:text-[#1B8354]">
                  الرئيسية
                </Link>
                <span>›</span>
                <span className="text-[#1B8354] font-semibold">استوديو الأدمن الديناميكي</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 flex items-center gap-2.5">
                <Sliders className="w-7 h-7 text-[#1B8354]" />
                استوديو تصميم الخدمات ومسارات العمل
              </h1>
              <p className="text-xs text-slate-600 mt-1.5">
                أنشئ خدمات جديدة بالكامل (الكرت، الشروط، حقول الـ Wizard، خطوات الـ Workflow،
                وتكاملات WSO2) بدون كتابة أي كود برمجي.
              </p>
            </div>

            <Link
              href="/admin/services/new"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#1B8354] hover:bg-[#146C43] text-white text-sm font-bold shadow-xs transition shrink-0"
            >
              <PlusCircle className="w-4 h-4" />
              إنشاء خدمة ديناميكية جديدة
            </Link>
          </div>

          {/* Tabs */}
          <div className="flex items-center gap-6 mt-6 border-b border-emerald-200/70">
            <button
              onClick={() => setTab("services")}
              className={`pb-3 text-sm font-bold border-b-2 flex items-center gap-2 transition cursor-pointer ${
                tab === "services"
                  ? "border-[#1B8354] text-[#1B8354]"
                  : "border-transparent text-slate-600 hover:text-slate-900"
              }`}
            >
              <Layers className="w-4 h-4" />
              الخدمات الديناميكية ({services.length})
            </button>
            <button
              onClick={() => setTab("lookups")}
              className={`pb-3 text-sm font-bold border-b-2 flex items-center gap-2 transition cursor-pointer ${
                tab === "lookups"
                  ? "border-[#1B8354] text-[#1B8354]"
                  : "border-transparent text-slate-600 hover:text-slate-900"
              }`}
            >
              <Database className="w-4 h-4" />
              إدارة جداول الـ Lookups
            </button>
            <button
              onClick={() => setTab("wso2")}
              className={`pb-3 text-sm font-bold border-b-2 flex items-center gap-2 transition cursor-pointer ${
                tab === "wso2"
                  ? "border-[#1B8354] text-[#1B8354]"
                  : "border-transparent text-slate-600 hover:text-slate-900"
              }`}
            >
              <Plug className="w-4 h-4" />
              بوابة تكاملات WSO2 ({connectors.length})
            </button>
          </div>
        </div>
      </section>

      <section className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8">
        {tab === "lookups" ? (
          <AdminLookupsManager />
        ) : loading ? (
          <div className="h-48 bg-slate-100 rounded-xl animate-pulse" />
        ) : tab === "services" ? (
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-[#F4F6F5] border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-3.5 px-4 font-bold">اسم الخدمة والرمز</th>
                    <th className="py-3.5 px-4 font-bold">المستفيدون</th>
                    <th className="py-3.5 px-4 font-bold">خطوات النموذج</th>
                    <th className="py-3.5 px-4 font-bold">خطوات الـ Workflow</th>
                    <th className="py-3.5 px-4 font-bold">الحالة</th>
                    <th className="py-3.5 px-4 font-bold">الإجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {services.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50/70 transition">
                      <td className="py-4 px-4">
                        <div className="font-bold text-slate-900 text-sm">{s.name}</div>
                        <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                          {s.code} • الإصدار v{s.version}
                        </div>
                      </td>
                      <td className="py-4 px-4">
                        <div className="flex flex-wrap gap-1">
                          {s.beneficiaryTypes.map((b) => (
                            <span
                              key={b}
                              className="px-2 py-0.5 rounded bg-[#E6F4EC] text-[#1B8354] text-[11px] font-semibold"
                            >
                              {BENEFICIARY_LABELS[b]}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="py-4 px-4 font-semibold text-slate-700">
                        {s.formSchema.length} خطوات
                      </td>
                      <td className="py-4 px-4">
                        <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                          <GitBranch className="w-3.5 h-3.5 text-[#1B8354]" />
                          {s.workflowSteps.length} مراحل
                        </span>
                      </td>
                      <td className="py-4 px-4">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                            s.status === "PUBLISHED"
                              ? "bg-[#1B8354] text-white"
                              : "bg-slate-200 text-slate-700"
                          }`}
                        >
                          {s.status === "PUBLISHED" ? "منشورة" : "مسودة"}
                        </span>
                      </td>
                      <td className="py-4 px-4">
                        <div className="flex items-center gap-2">
                          <Link
                            href={`/admin/services/${s.id}`}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-[#182A36] hover:bg-slate-800 text-white font-semibold transition"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            تصميم وتعديل
                          </Link>
                          <Link
                            href={`/services/${s.id}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-300 text-slate-700 hover:border-[#1B8354] transition"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            معاينة
                          </Link>
                          <button
                            onClick={() => handleDeleteService(s.id, s.name)}
                            className="p-1.5 rounded-md text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                            title="حذف"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <p className="text-xs text-slate-600">
                عرّف نقاط التكامل مع <strong>WSO2 API Manager</strong> مرة واحدة واستخدمها في أي
                خطوة Workflow لأي خدمة ديناميكية.
              </p>
              <button
                onClick={() => setShowNewConn((v) => !v)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1B8354] hover:bg-[#146C43] text-white text-xs font-bold cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" />
                إضافة موصل WSO2 جديد
              </button>
            </div>

            {showNewConn && (
              <form
                onSubmit={handleCreateConnector}
                className="bg-slate-50 border border-slate-200 rounded-xl p-6 space-y-4 text-xs"
              >
                <h3 className="font-bold text-slate-900 text-sm">تعريف موصل تكامل WSO2 جديد</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">اسم التكامل *</label>
                    <input
                      required
                      value={newConn.name}
                      onChange={(e) => setNewConn({ ...newConn, name: e.target.value })}
                      placeholder="مثال: إصدار فاتورة سداد عبر WSO2"
                      className="w-full px-3 py-2 rounded-md border border-slate-300 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Base URL (أو INTERNAL_MOCK)
                    </label>
                    <input
                      value={newConn.baseUrl}
                      onChange={(e) => setNewConn({ ...newConn, baseUrl: e.target.value })}
                      className="w-full px-3 py-2 rounded-md border border-slate-300 bg-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Endpoint Path</label>
                    <input
                      value={newConn.endpointPath}
                      onChange={(e) => setNewConn({ ...newConn, endpointPath: e.target.value })}
                      className="w-full px-3 py-2 rounded-md border border-slate-300 bg-white font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">وصف التكامل</label>
                  <input
                    value={newConn.description}
                    onChange={(e) => setNewConn({ ...newConn, description: e.target.value })}
                    placeholder="شرح مختصر لآلية التكامل والجهة المستهدفة"
                    className="w-full px-3 py-2 rounded-md border border-slate-300 bg-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    قالب الطلب (JSON Request Template)
                  </label>
                  <textarea
                    rows={4}
                    dir="ltr"
                    value={newConn.requestTemplate}
                    onChange={(e) => setNewConn({ ...newConn, requestTemplate: e.target.value })}
                    className="w-full px-3 py-2 rounded-md border border-slate-300 bg-white font-mono text-left"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowNewConn(false)}
                    className="px-4 py-2 rounded-md border border-slate-300 bg-white text-slate-700 font-semibold"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-md bg-[#1B8354] text-white font-bold"
                  >
                    حفظ موصل WSO2
                  </button>
                </div>
              </form>
            )}

            {testResult && (
              <div className="bg-[#182A36] text-white rounded-xl p-5 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-bold">
                    {testResult.ok ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <XCircle className="w-4 h-4 text-rose-400" />
                    )}
                    <span>نتيجة اختبار WSO2: {String(testResult.connectorName)}</span>
                  </div>
                  <button
                    onClick={() => setTestResult(null)}
                    className="text-slate-300 hover:text-white"
                  >
                    إغلاق
                  </button>
                </div>
                <pre dir="ltr" className="bg-slate-900/80 p-3 rounded-lg overflow-x-auto text-[11px] text-emerald-200">
                  {JSON.stringify(testResult, null, 2)}
                </pre>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {connectors.map((c) => (
                <div
                  key={c.id}
                  className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-mono text-[11px] font-bold">
                        {c.httpMethod} • {c.authType}
                      </span>
                      <span className="text-[11px] text-slate-400 font-mono">
                        {c.baseUrl === "INTERNAL_MOCK" ? "Mock WSO2" : "Live WSO2"}
                      </span>
                    </div>
                    <h3 className="font-bold text-slate-900 text-sm">{c.name}</h3>
                    <p className="text-xs text-slate-500 leading-relaxed">{c.description}</p>
                    <div
                      dir="ltr"
                      className="text-[11px] font-mono bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5 text-slate-700 truncate"
                    >
                      {c.endpointPath}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                    <button
                      onClick={() => handleTestConnector(c)}
                      disabled={testingId === c.id}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#F0F7F4] text-[#1B8354] hover:bg-emerald-100 text-xs font-bold transition cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" />
                      {testingId === c.id ? "جاري الاختبار..." : "اختبار الاتصال"}
                    </button>
                    <button
                      onClick={() => handleDeleteConnector(c.id)}
                      className="p-1.5 text-rose-500 hover:bg-rose-50 rounded cursor-pointer"
                      title="حذف"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
