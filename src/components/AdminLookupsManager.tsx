"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Database,
  PlusCircle,
  Trash2,
  Edit3,
  Check,
  X,
  Link2,
  Plus,
} from "lucide-react";

interface LookupTableItem {
  id: string;
  code: string;
  name: string;
  description: string;
  parentTableCode: string | null;
  itemCount: number;
}

interface LookupRow {
  id: string;
  category: string;
  code: string;
  label: string;
  parentCode: string | null;
  sortOrder: number;
}

export function AdminLookupsManager() {
  const [tables, setTables] = useState<LookupTableItem[]>([]);
  const [selectedCode, setSelectedCode] = useState<string>("");
  const [items, setItems] = useState<LookupRow[]>([]);
  const [parentItems, setParentItems] = useState<LookupRow[]>([]);
  const [loadingTables, setLoadingTables] = useState(true);
  const [loadingItems, setLoadingItems] = useState(false);

  // Create new table form
  const [showNewTable, setShowNewTable] = useState(false);
  const [systems, setSystems] = useState<Array<{ id: string; code: string; nameAr: string }>>([]);
  const [newTable, setNewTable] = useState({
    name: "",
    code: "",
    description: "",
    parentTableCode: "",
    systemId: "",
  });

  useEffect(() => {
    fetch("/api/systems")
      .then((r) => r.json())
      .then((list) => {
        if (Array.isArray(list)) setSystems(list);
      })
      .catch(() => {});
  }, []);

  // Add new item form
  const [newItem, setNewItem] = useState({
    label: "",
    code: "",
    parentCode: "",
    sortOrder: 0,
  });

  // Inline editing item
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState({
    label: "",
    code: "",
    parentCode: "",
    sortOrder: 0,
  });

  const loadTables = useCallback(async (keepSelected?: string) => {
    setLoadingTables(true);
    try {
      const res = await fetch("/api/lookups");
      const data = (await res.json()) as { tables?: LookupTableItem[] };
      const list = data.tables || [];
      setTables(list);
      if (keepSelected && list.some((t) => t.code === keepSelected)) {
        setSelectedCode(keepSelected);
      } else if (list.length > 0) {
        setSelectedCode((prev) =>
          prev && list.some((t) => t.code === prev) ? prev : list[0].code
        );
      }
    } finally {
      setLoadingTables(false);
    }
  }, []);

  useEffect(() => {
    loadTables();
  }, [loadTables]);

  const selectedTable = tables.find((t) => t.code === selectedCode);

  const loadItems = useCallback(async () => {
    if (!selectedCode) {
      setItems([]);
      return;
    }
    setLoadingItems(true);
    try {
      const res = await fetch(`/api/lookups?category=${encodeURIComponent(selectedCode)}`);
      setItems((await res.json()) as LookupRow[]);

      if (selectedTable?.parentTableCode) {
        const pRes = await fetch(
          `/api/lookups?category=${encodeURIComponent(selectedTable.parentTableCode)}`
        );
        setParentItems((await pRes.json()) as LookupRow[]);
      } else {
        setParentItems([]);
      }
    } finally {
      setLoadingItems(false);
    }
  }, [selectedCode, selectedTable?.parentTableCode]);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  const handleCreateTable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTable.name.trim()) return;
    const res = await fetch("/api/lookups", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newTable),
    });
    if (res.ok) {
      const created = (await res.json()) as LookupTableItem;
      setNewTable({ name: "", code: "", description: "", parentTableCode: "", systemId: "" });
      setShowNewTable(false);
      await loadTables(created.code);
    }
  };

  const handleDeleteTable = async (tbl: LookupTableItem) => {
    if (!confirm(`هل أنت متأكد من حذف جدول "${tbl.name}" وجميع عناصره؟`)) return;
    await fetch(`/api/lookups/tables/${tbl.id}`, { method: "DELETE" });
    await loadTables();
  };

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCode || !newItem.label.trim()) return;
    const res = await fetch("/api/lookups/items", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        category: selectedCode,
        label: newItem.label,
        code: newItem.code,
        parentCode: newItem.parentCode || null,
        sortOrder: items.length + 1,
      }),
    });
    if (res.ok) {
      setNewItem({ label: "", code: "", parentCode: "", sortOrder: 0 });
      await loadItems();
      await loadTables(selectedCode);
    }
  };

  const startEdit = (row: LookupRow) => {
    setEditingId(row.id);
    setEditDraft({
      label: row.label,
      code: row.code,
      parentCode: row.parentCode || "",
      sortOrder: row.sortOrder,
    });
  };

  const handleSaveEdit = async (id: string) => {
    await fetch(`/api/lookups/items/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        label: editDraft.label,
        code: editDraft.code,
        parentCode: editDraft.parentCode || null,
        sortOrder: editDraft.sortOrder,
      }),
    });
    setEditingId(null);
    await loadItems();
  };

  const handleDeleteItem = async (id: string) => {
    if (!confirm("حذف هذا العنصر؟")) return;
    await fetch(`/api/lookups/items/${id}`, { method: "DELETE" });
    await loadItems();
    await loadTables(selectedCode);
  };

  const getParentLabel = (pCode: string | null) => {
    if (!pCode) return "—";
    const found = parentItems.find((p) => p.code === pCode);
    return found ? `${found.label} (${pCode})` : pCode;
  };

  return (
    <div className="space-y-6 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-slate-600">
          أنشئ وعدّل <strong>جداول الـ Lookups</strong> (مثل المناطق، المحافظات، الفروع، أو أي قائمة
          مخصصة جديدة) وستظهر فوراً في مصمم النماذج للحقول المتغيرة والمترابطة.
        </p>
        <button
          type="button"
          onClick={() => setShowNewTable((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1B8354] hover:bg-[#146C43] text-white font-bold cursor-pointer"
        >
          <PlusCircle className="w-4 h-4" />
          إنشاء جدول Lookup جديد
        </button>
      </div>

      {/* Create New Table Form */}
      {showNewTable && (
        <form
          onSubmit={handleCreateTable}
          className="bg-[#F0F7F4] border border-emerald-200 rounded-xl p-5 space-y-4"
        >
          <h3 className="font-bold text-slate-900 text-sm">تعريف جدول Lookup جديد</h3>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">اسم الجدول *</label>
              <input
                required
                value={newTable.name}
                onChange={(e) => setNewTable({ ...newTable, name: e.target.value })}
                placeholder="مثال: أغراض الزيارة"
                className="w-full px-3 py-2 rounded-md border border-slate-300 bg-white"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                الرمز البرمجي (English)
              </label>
              <input
                dir="ltr"
                value={newTable.code}
                onChange={(e) => setNewTable({ ...newTable, code: e.target.value })}
                placeholder="visit_purposes"
                className="w-full px-3 py-2 rounded-md border border-slate-300 bg-white font-mono text-left"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                مرتبط بجدول أب (للتصفية المترابطة - اختياري)
              </label>
              <select
                value={newTable.parentTableCode}
                onChange={(e) => setNewTable({ ...newTable, parentTableCode: e.target.value })}
                className="w-full px-3 py-2 rounded-md border border-slate-300 bg-white"
              >
                <option value="">-- جدول مستقل --</option>
                {tables.map((t) => (
                  <option key={t.code} value={t.code}>
                    {t.name} ({t.code})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">النظام التابع</label>
              <select
                value={newTable.systemId}
                onChange={(e) => setNewTable({ ...newTable, systemId: e.target.value })}
                className="w-full px-3 py-2 rounded-md border border-slate-300 bg-white"
              >
                <option value="">عام (مشترك لكل الأنظمة)</option>
                {systems.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nameAr}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">وصف مختصر</label>
              <input
                value={newTable.description}
                onChange={(e) => setNewTable({ ...newTable, description: e.target.value })}
                placeholder="وصف استخدام الجدول"
                className="w-full px-3 py-2 rounded-md border border-slate-300 bg-white"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNewTable(false)}
              className="px-4 py-2 rounded-md border border-slate-300 bg-white text-slate-700 font-semibold cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-md bg-[#1B8354] text-white font-bold cursor-pointer"
            >
              حفظ الجدول
            </button>
          </div>
        </form>
      )}

      {/* Main Two-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Right: Lookup Tables Sidebar */}
        <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="bg-[#F4F6F5] px-4 py-3 border-b border-slate-200 font-bold text-slate-800 flex items-center gap-2">
            <Database className="w-4 h-4 text-[#1B8354]" />
            <span>جداول الـ Lookups ({tables.length})</span>
          </div>
          {loadingTables ? (
            <div className="p-6 text-center text-slate-400">جاري التحميل...</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {tables.map((tbl) => {
                const active = tbl.code === selectedCode;
                return (
                  <div
                    key={tbl.id}
                    onClick={() => setSelectedCode(tbl.code)}
                    className={`p-4 cursor-pointer transition flex items-start justify-between gap-2 ${
                      active
                        ? "bg-[#F0F7F4] border-r-4 border-r-[#1B8354]"
                        : "hover:bg-slate-50"
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="font-bold text-slate-900 text-sm">{tbl.name}</div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                        <span className="font-mono bg-slate-100 px-1.5 py-0.5 rounded">
                          {tbl.code}
                        </span>
                        <span>• {tbl.itemCount} عنصر</span>
                        {tbl.parentTableCode && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-100 text-[#146C43] font-semibold">
                            <Link2 className="w-3 h-3" />
                            مرتبط بـ {tbl.parentTableCode}
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteTable(tbl);
                      }}
                      className="p-1.5 text-rose-500 hover:bg-rose-50 rounded cursor-pointer"
                      title="حذف الجدول"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Left: Selected Table Items */}
        <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200 overflow-hidden">
          {selectedTable ? (
            <>
              <div className="bg-[#F8FAF9] px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-bold text-slate-900 text-base">{selectedTable.name}</h3>
                  <p className="text-slate-500 text-[11px] mt-0.5">
                    {selectedTable.description || `رمز الجدول: ${selectedTable.code}`}
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-[#E6F4EC] text-[#1B8354] font-bold">
                  {items.length} عناصر
                </span>
              </div>

              {/* Inline Add Item Bar */}
              <form
                onSubmit={handleAddItem}
                className="p-4 bg-slate-50 border-b border-slate-200 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
              >
                <div className={selectedTable.parentTableCode ? "sm:col-span-4" : "sm:col-span-6"}>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    اسم العنصر المعروض *
                  </label>
                  <input
                    required
                    value={newItem.label}
                    onChange={(e) => setNewItem({ ...newItem, label: e.target.value })}
                    placeholder="أدخل اسم الخيار الجديد..."
                    className="w-full px-3 py-2 rounded-md border border-slate-300 bg-white"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    الرمز (اختياري)
                  </label>
                  <input
                    dir="ltr"
                    value={newItem.code}
                    onChange={(e) => setNewItem({ ...newItem, code: e.target.value })}
                    placeholder="CODE-01"
                    className="w-full px-3 py-2 rounded-md border border-slate-300 bg-white font-mono text-left"
                  />
                </div>
                {selectedTable.parentTableCode && (
                  <div className="sm:col-span-3">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      تابع للعنصر ({selectedTable.parentTableCode})
                    </label>
                    <select
                      value={newItem.parentCode}
                      onChange={(e) => setNewItem({ ...newItem, parentCode: e.target.value })}
                      className="w-full px-3 py-2 rounded-md border border-slate-300 bg-white"
                    >
                      <option value="">-- اختر --</option>
                      {parentItems.map((p) => (
                        <option key={p.code} value={p.code}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div className={selectedTable.parentTableCode ? "sm:col-span-2" : "sm:col-span-3"}>
                  <button
                    type="submit"
                    className="w-full inline-flex items-center justify-center gap-1 px-3 py-2 rounded-md bg-[#1B8354] hover:bg-[#146C43] text-white font-bold cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    إضافة
                  </button>
                </div>
              </form>

              {/* Items Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-right">
                  <thead className="bg-[#F4F6F5] border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="py-3 px-4 font-bold">الاسم المعروض</th>
                      <th className="py-3 px-4 font-bold">الرمز (Code)</th>
                      {selectedTable.parentTableCode && (
                        <th className="py-3 px-4 font-bold">العنصر الأب</th>
                      )}
                      <th className="py-3 px-4 font-bold text-left">إجراءات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {loadingItems ? (
                      <tr>
                        <td colSpan={4} className="py-8 text-center text-slate-400">
                          جاري تحميل العناصر...
                        </td>
                      </tr>
                    ) : items.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-10 text-center text-slate-500">
                          لا توجد عناصر بعد في هذا الجدول. أضف أول عنصر من الأعلى.
                        </td>
                      </tr>
                    ) : (
                      items.map((row) => {
                        const isEditing = editingId === row.id;
                        return (
                          <tr key={row.id} className="hover:bg-slate-50/70">
                            <td className="py-3 px-4 font-semibold text-slate-900">
                              {isEditing ? (
                                <input
                                  value={editDraft.label}
                                  onChange={(e) =>
                                    setEditDraft({ ...editDraft, label: e.target.value })
                                  }
                                  className="w-full px-2.5 py-1 rounded border border-[#1B8354] bg-white"
                                />
                              ) : (
                                row.label
                              )}
                            </td>
                            <td className="py-3 px-4 font-mono text-slate-600">
                              {isEditing ? (
                                <input
                                  dir="ltr"
                                  value={editDraft.code}
                                  onChange={(e) =>
                                    setEditDraft({ ...editDraft, code: e.target.value })
                                  }
                                  className="w-full px-2.5 py-1 rounded border border-[#1B8354] bg-white text-left"
                                />
                              ) : (
                                row.code
                              )}
                            </td>
                            {selectedTable.parentTableCode && (
                              <td className="py-3 px-4 text-slate-600">
                                {isEditing ? (
                                  <select
                                    value={editDraft.parentCode}
                                    onChange={(e) =>
                                      setEditDraft({ ...editDraft, parentCode: e.target.value })
                                    }
                                    className="w-full px-2 py-1 rounded border border-[#1B8354] bg-white"
                                  >
                                    <option value="">-- بدون --</option>
                                    {parentItems.map((p) => (
                                      <option key={p.code} value={p.code}>
                                        {p.label}
                                      </option>
                                    ))}
                                  </select>
                                ) : (
                                  getParentLabel(row.parentCode)
                                )}
                              </td>
                            )}
                            <td className="py-3 px-4 text-left">
                              <div className="inline-flex items-center gap-1">
                                {isEditing ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => handleSaveEdit(row.id)}
                                      className="p-1.5 rounded bg-[#1B8354] text-white cursor-pointer"
                                      title="حفظ"
                                    >
                                      <Check className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setEditingId(null)}
                                      className="p-1.5 rounded bg-slate-200 text-slate-700 cursor-pointer"
                                      title="إلغاء"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  </>
                                ) : (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => startEdit(row)}
                                      className="p-1.5 rounded text-slate-600 hover:bg-slate-100 cursor-pointer"
                                      title="تعديل"
                                    >
                                      <Edit3 className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteItem(row.id)}
                                      className="p-1.5 rounded text-rose-500 hover:bg-rose-50 cursor-pointer"
                                      title="حذف"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <div className="p-10 text-center text-slate-500">
              اختر جدول Lookup من القائمة لإدارة عناصره.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
