"use client";

import React, { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { MapPin, Plus, Trash2, Navigation, Crosshair } from "lucide-react";
import type { MapCoordinate } from "@/lib/types";

const SAUDI_CENTER: [number, number] = [24.7136, 46.6753];

const SAUDI_CITIES: Array<{ name: string; lat: number; lng: number }> = [
  { name: "الرياض", lat: 24.7136, lng: 46.6753 },
  { name: "جدة", lat: 21.4858, lng: 39.1925 },
  { name: "الدمام", lat: 26.4207, lng: 50.0888 },
  { name: "القصيم", lat: 26.326, lng: 43.975 },
  { name: "أبها", lat: 18.2164, lng: 42.5053 },
];

function createNaamaPinIcon(indexLabel?: number) {
  return L.divIcon({
    className: "naama-map-pin",
    html: `<div style="
      width: 28px;
      height: 28px;
      background: #1B8354;
      border: 3px solid #FFFFFF;
      border-radius: 50% 50% 50% 0;
      transform: rotate(-45deg);
      box-shadow: 0 2px 6px rgba(0,0,0,0.35);
      display: flex;
      align-items: center;
      justify-content: center;
    "><span style="
      transform: rotate(45deg);
      color: #FFFFFF;
      font-size: 11px;
      font-weight: 800;
      font-family: sans-serif;
    ">${indexLabel !== undefined ? indexLabel : "•"}</span></div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 28],
  });
}

function normalizeCoords(value: unknown, allowMultiple: boolean): MapCoordinate[] {
  if (!value) return [];
  if (Array.isArray(value)) {
    return value.filter(
      (item): item is MapCoordinate =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as MapCoordinate).lat === "number" &&
        typeof (item as MapCoordinate).lng === "number"
    );
  }
  if (
    typeof value === "object" &&
    typeof (value as MapCoordinate).lat === "number" &&
    typeof (value as MapCoordinate).lng === "number"
  ) {
    return allowMultiple ? [value as MapCoordinate] : [value as MapCoordinate];
  }
  return [];
}

export default function MapPickerField({
  label,
  required,
  allowMultiple,
  value,
  onChange,
}: {
  label: string;
  required: boolean;
  allowMultiple: boolean;
  value: unknown;
  onChange: (val: unknown) => void;
}) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  const coords = normalizeCoords(value, allowMultiple);
  const coordsRef = useRef<MapCoordinate[]>(coords);
  coordsRef.current = coords;

  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const allowMultipleRef = useRef(allowMultiple);
  allowMultipleRef.current = allowMultiple;

  const [manualLat, setManualLat] = useState("");
  const [manualLng, setManualLng] = useState("");
  const [manualLabel, setManualLabel] = useState("");

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const initialCenter: [number, number] =
      coordsRef.current.length > 0
        ? [coordsRef.current[0].lat, coordsRef.current[0].lng]
        : SAUDI_CENTER;

    const map = L.map(mapContainerRef.current, {
      center: initialCenter,
      zoom: coordsRef.current.length > 0 ? 11 : 6,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap",
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    map.on("click", (e: L.LeafletMouseEvent) => {
      const lat = Number(e.latlng.lat.toFixed(6));
      const lng = Number(e.latlng.lng.toFixed(6));

      if (allowMultipleRef.current) {
        const next: MapCoordinate[] = [
          ...coordsRef.current,
          { lat, lng, label: `نقطة ${coordsRef.current.length + 1}` },
        ];
        onChangeRef.current(next);
      } else {
        onChangeRef.current({ lat, lng });
      }
    });

    // Ensure tiles render properly after layout paint
    setTimeout(() => map.invalidateSize(), 150);

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // Re-render markers and connecting lines whenever coords change
  useEffect(() => {
    const group = layerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    coords.forEach((pt, idx) => {
      const marker = L.marker([pt.lat, pt.lng], {
        icon: createNaamaPinIcon(allowMultiple ? idx + 1 : undefined),
      });
      marker.bindTooltip(
        `${pt.label ? `${pt.label} — ` : ""}${pt.lat}, ${pt.lng}`,
        { direction: "top" }
      );
      marker.addTo(group);
    });

    if (allowMultiple && coords.length >= 2) {
      const latlngs = coords.map((c) => [c.lat, c.lng] as [number, number]);
      if (coords.length >= 3) {
        L.polygon(latlngs, {
          color: "#1B8354",
          fillColor: "#1B8354",
          fillOpacity: 0.14,
          weight: 2,
        }).addTo(group);
      } else {
        L.polyline(latlngs, {
          color: "#1B8354",
          weight: 2.5,
          dashArray: "5, 5",
        }).addTo(group);
      }
    }
  }, [coords, allowMultiple]);

  const handleManualAdd = () => {
    const lat = parseFloat(manualLat);
    const lng = parseFloat(manualLng);
    if (Number.isNaN(lat) || Number.isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      alert("يرجى إدخال إحداثيات صحيحة (Latitude بين -90 و 90، Longitude بين -180 و 180).");
      return;
    }
    const cleanLat = Number(lat.toFixed(6));
    const cleanLng = Number(lng.toFixed(6));
    if (allowMultiple) {
      onChange([
        ...coords,
        { lat: cleanLat, lng: cleanLng, label: manualLabel.trim() || `نقطة ${coords.length + 1}` },
      ]);
    } else {
      onChange({ lat: cleanLat, lng: cleanLng });
    }
    mapRef.current?.setView([cleanLat, cleanLng], 12);
    setManualLat("");
    setManualLng("");
    setManualLabel("");
  };

  const handleJumpCity = (lat: number, lng: number) => {
    mapRef.current?.setView([lat, lng], 11);
  };

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      alert("المتصفح لا يدعم تحديد الموقع الجغرافي.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        if (allowMultiple) {
          onChange([...coords, { lat, lng, label: `موقعي (${coords.length + 1})` }]);
        } else {
          onChange({ lat, lng });
        }
        mapRef.current?.setView([lat, lng], 14);
      },
      () => alert("تعذر الوصول للموقع الحالي، يرجى النقر على الخريطة مباشرة.")
    );
  };

  const handleRemoveIndex = (idx: number) => {
    const next = coords.filter((_, i) => i !== idx);
    onChange(allowMultiple ? next : null);
  };

  const handleLabelChange = (idx: number, newLbl: string) => {
    const next = coords.map((c, i) => (i === idx ? { ...c, label: newLbl } : c));
    onChange(next);
  };

  return (
    <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-3.5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
          <MapPin className="w-4 h-4 text-[#1B8354]" />
          <span>
            {required && <span className="text-rose-500 ml-1">*</span>}
            {label}
          </span>
          <span className="px-2 py-0.5 rounded-full bg-[#E6F4EC] text-[#1B8354] text-[10px] font-bold">
            {allowMultiple ? "متعدد الإحداثيات" : "إحداثية واحدة"}
          </span>
        </label>

        {/* Quick Saudi Cities + Locate Me */}
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          {SAUDI_CITIES.map((city) => (
            <button
              key={city.name}
              type="button"
              onClick={() => handleJumpCity(city.lat, city.lng)}
              className="px-2 py-1 rounded bg-slate-100 hover:bg-[#F0F7F4] hover:text-[#1B8354] text-slate-600 font-semibold transition cursor-pointer"
            >
              {city.name}
            </button>
          ))}
          <button
            type="button"
            onClick={handleUseMyLocation}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#1B8354] text-white font-bold cursor-pointer"
          >
            <Navigation className="w-3 h-3" />
            موقعي
          </button>
        </div>
      </div>

      <p className="text-[11px] text-slate-500 flex items-center gap-1">
        <Crosshair className="w-3.5 h-3.5 text-[#1B8354]" />
        {allowMultiple
          ? "انقر على أي مواقع في الخريطة لإضافة أكثر من إحداثية (تُحفظ تلقائياً في الجدول أدناه)، أو أدخلها يدوياً."
          : "انقر على الموقع المطلوب في الخريطة وسيتم حفظ خط العرض (Lat) وخط الطول (Lng) تلقائياً."}
      </p>

      {/* Interactive Leaflet Map Container */}
      <div
        ref={mapContainerRef}
        className="w-full h-72 rounded-lg border border-slate-300 overflow-hidden z-0"
      />

      {/* Manual Coordinate Entry Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end bg-slate-50 p-3 rounded-lg border border-slate-200 text-xs">
        <div className="sm:col-span-3">
          <label className="block text-[10px] font-bold text-slate-600 mb-1">
            خط العرض (Latitude)
          </label>
          <input
            dir="ltr"
            type="number"
            step="any"
            value={manualLat}
            onChange={(e) => setManualLat(e.target.value)}
            placeholder="24.713600"
            className="w-full px-2.5 py-1.5 rounded border border-slate-300 bg-white font-mono text-left"
          />
        </div>
        <div className="sm:col-span-3">
          <label className="block text-[10px] font-bold text-slate-600 mb-1">
            خط الطول (Longitude)
          </label>
          <input
            dir="ltr"
            type="number"
            step="any"
            value={manualLng}
            onChange={(e) => setManualLng(e.target.value)}
            placeholder="46.675300"
            className="w-full px-2.5 py-1.5 rounded border border-slate-300 bg-white font-mono text-left"
          />
        </div>
        {allowMultiple && (
          <div className="sm:col-span-3">
            <label className="block text-[10px] font-bold text-slate-600 mb-1">
              وصف النقطة (اختياري)
            </label>
            <input
              value={manualLabel}
              onChange={(e) => setManualLabel(e.target.value)}
              placeholder="مثال: البئر الشمالي"
              className="w-full px-2.5 py-1.5 rounded border border-slate-300 bg-white"
            />
          </div>
        )}
        <div className={allowMultiple ? "sm:col-span-3" : "sm:col-span-6 flex justify-end"}>
          <button
            type="button"
            onClick={handleManualAdd}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1 px-4 py-1.5 rounded bg-[#182A36] hover:bg-slate-800 text-white font-bold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            {allowMultiple ? "إضافة إحداثية" : "تعيين الإحداثية"}
          </button>
        </div>
      </div>

      {/* Single Coordinate Readout OR Multi-Coordinate Live Table */}
      {!allowMultiple ? (
        coords[0] ? (
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg bg-[#F0F7F4] border border-emerald-200 text-xs">
            <div className="flex flex-wrap items-center gap-4">
              <div>
                <span className="text-slate-500">خط العرض (Lat): </span>
                <strong className="font-mono text-[#146C43]">{coords[0].lat}</strong>
              </div>
              <div>
                <span className="text-slate-500">خط الطول (Lng): </span>
                <strong className="font-mono text-[#146C43]">{coords[0].lng}</strong>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleRemoveIndex(0)}
              className="inline-flex items-center gap-1 text-rose-600 hover:underline font-semibold cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              مسح
            </button>
          </div>
        ) : (
          <div className="text-[11px] text-slate-400">لم يتم تحديد إحداثية بعد.</div>
        )
      ) : (
        <div className="border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-3.5 py-2 bg-[#F4F6F5] border-b border-slate-200 flex items-center justify-between text-xs">
            <span className="font-bold text-slate-800">جدول الإحداثيات المحددة</span>
            <span className="px-2 py-0.5 rounded-full bg-[#E6F4EC] text-[#1B8354] font-bold">
              {coords.length} إحداثية
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-2 px-3 font-bold">#</th>
                  <th className="py-2 px-3 font-bold">خط العرض (Lat)</th>
                  <th className="py-2 px-3 font-bold">خط الطول (Lng)</th>
                  <th className="py-2 px-3 font-bold">وصف النقطة</th>
                  <th className="py-2 px-3 font-bold text-left">حذف</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {coords.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-5 text-center text-slate-400">
                      انقر على الخريطة أعلاه لإضافة الإحداثيات وستظهر هنا تلقائياً.
                    </td>
                  </tr>
                ) : (
                  coords.map((pt, idx) => (
                    <tr key={idx} className="hover:bg-slate-50">
                      <td className="py-2 px-3 font-mono font-bold text-[#1B8354]">{idx + 1}</td>
                      <td className="py-2 px-3 font-mono font-semibold text-slate-800">{pt.lat}</td>
                      <td className="py-2 px-3 font-mono font-semibold text-slate-800">{pt.lng}</td>
                      <td className="py-2 px-3">
                        <input
                          value={pt.label || ""}
                          onChange={(e) => handleLabelChange(idx, e.target.value)}
                          placeholder="وصف اختياري"
                          className="w-full px-2 py-1 rounded border border-slate-200 bg-white text-xs"
                        />
                      </td>
                      <td className="py-2 px-3 text-left">
                        <button
                          type="button"
                          onClick={() => handleRemoveIndex(idx)}
                          className="p-1 text-rose-500 hover:bg-rose-50 rounded cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
