"use client";
import dynamic from "next/dynamic";
import { useState } from "react";
import { ComplaintSummary, OfficerSummary, TenderSummary, SEVERITY_COLORS, STATUS_COLORS, DEPT_LABELS } from "@/lib/types";
import { formatDate, formatINR, getDaysOverdue, getDaysRemaining } from "@/lib/utils";

// Lazy-load the map (Leaflet is client-only)
const ComplaintsMap = dynamic(() => import("@/components/map/ComplaintsMap"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-[520px] rounded-xl bg-gray-800 animate-pulse flex items-center justify-center">
      <p className="text-gray-500">Loading map…</p>
    </div>
  ),
});

type Tab = "map" | "officers" | "tenders";

interface Props {
  complaints: ComplaintSummary[];
  officers: OfficerSummary[];
  tenders: TenderSummary[];
}

export default function PublicPortalClient({ complaints, officers, tenders }: Props) {
  const [tab, setTab] = useState<Tab>("map");
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [filterSeverity, setFilterSeverity] = useState("ALL");
  const [upvotedIds, setUpvotedIds] = useState<Set<string>>(new Set());
  const [localUpvotesMap, setLocalUpvotesMap] = useState<Record<string, number>>({});

  const handleUpvote = async (c: ComplaintSummary) => {
    if (upvotedIds.has(c.id)) return;
    setUpvotedIds((prev) => new Set([...prev, c.id]));
    setLocalUpvotesMap((prev) => ({ ...prev, [c.id]: (prev[c.id] ?? c.upvotesCount) + 1 }));
    try {
      const res = await fetch(`/api/complaints/${c.id}/upvote`, { method: "POST" });
      if (res.ok) {
        const data = await res.json();
        if (typeof data.upvotesCount === "number") {
          setLocalUpvotesMap((prev) => ({ ...prev, [c.id]: data.upvotesCount }));
        }
      }
    } catch { /* optimistic UI retained */ }
  };

  // Stats
  const total = complaints.length;
  const resolved = complaints.filter((c) => c.status === "CITIZEN_VERIFIED").length;
  const critical = complaints.filter((c) => c.severity === "CRITICAL_HAZARD").length;
  const judicial = complaints.filter((c) => c.status === "JUDICIAL_RED_ZONE").length;

  const filteredComplaints = complaints.filter((c) => {
    const matchSearch =
      !search ||
      c.title.toLowerCase().includes(search.toLowerCase()) ||
      c.grievanceId.includes(search) ||
      c.address.toLowerCase().includes(search.toLowerCase());
    const matchStatus = filterStatus === "ALL" || c.status === filterStatus;
    const matchSeverity = filterSeverity === "ALL" || c.severity === filterSeverity;
    return matchSearch && matchStatus && matchSeverity;
  });

  return (
    <div className="min-h-screen bg-gray-950">
      {/* Header */}
      <div className="bg-gradient-to-r from-gray-900 via-orange-950 to-gray-900 border-b border-orange-900 px-4 py-5">
        <div className="max-w-6xl mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-black text-white">
                🇮🇳 <span className="text-orange-400">JanSamadhan</span> 360
              </h1>
              <p className="text-xs text-gray-400 mt-0.5">
                Public Transparency Portal · Varanasi District · No Login Required
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-gray-500">सत्यमेव जयते</p>
              <p className="text-xs text-gray-500">Satyameva Jayate</p>
            </div>
          </div>

          {/* KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5">
            <KpiCard label="Total Grievances" value={total} color="text-blue-400" icon="📋" />
            <KpiCard label="Resolved" value={resolved} color="text-green-400" icon="✅" />
            <KpiCard label="Critical Hazards" value={critical} color="text-red-400" icon="🚨" />
            <KpiCard label="Judicial Red Zone" value={judicial} color="text-red-700" icon="⚖️" />
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="max-w-6xl mx-auto px-4 py-4">
        <div className="flex gap-1 bg-gray-900 p-1 rounded-xl mb-5 w-fit">
          {([
            { id: "map",     label: "🗺️ Live Map",         },
            { id: "officers", label: "👮 Officer Directory" },
            { id: "tenders",  label: "📋 Tender / DLP Tracker" },
          ] as { id: Tab; label: string }[]).map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
                tab === t.id
                  ? "bg-orange-500 text-white shadow"
                  : "text-gray-400 hover:text-white"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* ── MAP TAB ─────────────────────────────────────────── */}
        {tab === "map" && (
          <div>
            {/* Filters */}
            <div className="flex flex-wrap gap-2 mb-4">
              <input
                className="bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-500 flex-1 min-w-[180px]"
                placeholder="Search grievance ID, title, address…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <select
                className="bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white"
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
              >
                <option value="ALL">All Statuses</option>
                {Object.keys(STATUS_COLORS).map((s) => (
                  <option key={s} value={s}>{s.replace(/_/g," ")}</option>
                ))}
              </select>
              <select
                className="bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white"
                value={filterSeverity}
                onChange={(e) => setFilterSeverity(e.target.value)}
              >
                <option value="ALL">All Severities</option>
                {["CRITICAL_HAZARD","HIGH","MEDIUM","LOW"].map((s) => (
                  <option key={s} value={s}>{s.replace("_"," ")}</option>
                ))}
              </select>
            </div>

            {/* Map synced with active filters */}
            <ComplaintsMap
              complaints={filteredComplaints}
              upvotedIds={upvotedIds}
              localUpvotesMap={localUpvotesMap}
              onUpvote={handleUpvote}
            />

            {/* Complaint list below map */}
            <div className="mt-5 space-y-3">
              <h2 className="text-sm font-bold text-gray-400">
                Showing {filteredComplaints.length} of {total} Grievances
              </h2>
              {filteredComplaints.map((c) => (
                <ComplaintCard
                  key={c.id}
                  c={c}
                  upvotes={localUpvotesMap[c.id] ?? c.upvotesCount}
                  isUpvoted={upvotedIds.has(c.id)}
                  onUpvote={() => handleUpvote(c)}
                />
              ))}
            </div>
          </div>
        )}

        {/* ── OFFICERS TAB ────────────────────────────────────── */}
        {tab === "officers" && (
          <div>
            <p className="text-sm text-gray-400 mb-4">
              Public officer accountability directory — Resolution scores are auto-calculated from closed grievances.
            </p>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {officers.map((o) => <OfficerCard key={o.id} o={o} />)}
            </div>
          </div>
        )}

        {/* ── TENDERS TAB ─────────────────────────────────────── */}
        {tab === "tenders" && (
          <div>
            <p className="text-sm text-gray-400 mb-4">
              Public Tender Registry with Defect Liability Period (DLP) tracking. Complaints within 500m of an active DLP tender are auto-linked to the contractor.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              {tenders.map((t) => <TenderCard key={t.id} t={t} />)}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Sub-components ──────────────────────────────────────────────────────────

function KpiCard({ label, value, color, icon }: { label: string; value: number; color: string; icon: string }) {
  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 text-center">
      <p className="text-2xl mb-1">{icon}</p>
      <p className={`text-2xl font-black ${color}`}>{value}</p>
      <p className="text-xs text-gray-500 mt-1">{label}</p>
    </div>
  );
}

function ComplaintCard({
  c,
  upvotes,
  isUpvoted,
  onUpvote,
}: {
  c: ComplaintSummary;
  upvotes: number;
  isUpvoted: boolean;
  onUpvote: () => void;
}) {
  const overdue = getDaysOverdue(c.slaDeadline);
  return (
    <div className={`bg-gray-900 border rounded-xl p-4 ${c.status === "JUDICIAL_RED_ZONE" ? "border-red-800" : c.isDoubleBilling ? "border-orange-700" : "border-gray-800"}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <span className="text-xs font-mono text-orange-400">{c.grievanceId}</span>
            <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${SEVERITY_COLORS[c.severity]}`}>
              {c.severity.replace("_"," ")}
            </span>
            <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${STATUS_COLORS[c.status]}`}>
              {c.status.replace(/_/g," ")}
            </span>
            {c.isDoubleBilling && (
              <span className="text-xs px-2 py-0.5 rounded-full bg-orange-700 text-white font-bold">⚠️ DOUBLE BILLING</span>
            )}
          </div>
          <h3 className="font-semibold text-white text-sm">{c.title}</h3>
          <p className="text-xs text-gray-400 mt-1">📍 {c.address}</p>
          <p className="text-xs text-gray-500">{DEPT_LABELS[c.category]} · {formatDate(c.createdAt)}</p>
          {c.officerName && <p className="text-xs text-blue-400 mt-1">👮 {c.officerName}</p>}
          {c.tenderRef && <p className="text-xs text-purple-400">📋 DLP Tender: {c.tenderRef}</p>}
        </div>
        <div className="text-right flex flex-col items-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onUpvote}
            disabled={isUpvoted}
            className={`text-xs font-bold px-2.5 py-1 rounded-lg border transition ${
              isUpvoted
                ? "bg-blue-950 border-blue-800 text-blue-300 cursor-not-allowed"
                : "bg-gray-800 hover:bg-blue-700 border-gray-700 text-blue-400 hover:text-white"
            }`}
          >
            👍 {upvotes}
          </button>
          {!c.resolvedAt && overdue > 0 && (
            <span className="text-xs bg-red-800 text-red-200 px-2 py-0.5 rounded-full">
              {overdue}d overdue
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

function OfficerCard({ o }: { o: OfficerSummary }) {
  const scoreColor =
    o.resolutionScore >= 90 ? "text-green-400" :
    o.resolutionScore >= 75 ? "text-yellow-400" : "text-red-400";

  const scoreBar =
    o.resolutionScore >= 90 ? "bg-green-500" :
    o.resolutionScore >= 75 ? "bg-yellow-500" : "bg-red-500";

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 hover:border-orange-800 transition-colors">
      {/* Avatar */}
      <div className="flex items-center gap-3 mb-3">
        <div className="w-12 h-12 rounded-full bg-gradient-to-br from-orange-700 to-orange-900 flex items-center justify-center text-xl font-black text-white">
          {o.name.split(" ").map((n) => n[0]).slice(0, 2).join("")}
        </div>
        <div>
          <h3 className="font-bold text-white text-sm">{o.name}</h3>
          <p className="text-xs text-gray-400">{o.designation}</p>
        </div>
      </div>

      <p className="text-xs text-gray-500 mb-1">{DEPT_LABELS[o.department] ?? o.department}</p>
      <p className="text-xs text-gray-500 mb-3">📍 {o.district}</p>

      {/* Score bar */}
      <div className="mb-3">
        <div className="flex justify-between items-center mb-1">
          <span className="text-xs text-gray-400">Resolution Score</span>
          <span className={`text-sm font-black ${scoreColor}`}>{o.resolutionScore}%</span>
        </div>
        <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all ${scoreBar}`}
            style={{ width: `${o.resolutionScore}%` }}
          />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 text-center text-xs">
        <div className="bg-gray-800 rounded-lg p-2">
          <p className="font-bold text-blue-400">{o.activeCases}</p>
          <p className="text-gray-500">Active</p>
        </div>
        <div className="bg-gray-800 rounded-lg p-2">
          <p className="font-bold text-green-400">{o.totalResolved}</p>
          <p className="text-gray-500">Resolved</p>
        </div>
        <div className="bg-gray-800 rounded-lg p-2">
          <p className={`font-bold ${o.avgSlaDays <= 3 ? "text-green-400" : "text-red-400"}`}>
            {o.avgSlaDays}d
          </p>
          <p className="text-gray-500">Avg SLA</p>
        </div>
      </div>

      <div className="mt-3 pt-3 border-t border-gray-800 text-xs text-gray-500 space-y-0.5">
        <p>📧 {o.email}</p>
        <p>📞 {o.mobile}</p>
      </div>
    </div>
  );
}

function TenderCard({ t }: { t: TenderSummary }) {
  const daysLeft = getDaysRemaining(t.dlpExpiryDate);
  const isExpired = daysLeft <= 0;
  const isCritical = !isExpired && daysLeft <= 90;

  const statusConfig: Record<string, { label: string; color: string }> = {
    DLP_ACTIVE:  { label: "✅ DLP Warranty Active", color: "bg-green-900 text-green-300 border-green-700" },
    DLP_EXPIRED: { label: "❌ DLP Expired",          color: "bg-gray-800 text-gray-400 border-gray-700" },
    COMPLETED:   { label: "✔️ Completed",            color: "bg-blue-900 text-blue-300 border-blue-700" },
    ACTIVE:      { label: "🔄 In Progress",          color: "bg-yellow-900 text-yellow-300 border-yellow-700" },
  };
  const cfg = statusConfig[t.status] ?? statusConfig.ACTIVE;

  const deptLabel = DEPT_LABELS[t.department] ?? t.department;

  return (
    <div className={`bg-gray-900 border rounded-xl p-4 ${t.isBlacklisted ? "border-red-800" : "border-gray-800"}`}>
      {/* Tender ID + Status */}
      <div className="flex items-start justify-between gap-2 mb-3">
        <div>
          <span className="text-xs font-mono text-orange-400">{t.tenderId}</span>
          {t.isBlacklisted && (
            <span className="ml-2 text-xs bg-red-700 text-white px-2 py-0.5 rounded-full font-bold">🚫 BLACKLISTED</span>
          )}
        </div>
        <span className={`text-xs px-2 py-1 rounded-lg border font-semibold ${cfg.color}`}>
          {cfg.label}
        </span>
      </div>

      <h3 className="font-bold text-white text-sm mb-2 leading-snug">{t.workName}</h3>

      <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-gray-400 mb-3">
        <span>{deptLabel}</span>
        <span className="text-right font-bold text-white">{formatINR(t.allocatedBudget)}</span>
        <span>🏗️ {t.ownerName}</span>
        <span className="text-right">{t.contractorName}</span>
        <span>📅 Completed</span>
        <span className="text-right">{formatDate(t.completionDate)}</span>
        <span>📋 DLP Warranty</span>
        <span className="text-right">{t.dlpYears} Years</span>
        <span>⏳ DLP Expiry</span>
        <span className="text-right">{formatDate(t.dlpExpiryDate)}</span>
      </div>

      {/* DLP countdown */}
      {!isExpired && (
        <div className={`rounded-lg px-3 py-2 text-xs font-semibold ${isCritical ? "bg-red-900 text-red-300" : "bg-green-900 text-green-300"}`}>
          {isCritical ? "⚠️" : "🛡️"} DLP Warranty expires in <strong>{daysLeft} days</strong>.
          {" "}Any defect in this period is contractor&apos;s liability.
        </div>
      )}
      {isExpired && (
        <div className="rounded-lg px-3 py-2 text-xs bg-gray-800 text-gray-500">
          DLP period ended. Future repairs require new tender allocation.
        </div>
      )}

      {t.isBlacklisted && (
        <div className="mt-2 rounded-lg px-3 py-2 text-xs bg-red-950 text-red-300 border border-red-800">
          🚫 This contractor is blacklisted from future government tenders.
        </div>
      )}
    </div>
  );
}
