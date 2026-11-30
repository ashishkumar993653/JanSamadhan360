"use client";
import { useEffect, useRef } from "react";
import type { Map as LeafletMap } from "leaflet";
import { ComplaintDetail } from "@/lib/types";
import { getDaysOverdue } from "@/lib/utils";

interface Props {
  complaints: ComplaintDetail[];
  mode: "ALL" | "DELAYS_15" | "DOUBLE_BILLING";
}

export default function HeatmapView({ complaints, mode }: Props) {
  const mapRef = useRef<HTMLDivElement>(null);
  const leafletRef = useRef<LeafletMap | null>(null);

  useEffect(() => {
    if (typeof window === "undefined" || !mapRef.current) return;

    // Clean up previous map instance on mode switch
    if (leafletRef.current) {
      leafletRef.current.remove();
      leafletRef.current = null;
    }

    let cancelled = false;

    (async () => {
      const LModule = await import("leaflet");
      const L = LModule.default || LModule;
      // Attach to window so leaflet.heat can extend L
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (window as any).L = L;
      await import("leaflet.heat");

      if (cancelled || !mapRef.current) return;

      const map = L.map(mapRef.current, {
        center: [25.305, 82.99],
        zoom: 13,
      });
      leafletRef.current = map;

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "© OpenStreetMap",
        maxZoom: 19,
      }).addTo(map);

      const activeList = complaints.filter((c) => {
        if (mode === "DELAYS_15") {
          if (c.resolvedAt || c.status === "CITIZEN_VERIFIED") return false;
          const ageDays = Math.floor((Date.now() - new Date(c.createdAt).getTime()) / 86400000);
          return ageDays >= 15 || getDaysOverdue(c.slaDeadline) >= 15;
        }
        if (mode === "DOUBLE_BILLING") return c.isDoubleBilling;
        return true;
      });

      const heatPoints = activeList.map((c) => {
        const overdue = Math.max(1, getDaysOverdue(c.slaDeadline));
        const weight = c.isDoubleBilling
          ? 1.0
          : c.severity === "CRITICAL_HAZARD"
          ? Math.min(1.0, 0.7 + overdue * 0.02)
          : 0.55;
        return [c.latitude, c.longitude, weight] as [number, number, number];
      });

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      if (typeof (L as any).heatLayer === "function" && heatPoints.length > 0) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (L as any)
          .heatLayer(heatPoints, {
            radius: 36,
            blur: 24,
            maxZoom: 15,
            gradient: { 0.3: "#3b82f6", 0.55: "#f59e0b", 0.8: "#ef4444", 1.0: "#991b1b" },
          })
          .addTo(map);
      }

      // Overlay crisp alert circles with popups
      activeList.forEach((c) => {
        const color = c.isDoubleBilling
          ? "#f97316"
          : c.status === "JUDICIAL_RED_ZONE"
          ? "#dc2626"
          : "#eab308";

        const popupEl = document.createElement("div");
        popupEl.style.fontSize = "12px";
        popupEl.style.color = "#111";

        const idStrong = document.createElement("strong");
        idStrong.textContent = c.grievanceId;
        popupEl.appendChild(idStrong);
        popupEl.appendChild(document.createElement("br"));

        popupEl.appendChild(document.createTextNode(c.title));
        popupEl.appendChild(document.createElement("br"));

        const statusSpan = document.createElement("span");
        statusSpan.style.color = "#b91c1c";
        statusSpan.style.fontWeight = "bold";
        statusSpan.textContent = c.status.replace(/_/g, " ");
        popupEl.appendChild(statusSpan);

        if (c.isDoubleBilling) {
          popupEl.appendChild(document.createElement("br"));
          const warn = document.createElement("b");
          warn.textContent = "⚠️ DOUBLE BILLING SUSPECT";
          popupEl.appendChild(warn);
        }

        L.circleMarker([c.latitude, c.longitude], {
          radius: c.severity === "CRITICAL_HAZARD" || c.isDoubleBilling ? 10 : 7,
          color,
          fillColor: color,
          fillOpacity: 0.85,
          weight: 2,
        })
          .bindPopup(popupEl)
          .addTo(map);
      });
    })();

    return () => {
      cancelled = true;
      if (leafletRef.current) {
        leafletRef.current.remove();
        leafletRef.current = null;
      }
    };
  }, [complaints, mode]);

  return (
    <div className="relative w-full h-[380px] rounded-xl overflow-hidden border border-gray-700">
      <div ref={mapRef} className="w-full h-full" />
      <div className="absolute bottom-3 left-3 z-[1000] bg-gray-900/90 border border-gray-700 rounded-lg px-3 py-2 text-xs space-y-1">
        <p className="font-bold text-gray-200">Command Heatmap Layer</p>
        <div className="flex items-center gap-3 text-[11px] text-gray-300">
          <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-red-600 inline-block" /> Chronic Red-Zone</span>
          <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-orange-500 inline-block" /> Double Billing</span>
          <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-yellow-400 inline-block" /> Active Hotspot</span>
        </div>
      </div>
    </div>
  );
}
