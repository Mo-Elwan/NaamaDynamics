import React from "react";

/**
 * Official Naama Platform Logo (نما NAAMA) matching the geometric 3-blade + sparkle mark
 * and bold Arabic/English wordmark from the official Naama portal.
 */
export function NaamaOfficialLogo({
  variant = "color",
  size = "md",
}: {
  variant?: "color" | "white";
  size?: "sm" | "md" | "lg";
}) {
  const isWhite = variant === "white";
  const dims =
    size === "lg"
      ? { svg: 48, ar: "text-3xl", en: "text-[11px]" }
      : size === "sm"
        ? { svg: 30, ar: "text-xl", en: "text-[9px]" }
        : { svg: 38, ar: "text-2xl", en: "text-[10px]" };

  return (
    <div className="inline-flex items-center gap-2.5 select-none" dir="rtl">
      {/* Geometric 3-Pillar Sprout Emblem + Sparkle Star */}
      <svg
        width={dims.svg}
        height={dims.svg}
        viewBox="0 0 44 44"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        {/* Rightmost dark emerald blade */}
        <path
          d="M31 11L38 16.5V36L31 30.5V11Z"
          fill={isWhite ? "#A7F3D0" : "#146C43"}
        />
        {/* Center tall primary Naama blade */}
        <path
          d="M20.5 4L28.5 10.5V38L20.5 31.5V4Z"
          fill={isWhite ? "#FFFFFF" : "#1B8354"}
        />
        {/* Left ascending mint-emerald blade */}
        <path
          d="M10 12L17.5 18V36.5L10 30.5V12Z"
          fill={isWhite ? "#6EE7B7" : "#2E9D68"}
        />
        {/* Signature 4-point Naama sparkle star */}
        <path
          d="M34.5 5.5L35.6 8.4L38.5 9.5L35.6 10.6L34.5 13.5L33.4 10.6L30.5 9.5L33.4 8.4L34.5 5.5Z"
          fill={isWhite ? "#FFFFFF" : "#1B8354"}
        />
      </svg>

      <div className="leading-none text-right">
        <div
          className={`${dims.ar} font-extrabold tracking-tight ${
            isWhite ? "text-white" : "text-[#1B8354]"
          }`}
        >
          نما
        </div>
        <div
          className={`${dims.en} font-bold tracking-[0.24em] mt-0.5 ${
            isWhite ? "text-emerald-200" : "text-[#146C43]"
          }`}
        >
          NAAMA
        </div>
      </div>
    </div>
  );
}

/**
 * Official Saudi Emblem (Palm Tree & Crossed Swords) + Ministry of Environment, Water and Agriculture lockup.
 */
export function MewaOfficialEmblem({
  variant = "color",
  compact = false,
}: {
  variant?: "color" | "white";
  compact?: boolean;
}) {
  const stroke = variant === "white" ? "#FFFFFF" : "#1B8354";
  const subText = variant === "white" ? "text-emerald-100/90" : "text-slate-500";
  const mainText = variant === "white" ? "text-white" : "text-[#182A36]";

  return (
    <div className="inline-flex items-center gap-2.5 select-none" dir="rtl">
      <svg
        width={compact ? 28 : 34}
        height={compact ? 28 : 34}
        viewBox="0 0 40 40"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        {/* Palm Trunk */}
        <path
          d="M20 11V24"
          stroke={stroke}
          strokeWidth="2.3"
          strokeLinecap="round"
        />
        {/* Palm Fronds */}
        <path
          d="M20 12C17 8.5 12 8.5 10 11M20 12C23 8.5 28 8.5 30 11M20 14.5C16.5 12 12.5 13 11 15.5M20 14.5C23.5 12 27.5 13 29 15.5M20 11C18.5 7 19.5 5 20 4.5C20.5 5 21.5 7 20 11Z"
          stroke={stroke}
          strokeWidth="1.9"
          strokeLinecap="round"
        />
        {/* Two Crossed Swords */}
        <path
          d="M9 32L29 23M31 32L11 23"
          stroke={stroke}
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <circle cx="8.5" cy="32.3" r="1.5" fill={stroke} />
        <circle cx="31.5" cy="32.3" r="1.5" fill={stroke} />
      </svg>

      {!compact && (
        <div className="leading-tight text-right">
          <div className={`text-[10px] font-bold ${subText}`}>
            المملكة العربية السعودية
          </div>
          <div className={`text-xs font-extrabold ${mainText}`}>
            وزارة البيئة والمياه والزراعة
          </div>
        </div>
      )}
    </div>
  );
}
