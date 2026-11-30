"use client";
import dynamic from "next/dynamic";
import { useState } from "react";
import { ComplaintDetail, DEPT_LABELS, STATUS_COLORS } from "@/lib/types";
import { formatDate, formatINR, getDaysOverdue } from "@/lib/utils";
import { Flame, AlertOctagon, ShieldAlert, Gavel, Ban, CheckCircle2 } from "lucide-react";

const HeatmapView = dynamic(() => import("@/components/map/HeatmapView"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-[380px] bg-gray-900 rounded-xl animate-pulse flex items-center justify-center text-gray-500">
      Loading CM/PM Geo Heatmap...
    </div>
  ),
});

interface Props {
  initialComplaints: ComplaintDetail[];
  blacklistedCount: number;
  activeDlpValue: number;
}

export default function CommandCenterClient({
  initialComplaints,
  blacklistedCount,
  activeDlpValue,
}: Props) {
  const [complaints, setComplaints] = useState<ComplaintDetail[]>(initialComplaints);
  const [blacklistedTotal, setBlacklistedTotal] = useState<number>(blacklistedCount);
  const [heatMode, setHeatMode] = useState<"ALL" | "DELAYS_15" | "DOUBLE_BILLING">("ALL");
  const [actionBanner, setActionBanner] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  // 15+ Days Critical Delays (or pending > 15 days from creation)
  const criticalDelays15 = complaints.filter((c) => {
    if (c.resolvedAt || c.status === "CITIZEN_VERIFIED") return false;
    const ageDays = Math.floor((Date.now() - new Date(c.createdAt).getTime()) / 86400000);
    return ageDays >= 15 || getDaysOverdue(c.slaDeadline) >= 15;
  });

  const doubleBillingAlerts = complaints.filter((c) => c.isDoubleBilling);

  const refreshData = async () => {
    const [listRes, conRes] = await Promise.all([
      fetch("/api/complaints?full=true"),
      fetch("/api/contractors"),
    ]);
    if (listRes.ok) setComplaints(await listRes.json());
    if (conRes.ok) {
      const cons = (await conRes.json()) as Array<{ isBlacklisted: boolean }>;
      setBlacklistedTotal(cons.filter((c) => c.isBlacklisted).length);
    }
  };

  const escalateJudicial = async (c: ComplaintDetail) => {
    setErrorBanner(null);
    const res = await fetch(`/api/complaints/${c.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        intent: "CM_ESCALATE_JUDICIAL",
        notes: "CM Command Directive: Chronic 15+ day delay escalated directly to Judicial Red-Zone PIL Queue.",
      }),
    });
    if (res.ok) {
      setActionBanner(`⚖️ ${c.grievanceId} escalated to Judicial Red-Zone PIL Queue!`);
      await refreshData();
    } else {
      setErrorBanner("Failed to escalate grievance to Judicial Red-Zone.");
    }
  };

  const freezeDoubleBilling = async (c: ComplaintDetail) => {
    setErrorBanner(null);
    const res = await fetch(`/api/complaints/${c.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        intent: "CM_FLAG_DOUBLE_BILLING",
        notes: `CM Anti-Corruption Directive: Payment FROZEN on overlapping work over Tender ${c.tenderRef || "Active DLP"}.`,
      }),
    });
    if (res.ok) {
      setActionBanner(
        `🛑 Payment Frozen & Show-Cause Notice dispatched against ${c.contractorName || "Contractor"} for ${c.grievanceId}!`
      );
      await refreshData();
    } else {
      setErrorBanner("Failed to issue payment freeze directive.");
    }
  };

  const blacklistContractor = async (c: ComplaintDetail) => {
    if (!c.contractorId) return;
    setErrorBanner(null);
    const res = await fetch(`/api/contractors/${c.contractorId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        isBlacklisted: true,
        performanceScore: 25.0,
        blacklistReason: `CM Command Anti-Corruption Debarment: Suspected double-billing over active DLP Tender ${c.tenderRef || ""} (${c.grievanceId}).`,
      }),
    });
    if (res.ok) {
      setActionBanner(
        `🚫 ${c.contractorName || "Contractor"} BLACKLISTED statewide! All future tenders blocked.`
      );
      await refreshData();
    } else {
      setErrorBanner("Failed to blacklist contractor.");
    }
  };

  return (
    <div className="min-h-screen bg-gray-950 pb-12">
      {/* Header */}
      <div className="bg-gradient-to-r from-gray-900 via-orange-950 to-gray-900 border-b border-orange-800 px-4 py-5">
        <div className="max-w-6xl mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h1 className="text-2xl font-black text-white">
                🏛️ <span className="text-orange-400">CM / PM</span> Command Center
              </h1>
              <p className="text-xs text-gray-400 mt-0.5">
                Executive Governance Dashboard · Geo Heatmaps · 15+ Days Critical Delays · Anti-Double-Billing Radar
              </p>
            </div>
            <span className="text-xs bg-orange-900/70 border border-orange-600 text-orange-200 px-3 py-1 rounded-full font-bold w-fit">
              🔴 LIVE EXECUTIVE TELEMETRY
            </span>
          </div>

          {/* Executive KPIs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5">
            <div className="bg-gray-900/90 border border-gray-800 rounded-xl p-4">
              <p className="text-xs text-gray-400">15+ Days Critical Delays</p>
              <p className="text-2xl font-black text-red-500 mt-1">{criticalDelays15.length}</p>
              <p className="text-[11px] text-red-300/80 mt-0.5">Immediate DM Intervention</p>
            </div>
            <div className="bg-gray-900/90 border border-orange-800 rounded-xl p-4">
              <p className="text-xs text-gray-400">Double-Billing Alerts</p>
              <p className="text-2xl font-black text-orange-400 mt-1">{doubleBillingAlerts.length}</p>
              <p className="text-[11px] text-orange-300/80 mt-0.5">Duplicate Tender Overlaps</p>
            </div>
            <div className="bg-gray-900/90 border border-gray-800 rounded-xl p-4">
              <p className="text-xs text-gray-400">Protected DLP Infra Value</p>
              <p className="text-2xl font-black text-green-400 mt-1">{formatINR(activeDlpValue)}</p>
              <p className="text-[11px] text-green-300/80 mt-0.5">Covered Under Free Warranty</p>
            </div>
            <div className="bg-gray-900/90 border border-gray-800 rounded-xl p-4">
              <p className="text-xs text-gray-400">Blacklisted Contractors</p>
              <p className="text-2xl font-black text-amber-400 mt-1">{blacklistedTotal}</p>
              <p className="text-[11px] text-gray-500 mt-0.5">Statewide Vendor Debarments</p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 pt-5 space-y-6">
        {actionBanner && (
          <div className="bg-orange-950 border border-orange-600 text-orange-100 px-4 py-3 rounded-xl text-sm font-bold">
            {actionBanner}
          </div>
        )}
        {errorBanner && (
          <div className="bg-red-950 border border-red-600 text-red-200 px-4 py-3 rounded-xl text-sm font-bold">
            ⚠️ {errorBanner}
          </div>
        )}

        {/* Heatmap Panel */}
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-black text-white flex items-center gap-2">
              <Flame className="w-5 h-5 text-orange-500" /> State / District Grievance Density Heatmap
            </h2>
            <div className="flex gap-1 bg-gray-950 p-1 rounded-lg text-xs">
              {([
                { id: "ALL", label: "All Hotspots" },
                { id: "DELAYS_15", label: "🚨 15+ Day Delays" },
                { id: "DOUBLE_BILLING", label: "💰 Double-Billing" },
              ] as const).map((m) => (
                <button
                  key={m.id}
                  onClick={() => setHeatMode(m.id)}
                  className={`px-3 py-1.5 rounded-md font-semibold transition ${
                    heatMode === m.id ? "bg-orange-600 text-white" : "text-gray-400 hover:text-white"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
          <HeatmapView complaints={complaints} mode={heatMode} />
        </div>

        {/* Two-column Executive Alert Panels */}
        <div className="grid lg:grid-cols-2 gap-5">
          {/* 15+ Days Critical Delays */}
          <div className="bg-gray-900 border border-red-900/70 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-black text-red-400 flex items-center gap-2">
                <AlertOctagon className="w-5 h-5" /> 15+ Days Critical Delays ({criticalDelays15.length})
              </h2>
              <span className="text-[11px] bg-red-950 text-red-300 px-2 py-0.5 rounded border border-red-800 font-bold">
                CM REVIEW QUEUE
              </span>
            </div>

            {criticalDelays15.length === 0 ? (
              <div className="bg-gray-950 border border-gray-800 rounded-xl p-5 text-center text-xs text-gray-400">
                ✅ Zero grievances pending beyond 15 days.
              </div>
            ) : (
              criticalDelays15.map((c) => {
                const daysPending = Math.floor((Date.now() - new Date(c.createdAt).getTime()) / 86400000);
                return (
                  <div key={c.id} className="bg-gray-950 border border-red-900 rounded-xl p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono font-bold text-orange-400">{c.grievanceId}</span>
                      <span className="bg-red-700 text-white text-xs px-2.5 py-0.5 rounded-full font-black animate-pulse">
                        🚨 {daysPending} DAYS PENDING
                      </span>
                    </div>
                    <h3 className="font-bold text-white text-sm">{c.title}</h3>
                    <p className="text-xs text-gray-400">
                      📍 {c.address} · {DEPT_LABELS[c.category]}
                    </p>
                    <p className="text-xs text-blue-400">
                      👮 Responsible: {c.officerName || "Unassigned"} ({c.officerDesignation || "Dept"})
                    </p>
                    <div className="flex items-center justify-between pt-1">
                      <span className={`text-[11px] px-2 py-0.5 rounded font-bold ${STATUS_COLORS[c.status]}`}>
                        {c.status.replace(/_/g, " ")}
                      </span>
                      {c.status !== "JUDICIAL_RED_ZONE" && (
                        <button
                          onClick={() => escalateJudicial(c)}
                          className="px-3 py-1.5 bg-red-700 hover:bg-red-600 text-white rounded-lg text-xs font-bold flex items-center gap-1.5"
                        >
                          <Gavel className="w-3.5 h-3.5" /> Escalate to Judicial Red-Zone
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Double-Billing Fraud Alerts */}
          <div className="bg-gray-900 border border-orange-800/70 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-black text-orange-400 flex items-center gap-2">
                <ShieldAlert className="w-5 h-5" /> Double-Billing Fraud Alerts ({doubleBillingAlerts.length})
              </h2>
              <span className="text-[11px] bg-orange-950 text-orange-300 px-2 py-0.5 rounded border border-orange-800 font-bold">
                GIS AUDIT RADAR
              </span>
            </div>

            {doubleBillingAlerts.length === 0 ? (
              <div className="bg-gray-950 border border-gray-800 rounded-xl p-5 text-center text-xs text-gray-400">
                ✅ No duplicate tender billing overlaps detected.
              </div>
            ) : (
              doubleBillingAlerts.map((c) => {
                const isFrozen = (c.events || []).some((e) => e.action === "DOUBLE_BILLING_FRAUD_FREEZE");
                return (
                  <div key={c.id} className="bg-gray-950 border border-orange-700 rounded-xl p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono font-bold text-orange-400">{c.grievanceId}</span>
                      <span className="bg-orange-700 text-white text-xs px-2.5 py-0.5 rounded-full font-black">
                        ⚠️ DUPLICATE TENDER OVERLAP
                      </span>
                    </div>
                    <h3 className="font-bold text-white text-sm">{c.title}</h3>
                    <p className="text-xs text-gray-400">{c.description}</p>
                    <div className="bg-orange-950/60 border border-orange-800 rounded-lg p-2.5 text-xs space-y-1">
                      <p className="text-orange-200 font-bold">
                        📋 Overlapping Active DLP Tender: {c.tenderRef || "UP-PWD-VNS-2023-712"}
                      </p>
                      <p className="text-gray-300">
                        🏗️ Contractor: <strong>{c.contractorName || "Ganga Infracon Projects Pvt. Ltd."}</strong> ·
                        Tender Value: <strong>{formatINR(c.tenderBudget || 8450000)}</strong>
                      </p>
                      <p className="text-gray-400">📅 Flagged: {formatDate(c.createdAt)}</p>
                    </div>
                    <div className="flex flex-wrap gap-2 pt-1">
                      {isFrozen ? (
                        <span className="flex-1 py-2 px-3 bg-green-950 border border-green-700 text-green-300 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Payment Frozen &amp; Show-Cause Active
                        </span>
                      ) : (
                        <button
                          onClick={() => freezeDoubleBilling(c)}
                          className="flex-1 py-2 px-3 bg-red-700 hover:bg-red-600 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1.5"
                        >
                          <Ban className="w-3.5 h-3.5" /> Freeze Bill Payment &amp; Show-Cause
                        </button>
                      )}

                      {c.contractorId && (
                        c.contractorBlacklisted ? (
                          <span className="py-2 px-3 bg-red-950 border border-red-700 text-red-300 rounded-lg text-xs font-bold">
                            🚫 Vendor Blacklisted
                          </span>
                        ) : (
                          <button
                            onClick={() => blacklistContractor(c)}
                            className="py-2 px-3 bg-amber-800 hover:bg-amber-700 text-white rounded-lg text-xs font-bold"
                          >
                            🚫 Blacklist Vendor
                          </button>
                        )
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
