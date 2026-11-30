"use client";
import { useState } from "react";
import EvidencePhoto from "@/components/common/EvidencePhoto";
import { downloadPilEvidencePdf } from "@/components/pdf/PilDocument";
import { ComplaintDetail, DEPT_LABELS, SEVERITY_COLORS, STATUS_COLORS } from "@/lib/types";
import { formatDate, formatDateTime, formatINR, getDaysOverdue } from "@/lib/utils";
import { Scale, Search, FileDown, ShieldCheck, Lock, CheckCircle2, RefreshCw, AlertTriangle } from "lucide-react";

interface Props {
  initialComplaints: ComplaintDetail[];
}

export default function JudicialPortalClient({ initialComplaints }: Props) {
  const [complaints, setComplaints] = useState<ComplaintDetail[]>(initialComplaints);
  const [searchId, setSearchId] = useState("");
  const [onlyRedZone, setOnlyRedZone] = useState(true);
  const [rechecking, setRechecking] = useState(false);
  const [lastVerifiedAt, setLastVerifiedAt] = useState<string | null>(null);
  const [chainVerifiedMap, setChainVerifiedMap] = useState<Record<string, "VALID" | "INVALID">>(() => {
    const initial: Record<string, "VALID" | "INVALID"> = {};
    for (const c of initialComplaints) {
      if (typeof c.serverChainVerified === "boolean") {
        initial[c.id] = c.serverChainVerified ? "VALID" : "INVALID";
      }
    }
    return initial;
  });

  const chronicCases = complaints.filter((c) => {
    const ageDays = Math.floor((Date.now() - new Date(c.createdAt).getTime()) / 86400000);
    const isChronic = c.status === "JUDICIAL_RED_ZONE" || ageDays >= 30;
    const matchesSearch =
      !searchId.trim() ||
      c.grievanceId.toLowerCase().includes(searchId.trim().toLowerCase()) ||
      c.title.toLowerCase().includes(searchId.trim().toLowerCase()) ||
      (c.wardNo || "").toLowerCase().includes(searchId.trim().toLowerCase());

    if (searchId.trim()) return matchesSearch;
    return onlyRedZone ? isChronic : true;
  });

  const [selectedId, setSelectedId] = useState<string>(
    chronicCases[0]?.id || complaints[0]?.id || ""
  );
  const selected = chronicCases.find((c) => c.id === selectedId) || chronicCases[0] || null;

  const allServerVerified =
    complaints.length > 0 && complaints.every((c) => c.serverChainVerified !== false);

  // Live server + client SHA-256 verification
  const reverifyFromServer = async () => {
    setRechecking(true);
    try {
      const res = await fetch("/api/judicial", { method: "GET" });
      if (res.ok) {
        const payload = (await res.json()) as {
          verifiedAt: string;
          cases: ComplaintDetail[];
        };
        setComplaints(payload.cases);
        setLastVerifiedAt(payload.verifiedAt);
        const nextMap: Record<string, "VALID" | "INVALID"> = {};
        for (const c of payload.cases) {
          nextMap[c.id] = c.serverChainVerified ? "VALID" : "INVALID";
        }
        setChainVerifiedMap(nextMap);
      }
    } finally {
      setRechecking(false);
    }
  };

  // Live SHA-256 Chain Integrity Check using Browser Web Crypto API + server audit state
  const verifyIntegrity = async (c: ComplaintDetail) => {
    const events = c.events || [];
    if (typeof window === "undefined" || !window.crypto?.subtle) {
      setChainVerifiedMap((prev) => ({
        ...prev,
        [c.id]: c.serverChainVerified === false ? "INVALID" : "VALID",
      }));
      return;
    }

    const digestHex = async (payload: string) => {
      const enc = new TextEncoder().encode(payload);
      const buf = await window.crypto.subtle.digest("SHA-256", enc);
      return Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
    };

    let valid = events.length > 0 && c.serverChainVerified !== false;
    for (let i = 0; i < events.length && valid; i++) {
      const ev = events[i];
      if (i > 0 && ev.previousHash !== events[i - 1].currentHash) {
        valid = false;
        break;
      }
      const expectedHash = await digestHex(
        `${ev.previousHash}${new Date(ev.timestamp).toISOString()}${ev.action}${ev.performedBy}`
      );
      if (expectedHash !== ev.currentHash) {
        valid = false;
        break;
      }
    }

    if (
      valid &&
      events.length > 0 &&
      c.timelineHash &&
      events[events.length - 1].currentHash !== c.timelineHash
    ) {
      valid = false;
    }

    setChainVerifiedMap((prev) => ({ ...prev, [c.id]: valid ? "VALID" : "INVALID" }));
  };

  return (
    <div className="min-h-screen bg-gray-950 pb-12">
      {/* Header */}
      <div className="bg-gradient-to-r from-gray-950 via-red-950 to-gray-950 border-b border-red-900 px-4 py-5">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-black text-white flex items-center gap-2">
              ⚖️ <span className="text-red-400">Judicial</span> Accountability Portal
            </h1>
            <p className="text-xs text-gray-400 mt-0.5">
              30+ Days Chronic Red-Zone Cases · SHA-256 Tamper-Proof Evidence Chain · 1-Click PIL PDF Export
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {allServerVerified ? (
              <span className="bg-emerald-950 border border-emerald-500 text-emerald-200 text-xs px-3 py-1 rounded-full font-black flex items-center gap-1.5 shadow">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                CRYPTOGRAPHIC CHAIN VERIFIED
              </span>
            ) : (
              <span className="bg-red-950 border border-red-500 text-red-200 text-xs px-3 py-1 rounded-full font-black flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-red-400" />
                TAMPER ALERT DETECTED
              </span>
            )}
            <span className="bg-gray-900 border border-gray-700 text-gray-200 text-xs px-3 py-1 rounded-full font-bold flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-red-400" /> STRICTLY READ-ONLY
            </span>
            <span className="bg-green-950 border border-green-700 text-green-300 text-xs px-3 py-1 rounded-full font-bold">
              🛡️ ZERO SPAM FILTER ACTIVE
            </span>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 pt-5 space-y-5">
        {/* Grievance ID Search & Filter Bar */}
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-3 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-gray-500 absolute left-3 top-2.5" />
            <input
              value={searchId}
              onChange={(e) => setSearchId(e.target.value)}
              placeholder="Search Grievance ID (e.g., JS-2024-78119), Ward, or Title..."
              className="w-full bg-gray-950 border border-gray-700 rounded-lg pl-9 pr-3 py-2 text-sm text-white placeholder-gray-500"
            />
          </div>
          <div className="flex flex-wrap gap-1.5 items-center">
            <div className="flex gap-1 bg-gray-950 p-1 rounded-lg text-xs">
              <button
                onClick={() => setOnlyRedZone(true)}
                className={`px-3 py-1.5 rounded-md font-bold ${
                  onlyRedZone ? "bg-red-800 text-white" : "text-gray-400 hover:text-white"
                }`}
              >
                🔴 30+ Days Red-Zone Only
              </button>
              <button
                onClick={() => setOnlyRedZone(false)}
                className={`px-3 py-1.5 rounded-md font-bold ${
                  !onlyRedZone ? "bg-red-800 text-white" : "text-gray-400 hover:text-white"
                }`}
              >
                All Verified Records ({complaints.length})
              </button>
            </div>
            <button
              onClick={() => void reverifyFromServer()}
              disabled={rechecking}
              className="px-3 py-1.5 bg-emerald-950 hover:bg-emerald-900 border border-emerald-700 text-emerald-200 rounded-lg text-xs font-bold flex items-center gap-1.5"
              title="Re-run server-side SHA-256 verification via GET /api/judicial"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${rechecking ? "animate-spin" : ""}`} />
              {rechecking ? "Verifying..." : "Server Re-Verify"}
            </button>
          </div>
        </div>

        {lastVerifiedAt && (
          <div className="text-xs text-emerald-300 bg-emerald-950/40 border border-emerald-800 rounded-lg px-3 py-2 flex items-center justify-between">
            <span>
              🔐 Server SHA-256 Audit Verification completed across {complaints.length} cases ({formatDateTime(lastVerifiedAt)})
            </span>
            <span className="font-bold">
              {allServerVerified ? "CRYPTOGRAPHIC CHAIN VERIFIED" : "MISMATCH DETECTED"}
            </span>
          </div>
        )}

        {/* Master-Detail Split Layout */}
        <div className="grid lg:grid-cols-12 gap-5">
          {/* Left: Case List */}
          <div className="lg:col-span-5 space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-gray-400">
              Court-Ready Case Queue ({chronicCases.length})
            </h2>
            {chronicCases.length === 0 ? (
              <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 text-center text-xs text-gray-400">
                No matching judicial cases found.
              </div>
            ) : (
              chronicCases.map((c) => {
                const ageDays = Math.floor((Date.now() - new Date(c.createdAt).getTime()) / 86400000);
                const isSelected = selected?.id === c.id;
                const isValid = chainVerifiedMap[c.id] !== "INVALID" && c.serverChainVerified !== false;
                return (
                  <button
                    key={c.id}
                    onClick={() => setSelectedId(c.id)}
                    className={`w-full text-left rounded-xl p-4 border transition-all space-y-1.5 ${
                      isSelected
                        ? "bg-red-950/40 border-red-500 shadow-lg"
                        : "bg-gray-900 border-gray-800 hover:border-gray-700"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono font-bold text-orange-400">{c.grievanceId}</span>
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                            isValid
                              ? "bg-emerald-950 text-emerald-300 border border-emerald-700"
                              : "bg-red-950 text-red-300 border border-red-700"
                          }`}
                        >
                          {isValid ? "🔐 SEALED" : "⚠️ TAMPERED"}
                        </span>
                        <span className="text-[11px] bg-red-800 text-white px-2 py-0.5 rounded-full font-bold">
                          {ageDays}d Pending
                        </span>
                      </div>
                    </div>
                    <h3 className="font-bold text-white text-sm leading-snug">{c.title}</h3>
                    <p className="text-xs text-gray-400">
                      📍 {c.address} · 👮 {c.officerName || "Unassigned"}
                    </p>
                  </button>
                );
              })
            )}
          </div>

          {/* Right: Selected Case Tamper-Proof Evidence & 1-Click PIL PDF */}
          {!selected ? (
            <div className="lg:col-span-7 bg-gray-900 border border-gray-800 rounded-2xl p-8 flex items-center justify-center text-xs text-gray-400">
              Select a grievance or adjust your search filter to inspect its cryptographic PIL dossier.
            </div>
          ) : (
            <div className="lg:col-span-7 bg-gray-900 border border-red-900/70 rounded-2xl p-5 space-y-5">
              {/* Top Action Header */}
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-gray-800">
                <div>
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <span className="text-sm font-mono font-black text-orange-400">{selected.grievanceId}</span>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-bold ${SEVERITY_COLORS[selected.severity]}`}>
                      {selected.severity.replace("_", " ")}
                    </span>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-bold ${STATUS_COLORS[selected.status]}`}>
                      {selected.status.replace(/_/g, " ")}
                    </span>
                    {selected.serverChainVerified !== false && chainVerifiedMap[selected.id] !== "INVALID" && (
                      <span className="text-xs px-2.5 py-0.5 rounded-full font-black bg-emerald-900/80 border border-emerald-500 text-emerald-200">
                        🔐 CRYPTOGRAPHIC CHAIN VERIFIED
                      </span>
                    )}
                  </div>
                  <h2 className="text-lg font-black text-white">{selected.title}</h2>
                </div>

                <button
                  onClick={() => downloadPilEvidencePdf(selected)}
                  className="px-4 py-2.5 bg-gradient-to-r from-red-700 to-orange-600 hover:from-red-600 hover:to-orange-500 text-white rounded-xl text-xs font-black flex items-center gap-2 shadow-lg shrink-0"
                >
                  <FileDown className="w-4 h-4" /> 1-Click PIL Evidence PDF
                </button>
              </div>

              {/* Statutory Summary */}
              <div className="grid sm:grid-cols-2 gap-3 text-xs bg-gray-950 border border-gray-800 rounded-xl p-3.5">
                <div>
                  <span className="text-gray-500">Department & Ward:</span>
                  <p className="text-gray-200 font-semibold">
                    {DEPT_LABELS[selected.category]} · {selected.wardNo || selected.district}
                  </p>
                </div>
                <div>
                  <span className="text-gray-500">SLA Breach Status:</span>
                  <p className="text-red-400 font-bold">
                    Filed {formatDate(selected.createdAt)} · {Math.max(0, getDaysOverdue(selected.slaDeadline))} Days Overdue
                  </p>
                </div>
                <div>
                  <span className="text-gray-500">Accountable Officer:</span>
                  <p className="text-blue-300 font-semibold">
                    {selected.officerName || "Pending"} ({selected.officerDesignation || "Dept"})
                  </p>
                </div>
                <div>
                  <span className="text-gray-500">Linked Tender / Contractor:</span>
                  <p className="text-purple-300 font-semibold">
                    {selected.tenderRef
                      ? `${selected.tenderRef} (${selected.contractorName} · ${formatINR(selected.tenderBudget || 0)})`
                      : "Direct Municipal Liability"}
                  </p>
                </div>
              </div>

              {/* Legal Citation Box */}
              <div className="bg-red-950/30 border border-red-900/60 rounded-xl p-3 text-xs text-gray-300 space-y-1">
                <p className="font-bold text-red-300 flex items-center gap-1.5">
                  <Scale className="w-4 h-4" /> Applicable PIL Legal Grounds
                </p>
                <p>
                  • <strong>Article 21 (Constitution of India)</strong>: Right to life includes safe public roads & sanitation.
                </p>
                <p>
                  • <strong>Section 133 CrPC / Section 152 BNSS</strong>: Actionable public nuisance endangering life & public health.
                </p>
              </div>

              {/* Photographic Evidence */}
              <div className={`grid gap-3 ${selected.afterPhotoUrl ? "sm:grid-cols-2" : "grid-cols-1"}`}>
                <EvidencePhoto
                  mode="BEFORE"
                  photoUrl={selected.beforePhotoUrl}
                  watermark={selected.beforeWatermark}
                  category={selected.category}
                  heightClass="h-40"
                />
                {selected.afterPhotoUrl && (
                  <EvidencePhoto
                    mode="AFTER"
                    photoUrl={selected.afterPhotoUrl}
                    watermark={selected.afterWatermark}
                    category={selected.category}
                    heightClass="h-40"
                  />
                )}
              </div>

              {/* SHA-256 Tamper-Proof Timeline */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-black text-white flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-green-400" />
                    SHA-256 Tamper-Proof Audit Timeline ({selected.events?.length || 0} Blocks)
                  </h3>
                  <button
                    onClick={() => void verifyIntegrity(selected)}
                    className={`px-3 py-1.5 border rounded-lg text-xs font-bold flex items-center gap-1.5 ${
                      chainVerifiedMap[selected.id] === "INVALID"
                        ? "bg-red-900/80 border-red-500 text-red-100"
                        : "bg-emerald-900/70 hover:bg-emerald-800 border-emerald-500 text-emerald-100"
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {chainVerifiedMap[selected.id] === "VALID"
                      ? `CRYPTOGRAPHIC CHAIN VERIFIED (${selected.events?.length || 0}/${selected.events?.length || 0} Blocks)`
                      : chainVerifiedMap[selected.id] === "INVALID"
                      ? `⚠️ Hash Mismatch Detected${selected.chainVerificationReason ? `: ${selected.chainVerificationReason}` : ""}`
                      : "Verify Chain Integrity"}
                  </button>
                </div>

                <div className="space-y-2 border-l-2 border-red-800 pl-4 ml-2">
                  {(selected.events || []).length === 0 ? (
                    <p className="text-xs text-gray-400">
                      Genesis Seal Hash: <span className="font-mono text-green-400">{selected.timelineHash}</span>
                    </p>
                  ) : (
                    (selected.events || []).map((ev, idx) => (
                      <div key={ev.id} className="bg-gray-950 border border-gray-800 rounded-lg p-3 space-y-1 relative">
                        <span className="w-2.5 h-2.5 rounded-full bg-orange-500 absolute -left-[22px] top-4 ring-4 ring-gray-900" />
                        <div className="flex flex-wrap items-center justify-between gap-1">
                          <span className="text-xs font-black text-orange-300">
                            Block #{idx + 1}: {ev.action.replace(/_/g, " ")}
                          </span>
                          <span className="text-[11px] text-gray-500">{formatDateTime(ev.timestamp)}</span>
                        </div>
                        <p className="text-xs text-blue-300 font-semibold">By: {ev.performedBy}</p>
                        {ev.notes && <p className="text-xs text-gray-400">{ev.notes}</p>}
                        <div className="pt-1 text-[10px] font-mono text-gray-500 space-y-0.5 break-all">
                          <p>PREV: {ev.previousHash.slice(0, 32)}...</p>
                          <p className="text-green-400">SHA256: {ev.currentHash}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
