"use client";

import React, { useEffect, useState } from "react";
import { Plug, PlusCircle, Play, Trash2, CheckCircle2, XCircle } from "lucide-react";

interface ConnectorItem {
  id: string;
  name: string;
  description: string;
  baseUrl: string;
  endpointPath: string;
  httpMethod: string;
  authType: string;
  requestTemplate: string;
}

export default function AdminIntegrationsPage() {
  const [connectors, setConnectors] = useState<ConnectorItem[]>([]);
  const [showNew, setShowNew] = useState(false);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<Record<string, unknown> | null>(null);
  const [newConn, setNewConn] = useState({
    name: "",
    description: "",
    baseUrl: "INTERNAL_MOCK",
    endpointPath: "/api/mock-wso2/custom-check",
    httpMethod: "POST",
    authType: "OAUTH2",
    requestTemplate:
      '{\n  "nationalId": "{{applicant.nationalId}}",\n  "requestNumber": "{{request.requestNumber}}"\n}',
  });

  const load = () => {
    fetch("/api/connectors")
      .then((r) => r.json())
      .then((list: ConnectorItem[]) => setConnectors(list));
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newConn.name.trim()) return;
    await fetch("/api/connectors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newConn),
    });
    setShowNew(false);
    setNewConn({ ...newConn, name: "", description: "" });
    load();
  };

  const handleTest = async (c: ConnectorItem) => {
    setTestingId(c.id);
    setTestResult(null);
    try {
      const res = await fetch("/api/connectors/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(c),
      });
      setTestResult({ connectorName: c.name, ...(await res.json()) });
    } finally {
      setTestingId(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("حذف موصل WSO2؟")) return;
    await fetch(`/api/connectors/${id}`, { method: "DELETE" });
    load();
  };

  return (
    <div className="space-y-5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-lg font-extrabold text-slate-800 flex items-center gap-2">
          <Plug className="w-5 h-5 text-[#1B8354]" />
          بوابة تكاملات WSO2 ({connectors.length})
        </h1>
        <button
          onClick={() => setShowNew((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1B8354] text-white font-bold cursor-pointer"
        >
          <PlusCircle className="w-4 h-4" />
          إضافة موصل WSO2 جديد
        </button>
      </div>

      {showNew && (
        <form
          onSubmit={handleCreate}
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block font-bold text-slate-700 mb-1">اسم التكامل *</label>
              <input
                required
                value={newConn.name}
                onChange={(e) => setNewConn({ ...newConn, name: e.target.value })}
                className="w-full px-3 py-2 rounded-md border border-slate-300"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Base URL</label>
              <input
                dir="ltr"
                value={newConn.baseUrl}
                onChange={(e) => setNewConn({ ...newConn, baseUrl: e.target.value })}
                className="w-full px-3 py-2 rounded-md border border-slate-300 font-mono text-left"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Endpoint Path</label>
              <input
                dir="ltr"
                value={newConn.endpointPath}
                onChange={(e) => setNewConn({ ...newConn, endpointPath: e.target.value })}
                className="w-full px-3 py-2 rounded-md border border-slate-300 font-mono text-left"
              />
            </div>
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">JSON Request Template</label>
            <textarea
              rows={3}
              dir="ltr"
              value={newConn.requestTemplate}
              onChange={(e) => setNewConn({ ...newConn, requestTemplate: e.target.value })}
              className="w-full px-3 py-2 rounded-md border border-slate-300 font-mono text-left"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNew(false)}
              className="px-4 py-2 rounded border border-slate-300"
            >
              إلغاء
            </button>
            <button type="submit" className="px-5 py-2 rounded bg-[#1B8354] text-white font-bold">
              حفظ الموصل
            </button>
          </div>
        </form>
      )}

      {testResult && (
        <div className="bg-[#182A36] text-white rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between font-bold">
            <span className="flex items-center gap-2">
              {testResult.ok ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              ) : (
                <XCircle className="w-4 h-4 text-rose-400" />
              )}
              نتيجة اختبار WSO2: {String(testResult.connectorName)}
            </span>
            <button onClick={() => setTestResult(null)} className="text-slate-300">
              إغلاق
            </button>
          </div>
          <pre dir="ltr" className="bg-slate-900 p-3 rounded text-[11px] text-emerald-200 overflow-x-auto">
            {JSON.stringify(testResult, null, 2)}
          </pre>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {connectors.map((c) => (
          <div
            key={c.id}
            className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between gap-4"
          >
            <div className="space-y-2">
              <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-mono text-[11px] font-bold">
                {c.httpMethod} • {c.authType}
              </span>
              <h3 className="font-bold text-slate-900 text-sm">{c.name}</h3>
              <p className="text-slate-500">{c.description}</p>
              <div dir="ltr" className="text-[11px] font-mono bg-slate-50 border rounded px-2 py-1 truncate">
                {c.endpointPath}
              </div>
            </div>
            <div className="flex items-center justify-between pt-3 border-t border-slate-100">
              <button
                onClick={() => handleTest(c)}
                disabled={testingId === c.id}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-[#F0F7F4] text-[#1B8354] font-bold cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                {testingId === c.id ? "جاري الاختبار..." : "اختبار الاتصال"}
              </button>
              <button
                onClick={() => handleDelete(c.id)}
                className="p-1.5 text-rose-500 hover:bg-rose-50 rounded cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
