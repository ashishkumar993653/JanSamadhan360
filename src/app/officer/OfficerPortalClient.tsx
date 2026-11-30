"use client";
import { useEffect, useState } from "react";
import CameraCapture, { CaptureResult } from "@/components/common/CameraCapture";
import EvidencePhoto from "@/components/common/EvidencePhoto";
import {
  ComplaintDetail,
  OfficerSummary,
  DEPT_LABELS,
  SEVERITY_COLORS,
  STATUS_COLORS,
} from "@/lib/types";
import { formatDate, slaBadgeColor } from "@/lib/utils";
import { Clock, Award, Camera, CheckCircle, Play, AlertOctagon } from "lucide-react";

interface Props {
  initialOfficers: OfficerSummary[];
  initialComplaints: ComplaintDetail[];
}

function LiveSlaTimer({ deadline, resolved }: { deadline: string; resolved: boolean }) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  if (resolved) {
    return (
      <span className="text-xs px-2.5 py-1 rounded-full bg-green-700 text-white font-bold">
        ✅ SLA Completed
      </span>
    );
  }

  if (now === null) {
    return (
      <span className="text-xs px-2.5 py-1 rounded-full font-mono font-bold bg-gray-800 text-gray-300 flex items-center gap-1">
        <Clock className="w-3.5 h-3.5" /> SLA Syncing...
      </span>
    );
  }

  const diffMs = new Date(deadline).getTime() - now;
  const isOverdue = diffMs < 0;
  const absSec = Math.floor(Math.abs(diffMs) / 1000);
  const days = Math.floor(absSec / 86400);
  const hrs = Math.floor((absSec % 86400) / 3600);
  const mins = Math.floor((absSec % 3600) / 60);
  const secs = absSec % 60;

  return (
    <span className={`text-xs px-2.5 py-1 rounded-full font-mono font-bold flex items-center gap-1 ${slaBadgeColor(deadline, false)}`}>
      <Clock className="w-3.5 h-3.5" />
      {isOverdue
        ? `OVERDUE: ${days}d ${hrs}h ${mins}m`
        : `${days}d ${hrs}h ${mins}m ${secs}s left`}
    </span>
  );
}

