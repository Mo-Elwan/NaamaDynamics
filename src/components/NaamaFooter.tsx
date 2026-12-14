import React from "react";
import Link from "next/link";

export function NaamaFooter() {
  return (
    <footer className="bg-[#F3F5F4] border-t border-slate-200 mt-16 text-slate-600 text-xs">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
        <div>
          <h4 className="font-bold text-slate-800 text-sm mb-3">روابط تهمك</h4>
          <ul className="space-y-2">
            <li>
              <Link href="/" className="hover:text-[#1B8354] transition">
                دليل الخدمات الإلكترونية
              </Link>
            </li>
            <li>
              <Link href="/my-requests" className="hover:text-[#1B8354] transition">
                متابعة طلباتي
              </Link>
            </li>
            <li>
              <Link href="/employee" className="hover:text-[#1B8354] transition">
                بوابة موظفي المعالجة
              </Link>
            </li>
            <li>
              <Link href="/admin" className="hover:text-[#1B8354] transition">
                استوديو تصميم الخدمات الديناميكية
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h4 className="font-bold text-slate-800 text-sm mb-3">محرك نما الديناميكي</h4>
          <ul className="space-y-2 text-slate-500">
            <li>تصميم كرت الخدمة والشروط والأحكام</li>
            <li>بناء نماذج التقديم متعددة الخطوات (Wizard)</li>
            <li>محرك سير عمل مرن بدون برمجة</li>
            <li>تكامل ديناميكي عبر بوابة WSO2</li>
          </ul>
        </div>

        <div>
          <h4 className="font-bold text-slate-800 text-sm mb-3">قنوات الدعم</h4>
          <ul className="space-y-2 text-slate-500">
            <li>الهاتف الموحد: 939</li>
            <li>البريد الإلكتروني: E-services@mewa.gov.sa</li>
            <li>منصة X: @MEWA_KSA</li>
          </ul>
        </div>

        <div className="flex flex-col justify-between">
          <div>
            <div className="text-xl font-extrabold text-[#1B8354]">نما NAAMA</div>
            <p className="text-slate-500 mt-2 leading-relaxed">
              نموذج أولي (POC) لمنصة بناء وإدارة الخدمات الإلكترونية الديناميكية وفق هوية منصة نما
              المعتمدة.
            </p>
          </div>
        </div>
      </div>

      <div className="border-t border-slate-200 bg-[#ECEFED]">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-500">
          <div>جميع الحقوق محفوظة — نموذج تجريبي لمنصة نما الديناميكية (NaamaDynamics POC)</div>
          <div className="flex items-center gap-4">
            <span>سياسة الخصوصية</span>
            <span>اتفاقية مستوى الخدمة</span>
            <span>سياسة الاستخدام</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
