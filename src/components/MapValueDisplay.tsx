import React from "react";
import { MapPin, ExternalLink } from "lucide-react";
import type { MapCoordinate } from "@/lib/types";

export function MapValueDisplay({ value }: { value: unknown }) {
  if (!value) return <span className="text-slate-400">—</span>;

  // Multiple coordinates array -> render formatted table
  if (Array.isArray(value)) {
    const pts = value.filter(
      (item): item is MapCoordinate =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as MapCoordinate).lat === "number" &&
        typeof (item as MapCoordinate).lng === "number"
    );

    if (pts.length === 0) return <span className="text-slate-400">—</span>;

    return (
      <div className="mt-1.5 overflow-x-auto border border-slate-200 rounded-lg">
        <table className="w-full text-right text-[11px]">
          <thead className="bg-[#F4F6F5] border-b border-slate-200 text-slate-600">
            <tr>
              <th className="py-1.5 px-2.5 font-bold">#</th>
              <th className="py-1.5 px-2.5 font-bold">خط العرض (Lat)</th>
              <th className="py-1.5 px-2.5 font-bold">خط الطول (Lng)</th>
              <th className="py-1.5 px-2.5 font-bold">الوصف</th>
              <th className="py-1.5 px-2.5 font-bold text-left">خريطة</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {pts.map((pt, i) => (
              <tr key={i}>
                <td className="py-1.5 px-2.5 font-mono font-bold text-[#1B8354]">{i + 1}</td>
                <td className="py-1.5 px-2.5 font-mono">{pt.lat}</td>
                <td className="py-1.5 px-2.5 font-mono">{pt.lng}</td>
                <td className="py-1.5 px-2.5 text-slate-700">{pt.label || "—"}</td>
                <td className="py-1.5 px-2.5 text-left">
                  <a
                    href={`https://www.google.com/maps?q=${pt.lat},${pt.lng}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-0.5 text-[#1B8354] hover:underline font-bold"
                  >
                    <span>عرض</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  // Single coordinate object
  if (
    typeof value === "object" &&
    typeof (value as MapCoordinate).lat === "number" &&
    typeof (value as MapCoordinate).lng === "number"
  ) {
    const pt = value as MapCoordinate;
    return (
      <div className="inline-flex flex-wrap items-center gap-2 mt-0.5">
        <span className="inline-flex items-center gap-1 font-mono text-[#146C43] font-bold">
          <MapPin className="w-3.5 h-3.5" />
          {pt.lat}, {pt.lng}
        </span>
        <a
          href={`https://www.google.com/maps?q=${pt.lat},${pt.lng}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-0.5 text-[11px] text-[#1B8354] hover:underline font-semibold"
        >
          <span>فتح بالخريطة</span>
          <ExternalLink className="w-3 h-3" />
        </a>
      </div>
    );
  }

  return <span>{String(value)}</span>;
}