export default function OfficerPortalClient({ initialOfficers, initialComplaints }: Props) {
  const [tab, setTab] = useState<"queue" | "scorecard">("queue");
  const [selectedOfficerId, setSelectedOfficerId] = useState<string>("ALL");
  const [officers, setOfficers] = useState<OfficerSummary[]>(initialOfficers);
  const [complaints, setComplaints] = useState<ComplaintDetail[]>(initialComplaints);

  // Live Camera Resolution modal state
  const [resolvingCase, setResolvingCase] = useState<ComplaintDetail | null>(null);
  const [afterCapture, setAfterCapture] = useState<CaptureResult | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const activeOfficer = officers.find((o) => o.id === selectedOfficerId);

  const visibleComplaints = complaints.filter((c) => {
    if (selectedOfficerId === "ALL" || activeOfficer?.department === "DISTRICT_ADMIN") return true;
    return c.officerId === selectedOfficerId || !c.officerId;
  });

  const refreshAll = async () => {
    const [cRes, oRes] = await Promise.all([
      fetch("/api/complaints?full=true"),
      fetch("/api/officers"),
    ]);
    if (cRes.ok) setComplaints(await cRes.json());
    if (oRes.ok) setOfficers(await oRes.json());
  };

  const handleStartWork = async (c: ComplaintDetail) => {
    setErrorBanner(null);
    const res = await fetch(`/api/complaints/${c.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        intent: "OFFICER_START_WORK",
        officerId: activeOfficer?.id,
        performedBy: activeOfficer?.name || c.officerName || "Assigned Officer",
      }),
    });
    if (res.ok) {
      setBanner(`🛠️ Work started on ${c.grievanceId}. Citizen notified.`);
      await refreshAll();
    } else {
      const err = await res.json().catch(() => ({}));
      setErrorBanner(err.error || "Failed to update grievance status.");
    }
  };

  const handleSubmitAfterProof = async () => {
    if (!resolvingCase || !afterCapture) return;
    setSubmitting(true);
    setErrorBanner(null);
    try {
      const res = await fetch(`/api/complaints/${resolvingCase.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          intent: "OFFICER_RESOLVE",
          officerId: activeOfficer?.id,
          afterPhotoUrl: afterCapture.photoDataUrl,
          afterWatermark: afterCapture.watermarkText,
          performedBy: activeOfficer?.name || resolvingCase.officerName || "Field Officer",
        }),
      });
      if (res.ok) {
        setBanner(
          `✅ Live 'After' photo submitted for ${resolvingCase.grievanceId}! Waiting for Citizen Verification.`
        );
        setResolvingCase(null);
        setAfterCapture(null);
        await refreshAll();
      } else {
        const err = await res.json().catch(() => ({}));
        setErrorBanner(err.error || "Failed to submit 'After' proof.");
      }
    } catch {
      setErrorBanner("Network error while submitting proof.");
    } finally {
      setSubmitting(false);
    }
  };

  const avgDistrictScore = (
    officers.reduce((acc, o) => acc + o.resolutionScore, 0) / (officers.length || 1)
  ).toFixed(1);

  return (
    <div className="min-h-screen bg-gray-950 pb-12">
      {/* Header */}
      <div className="bg-gradient-to-r from-gray-900 via-indigo-950 to-gray-900 border-b border-indigo-900 px-4 py-5">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-black text-white">
              👮 <span className="text-indigo-400">Officer & IAS</span> Portal
            </h1>
            <p className="text-xs text-gray-400 mt-0.5">
              Live SLA Countdown · Mandatory On-Site &apos;After&apos; Camera Proof · DM District Scorecard
            </p>
          </div>

          <select
            aria-label="Act as Officer"
            value={selectedOfficerId}
            onChange={(e) => setSelectedOfficerId(e.target.value)}
            className="bg-gray-900 border border-indigo-700 rounded-lg px-3 py-2 text-xs font-semibold text-white"
          >
            <option value="ALL">🏛️ DM / IAS View (All District Cases)</option>
            {officers.map((o) => (
              <option key={o.id} value={o.id}>
                👮 {o.name} — {o.designation}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 pt-4 space-y-5">
        {/* Tabs */}
        <div className="flex gap-2 bg-gray-900 p-1 rounded-xl w-fit">
          <button
            onClick={() => setTab("queue")}
            className={`px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-2 ${
              tab === "queue" ? "bg-indigo-600 text-white" : "text-gray-400 hover:text-white"
            }`}
          >
            <Clock className="w-4 h-4" /> Pending SLA Queue ({visibleComplaints.filter((c) => c.status !== "CITIZEN_VERIFIED").length})
          </button>
          <button
            onClick={() => setTab("scorecard")}
            className={`px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-2 ${
              tab === "scorecard" ? "bg-indigo-600 text-white" : "text-gray-400 hover:text-white"
            }`}
          >
            <Award className="w-4 h-4" /> IAS District Scorecard
          </button>
        </div>

        {banner && (
          <div className="bg-indigo-950 border border-indigo-600 text-indigo-200 px-4 py-3 rounded-xl text-sm font-semibold">
            {banner}
          </div>
        )}
        {errorBanner && (
          <div className="bg-red-950 border border-red-600 text-red-200 px-4 py-3 rounded-xl text-sm font-semibold">
            ⚠️ {errorBanner}
          </div>
        )}

        {/* ── PENDING SLA QUEUE ───────────────────────────────────────── */}
        {tab === "queue" && (
          <div className="space-y-4">
            {visibleComplaints.map((c) => {
              const isClosed = c.status === "CITIZEN_VERIFIED";
              const isPendingVerify = c.status === "RESOLVED_PENDING_VERIFICATION";

              return (
                <div
                  key={c.id}
                  className={`bg-gray-900 border rounded-xl p-4 space-y-3 ${
                    c.status === "JUDICIAL_RED_ZONE"
                      ? "border-red-700"
                      : c.status === "REOPENED_REJECTED"
                      ? "border-orange-600"
                      : "border-gray-800"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-mono font-bold text-orange-400">{c.grievanceId}</span>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-bold ${SEVERITY_COLORS[c.severity]}`}>
                        {c.severity.replace("_", " ")}
                      </span>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-bold ${STATUS_COLORS[c.status]}`}>
                        {c.status.replace(/_/g, " ")}
                      </span>
                    </div>
                    <LiveSlaTimer deadline={c.slaDeadline} resolved={isClosed || isPendingVerify} />
                  </div>

                  <div>
                    <h3 className="font-bold text-white text-base">{c.title}</h3>
                    <p className="text-xs text-gray-400 mt-1">{c.description}</p>
                    <div className="flex flex-wrap gap-3 text-xs text-gray-500 mt-2">
                      <span>📍 {c.address}</span>
                      <span>{DEPT_LABELS[c.category]}</span>
                      <span>📅 Filed: {formatDate(c.createdAt)}</span>
                      {c.officerName && <span className="text-indigo-400">👮 {c.officerName}</span>}
                      {c.tenderRef && <span className="text-purple-400">🛡️ DLP: {c.tenderRef}</span>}
                    </div>
                  </div>

                  {/* Evidence preview */}
                  <div className={`grid gap-3 ${c.afterPhotoUrl ? "sm:grid-cols-2" : "sm:grid-cols-1"}`}>
                    <EvidencePhoto
                      mode="BEFORE"
                      photoUrl={c.beforePhotoUrl}
                      watermark={c.beforeWatermark}
                      category={c.category}
                      heightClass="h-36"
                    />
                    {c.afterPhotoUrl && (
                      <EvidencePhoto
                        mode="AFTER"
                        photoUrl={c.afterPhotoUrl}
                        watermark={c.afterWatermark}
                        category={c.category}
                        heightClass="h-36"
                      />
                    )}
                  </div>

                  {/* Action Buttons */}
                  {!isClosed && !isPendingVerify && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {c.status !== "IN_PROGRESS" && (
                        <button
                          onClick={() => handleStartWork(c)}
                          className="px-4 py-2 bg-yellow-600 hover:bg-yellow-500 text-black font-bold rounded-lg text-xs flex items-center gap-1.5"
                        >
                          <Play className="w-3.5 h-3.5" /> Dispatch Team (Mark In Progress)
                        </button>
                      )}

                      <button
                        onClick={() => {
                          setResolvingCase(c);
                          setAfterCapture(null);
                        }}
                        className="px-4 py-2 bg-green-600 hover:bg-green-500 text-white font-bold rounded-lg text-xs flex items-center gap-1.5 shadow"
                      >
                        <Camera className="w-4 h-4" /> Capture Live &apos;After&apos; Photo to Resolve
                      </button>
                    </div>
                  )}

                  {isPendingVerify && (
                    <p className="text-xs text-teal-400 font-semibold">
                      ⏳ Live &apos;After&apos; photo submitted — awaiting Citizen verification (switch to Citizen Portal to test Verify/Reject!).
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* ── IAS DISTRICT SCORECARD ──────────────────────────────────── */}
        {tab === "scorecard" && (
          <div className="space-y-4">
            {/* IAS KPI Summary */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 text-center">
                <p className="text-xs text-gray-400">District Resolution Avg</p>
                <p className="text-2xl font-black text-green-400 mt-1">{avgDistrictScore}%</p>
              </div>
              <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 text-center">
                <p className="text-xs text-gray-400">Total Resolved (FY)</p>
                <p className="text-2xl font-black text-blue-400 mt-1">
                  {officers.reduce((a, o) => a + o.totalResolved, 0).toLocaleString("en-IN")}
                </p>
              </div>
              <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 text-center">
                <p className="text-xs text-gray-400">Active Pending Cases</p>
                <p className="text-2xl font-black text-orange-400 mt-1">
                  {officers.reduce((a, o) => a + o.activeCases, 0)}
                </p>
              </div>
              <div className="bg-gray-900 border border-red-900 rounded-xl p-4 text-center">
                <p className="text-xs text-gray-400">SLA Lagging Depts</p>
                <p className="text-2xl font-black text-red-500 mt-1">
                  {officers.filter((o) => o.resolutionScore < 80).length}
                </p>
              </div>
            </div>

            {/* Officer Scorecard Table */}
            <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-gray-800 flex items-center justify-between">
                <h2 className="font-bold text-white text-sm">
                  🏛️ Varanasi District IAS Administrative Scorecard
                </h2>
                <span className="text-xs text-gray-400">DM: Rajesh Kumar Sharma, IAS</span>
              </div>
              <div className="divide-y divide-gray-800">
                {officers.map((o, idx) => {
                  const lagging = o.resolutionScore < 80;
                  return (
                    <div key={o.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="w-7 h-7 rounded-full bg-gray-800 text-xs font-black flex items-center justify-center text-orange-400">
                          #{idx + 1}
                        </span>
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="font-bold text-white text-sm">{o.name}</p>
                            {lagging && (
                              <span className="bg-red-900 text-red-200 border border-red-700 text-[10px] px-2 py-0.5 rounded-full font-bold flex items-center gap-1">
                                <AlertOctagon className="w-3 h-3" /> SLA LAGGING
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-gray-400">
                            {o.designation} · {DEPT_LABELS[o.department] || o.department}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-4 text-xs">
                        <div className="text-right">
                          <p className="text-gray-500">Avg SLA</p>
                          <p className={`font-bold ${o.avgSlaDays <= 3 ? "text-green-400" : "text-red-400"}`}>
                            {o.avgSlaDays} Days
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-gray-500">Active / Done</p>
                          <p className="font-bold text-gray-200">
                            {o.activeCases} / {o.totalResolved}
                          </p>
                        </div>
                        <div className="w-28">
                          <div className="flex justify-between mb-1">
                            <span className="text-gray-500">Score</span>
                            <span className={`font-black ${lagging ? "text-red-400" : "text-green-400"}`}>
                              {o.resolutionScore}%
                            </span>
                          </div>
                          <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${lagging ? "bg-red-500" : "bg-green-500"}`}
                              style={{ width: `${o.resolutionScore}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ── LIVE 'AFTER' CAMERA RESOLUTION MODAL ──────────────────────── */}
      {resolvingCase && (
        <div className="fixed inset-0 z-[10000] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-gray-950 border border-indigo-700 rounded-2xl max-w-xl w-full p-5 space-y-4 my-auto">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-mono text-orange-400">{resolvingCase.grievanceId}</p>
                <h2 className="text-lg font-black text-white">
                  Mandatory On-Site &apos;After&apos; Photo Verification
                </h2>
                <p className="text-xs text-gray-400">
                  Target coordinates: {resolvingCase.latitude.toFixed(4)}, {resolvingCase.longitude.toFixed(4)}
                </p>
              </div>
              <button
                onClick={() => setResolvingCase(null)}
                className="text-gray-400 hover:text-white text-xl leading-none"
              >
                ×
              </button>
            </div>

            <CameraCapture
              mode="AFTER"
              expectedLat={resolvingCase.latitude}
              expectedLon={resolvingCase.longitude}
              onCapture={(res) => setAfterCapture(res)}
              label="Capture Live 'After' Repair Proof (Gallery Upload Blocked)"
            />

            <div className="flex gap-2">
              <button
                disabled={!afterCapture || submitting}
                onClick={handleSubmitAfterProof}
                className={`flex-1 py-2.5 rounded-xl font-bold text-sm flex items-center justify-center gap-2 ${
                  !afterCapture || submitting
                    ? "bg-gray-800 text-gray-500 cursor-not-allowed"
                    : "bg-green-600 hover:bg-green-500 text-white"
                }`}
              >
                <CheckCircle className="w-4 h-4" />
                {submitting ? "Sealing SHA-256 Proof..." : "Submit 'After' Proof & Send to Citizen"}
              </button>
              <button
                onClick={() => setResolvingCase(null)}
                className="px-4 py-2.5 bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-xl text-sm"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
