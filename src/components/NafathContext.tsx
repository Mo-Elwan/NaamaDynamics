"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import {
  ShieldCheck,
  Building2,
  User,
  Landmark,
  Plane,
  HeartHandshake,
  X,
  CheckCircle2,
  Smartphone,
} from "lucide-react";
import type { BeneficiaryType, NafathSession } from "@/lib/types";
import { ALL_BENEFICIARY_TYPES, BENEFICIARY_LABELS } from "@/lib/types";

interface NafathContextValue {
  session: NafathSession | null;
  loginAs: (session: NafathSession) => void;
  logout: () => void;
  openNafathModal: (options?: {
    allowedTypes?: BeneficiaryType[];
    onAuthenticated?: (session: NafathSession) => void;
  }) => void;
}

const NafathContext = createContext<NafathContextValue | null>(null);

const PRESET_PROFILES: Record<BeneficiaryType, Omit<NafathSession, "authenticatedAt">> = {
  INDIVIDUAL: {
    nationalId: "1016391953",
    fullName: "عبدالله عبدالرحمن عبدالله الدخيل",
    accountType: "INDIVIDUAL",
    email: "a.aldakhil@example.sa",
    phone: "0591933447",
    address: "الرياض، حي النرجس، طريق أنس بن مالك",
  },
  BUSINESS: {
    nationalId: "1006884108",
    fullName: "وداد سليم مرزوق الجهني",
    accountType: "BUSINESS",
    email: "w.aljuhani@tuhami-agri.sa",
    phone: "0591933447",
    orgName: "شركة تحاي للزراعة والمياه",
    crNumber: "7001477913",
    address: "2395، محمد بن أشكاب، 7134، حي الجامعة، 42351، المدينة المنورة",
  },
  GOVERNMENT: {
    nationalId: "1044558899",
    fullName: "م. سلطان ناصر الشهري",
    accountType: "GOVERNMENT",
    email: "s.alshahri@gov.sa",
    phone: "0554411223",
    orgName: "أمانة منطقة الرياض - إدارة المشاريع",
    crNumber: "GOV-01-4402",
    address: "الرياض، طريق الملك فهد، المبنى الرئيسي",
  },
  VISITOR: {
    nationalId: "2455889901",
    fullName: "أحمد محمد سالم",
    accountType: "VISITOR",
    email: "a.salem@visitor.sa",
    phone: "0508877665",
    address: "جدة، حي الحمراء",
  },
  VOLUNTARY: {
    nationalId: "1088776655",
    fullName: "خالد فهد العتيبي",
    accountType: "VOLUNTARY",
    email: "info@green-naama.org.sa",
    phone: "0551122334",
    orgName: "جمعية الغطاء النباتي التطوعية",
    crNumber: "VOL-5042",
    address: "الرياض، حي العليا",
  },
};

