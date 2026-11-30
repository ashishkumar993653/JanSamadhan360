"use client";
import { useEffect, useRef, useState } from "react";
import type { Map as LeafletMap } from "leaflet";
import { SEVERITY_COLORS, STATUS_COLORS, DEPT_LABELS, ComplaintSummary } from "@/lib/types";
import { formatDate, getDaysOverdue } from "@/lib/utils";

interface Props {
  complaints: ComplaintSummary[];
  upvotedIds?: Set<string>;
  localUpvotesMap?: Record<string, number>;
  onUpvote?: (c: ComplaintSummary) => void;
}

const SEVERITY_PIN: Record<string, string> = {
  CRITICAL_HAZARD: "🔴",
  HIGH: "🟠",
  MEDIUM: "🟡",
  LOW: "🟢",
};

export default function ComplaintsMap({
  complaints,
  upvotedIds,
  localUpvotesMap,
  onUpvote,
}: Props) {
  const mapRef = useRef<HTMLDivElement>(null);
  const leafletRef = useRef<LeafletMap | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const layerGroupRef = useRef<any>(null);
  const [selected, setSelected] = useState<ComplaintSummary | null>(null);
  const [internalUpvoted, setInternalUpvoted] = useState<Set<string>>(new Set());
  const [internalUpvotes, setInternalUpvotes] = useState<Record<string, number>>({});

  const upvoted = upvotedIds ?? internalUpvoted;
  const localUpvotes = localUpvotesMap ?? internalUpvotes;

  useEffect(() => {
    if (typeof window === "undefined" || !mapRef.current || leafletRef.current) return;

    let cancelled = false;
    // Dynamically import Leaflet (client-only)
    import("leaflet").then((L) => {
      if (cancelled || !mapRef.current || leafletRef.current) return;
      // Fix default marker icon paths
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      delete (L.Icon.Default.prototype as any)._getIconUrl;
      L.Icon.Default.mergeOptions({
        iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
        iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
        shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
      });

      const map = L.map(mapRef.current!, {
        center: [25.3176, 82.9739],
        zoom: 13,
        zoomControl: true,
      });
      leafletRef.current = map;

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        maxZoom: 19,
      }).addTo(map);

      layerGroupRef.current = L.layerGroup().addTo(map);
    });

    return () => {
      cancelled = true;
      leafletRef.current?.remove();
      leafletRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // Sync markers whenever filtered complaints change
  useEffect(() => {
    if (typeof window === "undefined") return;
    let active = true;

    const syncMarkers = async () => {
      const L = await import("leaflet");
      if (!active || !leafletRef.current) return;
      if (!layerGroupRef.current) {
        layerGroupRef.current = L.layerGroup().addTo(leafletRef.current);
      }
      layerGroupRef.current.clearLayers();

      complaints.forEach((c) => {
        const pin = SEVERITY_PIN[c.severity] || "🔵";
        const safeTitle = c.title.replace(/[&<>"']/g, (ch) =>
          ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch] || ch)
        );
        const icon = L.divIcon({
          className: "",
          html: `<div class="text-2xl cursor-pointer hover:scale-125 transition-transform drop-shadow-lg" title="${safeTitle}">${pin}</div>`,
          iconSize: [32, 32],
          iconAnchor: [16, 32],
        });

        const marker = L.marker([c.latitude, c.longitude], { icon }).addTo(layerGroupRef.current);
        marker.on("click", () => setSelected(c));
      });
    };

    syncMarkers();
    return () => {
      active = false;
    };
  }, [complaints]);

  const handleUpvote = async (c: ComplaintSummary) => {
    if (upvoted.has(c.id)) return;
    if (onUpvote) {
      onUpvote(c);
      return;
    }
    try {
      const res = await fetch(`/api/complaints/${c.id}/upvote`, { method: "POST" });
      if (!res.ok) return;
      setInternalUpvoted((prev) => new Set([...prev, c.id]));
      setInternalUpvotes((prev) => ({ ...prev, [c.id]: (prev[c.id] ?? c.upvotesCount) + 1 }));
      if (selected?.id === c.id) {
        setSelected({ ...c, upvotesCount: (internalUpvotes[c.id] ?? c.upvotesCount) + 1 });
      }
    } catch { /* ignore network failure */ }
  };

  const getUpvotes = (c: ComplaintSummary) => localUpvotes[c.id] ?? c.upvotesCount;

  return (
    <div className="relative w-full" style={{ height: "520px" }}>
      {/* Map */}
      <div ref={mapRef} className="w-full h-full rounded-xl overflow-hidden border border-gray-700" />

      {/* Legend */}
      <div className="absolute bottom-4 left-4 bg-gray-900/90 backdrop-blur rounded-lg p-2 text-xs space-y-1 z-[1000] border border-gray-700">
        <p className="font-bold text-gray-300 mb-1">Severity</p>
        {Object.entries(SEVERITY_PIN).map(([sev, pin]) => (
          <div key={sev} className="flex items-center gap-1">
            <span>{pin}</span>
            <span className="text-gray-400">{sev.replace("_", " ")}</span>
          </div>
        ))}
      </div>

      {/* Complaint detail panel */}
      {selected && (
        <div className="absolute top-4 right-4 w-72 bg-gray-900/95 backdrop-blur border border-gray-700 rounded-xl p-4 z-[1000] shadow-2xl">
          <button
            onClick={() => setSelected(null)}
            className="absolute top-2 right-2 text-gray-400 hover:text-white text-lg leading-none"
          >×</button>

          {/* Grievance ID */}
          <p className="text-xs font-mono text-orange-400 mb-1">{selected.grievanceId}</p>
          <h3 className="font-bold text-white text-sm leading-tight mb-2">{selected.title}</h3>

          <div className="flex flex-wrap gap-1 mb-2">
            <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${SEVERITY_COLORS[selected.severity]}`}>
              {selected.severity.replace("_", " ")}
            </span>
            <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${STATUS_COLORS[selected.status]}`}>
              {selected.status.replace(/_/g, " ")}
            </span>
          </div>

          <p className="text-xs text-gray-400 mb-1">📍 {selected.address}</p>
          <p className="text-xs text-gray-500 mb-1">{DEPT_LABELS[selected.category]}</p>
          <p className="text-xs text-gray-500 mb-2">📅 Reported: {formatDate(selected.createdAt)}</p>

          {selected.officerName && (
            <p className="text-xs text-blue-400 mb-1">👮 {selected.officerName}</p>
          )}
          {selected.tenderRef && (
            <p className="text-xs text-purple-400 mb-1">📋 DLP: {selected.tenderRef}</p>
          )}
          {selected.isDoubleBilling && (
            <p className="text-xs text-red-400 font-bold mb-1">⚠️ DOUBLE BILLING SUSPECTED</p>
          )}

          {/* SLA */}
          {!selected.resolvedAt && (() => {
            const days = getDaysOverdue(selected.slaDeadline);
            return days > 0 ? (
              <p className="text-xs text-red-400 font-semibold mb-2">
                🚨 SLA Breached by {days} day{days !== 1 ? "s" : ""}
              </p>
            ) : (
              <p className="text-xs text-green-400 mb-2">✅ Within SLA</p>
            );
          })()}

          {/* Upvote button */}
          <button
            onClick={() => handleUpvote(selected)}
            disabled={upvoted.has(selected.id)}
            className={`w-full mt-1 py-1.5 rounded-lg text-sm font-semibold flex items-center justify-center gap-2 transition
              ${upvoted.has(selected.id)
                ? "bg-blue-900 text-blue-300 cursor-not-allowed"
                : "bg-blue-600 hover:bg-blue-500 text-white"}`}
          >
            👍 {upvoted.has(selected.id) ? "Upvoted!" : "Upvote"} · {getUpvotes(selected)}
          </button>
        </div>
      )}
    </div>
  );
}