export function NafathProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<NafathSession | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [allowedTypes, setAllowedTypes] = useState<BeneficiaryType[]>(ALL_BENEFICIARY_TYPES);
  const [selectedType, setSelectedType] = useState<BeneficiaryType>("BUSINESS");
  const [nationalIdInput, setNationalIdInput] = useState("1006884108");
  const [step, setStep] = useState<"INPUT" | "VERIFY">("INPUT");
  const [verifyCode, setVerifyCode] = useState(47);
  const [onAuthCallback, setOnAuthCallback] = useState<((s: NafathSession) => void) | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("naama_nafath_session");
      if (saved) {
        setSession(JSON.parse(saved) as NafathSession);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const loginAs = (newSession: NafathSession) => {
    setSession(newSession);
    try {
      localStorage.setItem("naama_nafath_session", JSON.stringify(newSession));
    } catch {
      // ignore
    }
  };

  const logout = () => {
    setSession(null);
    try {
      localStorage.removeItem("naama_nafath_session");
    } catch {
      // ignore
    }
  };

  const openNafathModal: NafathContextValue["openNafathModal"] = (options) => {
    const types =
      options?.allowedTypes && options.allowedTypes.length > 0
        ? options.allowedTypes
        : ALL_BENEFICIARY_TYPES;
    setAllowedTypes(types);
    const defaultType = types.includes("BUSINESS") ? "BUSINESS" : types[0];
    setSelectedType(defaultType);
    setNationalIdInput(PRESET_PROFILES[defaultType].nationalId);
    setStep("INPUT");
    setVerifyCode(Math.floor(11 + Math.random() * 88));
    setOnAuthCallback(() => options?.onAuthenticated || null);
    setModalOpen(true);
  };

  const handleSelectType = (type: BeneficiaryType) => {
    setSelectedType(type);
    setNationalIdInput(PRESET_PROFILES[type].nationalId);
  };

  const handleCompleteNafath = () => {
    const base = PRESET_PROFILES[selectedType];
    const newSession: NafathSession = {
      ...base,
      nationalId: nationalIdInput.trim() || base.nationalId,
      authenticatedAt: new Date().toISOString(),
    };
    loginAs(newSession);
    setModalOpen(false);
    if (onAuthCallback) {
      onAuthCallback(newSession);
    }
  };

  return (
    <NafathContext.Provider value={{ session, loginAs, logout, openNafathModal }}>
      {children}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg overflow-hidden border border-slate-200">
            {/* Nafath Header */}
            <div className="bg-[#117A65] text-white px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-white/15 flex items-center justify-center">
                  <ShieldCheck className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h3 className="font-bold text-lg leading-tight">النفاذ الوطني الموحد (نفاذ)</h3>
                  <p className="text-xs text-emerald-100">محاكاة تسجيل الدخول للنسخة التجريبية POC</p>
                </div>
              </div>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/10 transition"
                aria-label="إغلاق"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {step === "INPUT" ? (
                <>
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-2">
                      اختر صفة المستفيد للدخول بها:
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {ALL_BENEFICIARY_TYPES.map((t) => {
                        const allowed = allowedTypes.includes(t);
                        const active = selectedType === t;
                        const Icon =
                          t === "INDIVIDUAL"
                            ? User
                            : t === "BUSINESS"
                              ? Building2
                              : t === "GOVERNMENT"
                                ? Landmark
                                : t === "VISITOR"
                                  ? Plane
                                  : HeartHandshake;
                        return (
                          <button
                            key={t}
                            type="button"
                            disabled={!allowed}
                            onClick={() => handleSelectType(t)}
                            className={`flex flex-col items-center gap-1.5 p-3 rounded-lg border text-xs font-semibold transition ${
                              active
                                ? "border-[#1B8354] bg-[#F0F7F4] text-[#1B8354] ring-1 ring-[#1B8354]"
                                : allowed
                                  ? "border-slate-200 hover:border-slate-300 text-slate-700"
                                  : "border-slate-100 bg-slate-50 text-slate-300 cursor-not-allowed"
                            }`}
                          >
                            <Icon className="w-5 h-5" />
                            <span>{BENEFICIARY_LABELS[t]}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                      رقم الهوية الوطنية / الإقامة
                    </label>
                    <input
                      type="text"
                      value={nationalIdInput}
                      onChange={(e) => setNationalIdInput(e.target.value)}
                      className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-[#1B8354] focus:ring-2 focus:ring-[#1B8354]/20"
                      placeholder="10xxxxxxxx"
                    />
                    <p className="text-xs text-slate-500 mt-1.5">
                      سيتم استرجاع بيانات:{" "}
                      <span className="font-semibold text-slate-700">
                        {PRESET_PROFILES[selectedType].fullName}
                        {PRESET_PROFILES[selectedType].orgName
                          ? ` — ${PRESET_PROFILES[selectedType].orgName}`
                          : ""}
                      </span>
                    </p>
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setModalOpen(false)}
                      className="px-4 py-2.5 rounded-lg border border-slate-300 text-slate-700 text-sm font-medium hover:bg-slate-50"
                    >
                      إلغاء
                    </button>
                    <button
                      type="button"
                      onClick={() => setStep("VERIFY")}
                      className="px-6 py-2.5 rounded-lg bg-[#117A65] hover:bg-[#0E6251] text-white text-sm font-semibold transition"
                    >
                      تسجيل الدخول عبر نفاذ
                    </button>
                  </div>
                </>
              ) : (
                <div className="text-center space-y-4 py-2">
                  <div className="w-14 h-14 mx-auto rounded-full bg-emerald-50 text-[#117A65] flex items-center justify-center">
                    <Smartphone className="w-7 h-7" />
                  </div>
                  <h4 className="font-bold text-slate-800 text-base">
                    يرجى فتح تطبيق نفاذ واختيار الرقم التالي
                  </h4>
                  <div className="inline-flex items-center justify-center w-24 h-24 rounded-2xl bg-[#F0F7F4] border-2 border-[#1B8354] text-4xl font-bold text-[#1B8354] tracking-wider">
                    {verifyCode}
                  </div>
                  <p className="text-xs text-slate-500">
                    (في النسخة التجريبية اضغط الزر أدناه لمحاكاة قبول الطلب في تطبيق نفاذ)
                  </p>
                  <div className="flex items-center justify-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setStep("INPUT")}
                      className="px-4 py-2.5 rounded-lg border border-slate-300 text-slate-700 text-sm font-medium hover:bg-slate-50"
                    >
                      رجوع
                    </button>
                    <button
                      type="button"
                      onClick={handleCompleteNafath}
                      className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#1B8354] hover:bg-[#146C43] text-white text-sm font-semibold transition"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      تأكيد القبول في تطبيق نفاذ
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </NafathContext.Provider>
  );
}

export function useNafath() {
  const ctx = useContext(NafathContext);
  if (!ctx) throw new Error("useNafath must be used inside NafathProvider");
  return ctx;
}
