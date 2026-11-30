"use client";
import { useState } from "react";
import CameraCapture, { CaptureResult } from "@/components/common/CameraCapture";
import AudioRecorder from "@/components/common/AudioRecorder";
import EvidencePhoto from "@/components/common/EvidencePhoto";
import {
  ComplaintDetail,
  DEPT_LABELS,
  REPORT_CATEGORIES,
  SEVERITY_COLORS,
  STATUS_COLORS,
} from "@/lib/types";
import { formatDate, getDaysOverdue } from "@/lib/utils";
import {
  Sparkles,
  CheckCircle2,
  XCircle,
  Send,
  ShieldCheck,
  AlertTriangle,
  Camera,
  ListChecks,
} from "lucide-react";

interface Props {
  initialComplaints: ComplaintDetail[];
}

export default function CitizenPortalClient({ initialComplaints }: Props) {
  const [tab, setTab] = useState<"report" | "my-cases">("report");
  const [complaints, setComplaints] = useState<ComplaintDetail[]>(initialComplaints);

  // Report Form state
  const [capture, setCapture] = useState<CaptureResult | null>(null);
  const [voiceText, setVoiceText] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("PWD_ROADS");
  const [customProblemType, setCustomProblemType] = useState("");
  const [severity, setSeverity] = useState("HIGH");
  const [address, setAddress] = useState("Near Sigra Stadium Gate, Sigra, Varanasi");
  const [wardNo, setWardNo] = useState("Ward 42 - Sigra");

  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<{
    estimatedCost?: string;
    confidence?: number;
    aiPowered?: boolean;
  } | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitBanner, setSubmitBanner] = useState<{
    grievanceId: string;
    officer: string;
    dlpTender?: string | null;
    contractor?: string | null;
    hash: string;
  } | null>(null);

  // Reject Modal state
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const runGeminiTriage = async (imgData?: string, transcript?: string) => {
    const imageToSend = imgData || capture?.photoDataUrl;
    if (!imageToSend) return;

    setAiLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/ai/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: imageToSend,
          mimeType: "image/jpeg",
          voiceText: transcript ?? voiceText,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setCategory(data.category);
        setSeverity(data.severity);
        setTitle(data.title);
        setDescription(data.description);
        setAiResult({
          estimatedCost: data.estimatedCost,
          confidence: data.confidence,
          aiPowered: data.aiPowered,
        });
      } else {
        setErrorMsg(data.error || "AI analysis could not be completed.");
      }
    } catch {
      setErrorMsg("Network error while analyzing image.");
    } finally {
      setAiLoading(false);
    }
  };

  const handleCapture = (res: CaptureResult) => {
    setCapture(res);
    // Auto-run Gemini AI triage immediately on live camera capture
    runGeminiTriage(res.photoDataUrl, voiceText);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!capture) return;
    setSubmitting(true);
    setSubmitBanner(null);
    setErrorMsg(null);

    try {
      const baseDescription =
        description || voiceText || "Submitted with live GPS camera proof.";
      const fullDescription =
        category === "OTHER_PROBLEM" && customProblemType.trim()
          ? `[Other Problem: ${customProblemType.trim()}] ${baseDescription}`
          : baseDescription;

      const res = await fetch("/api/complaints", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title || "Civic Infrastructure Problem",
          description: fullDescription,
          category,
          severity,
          latitude: capture.latitude,
          longitude: capture.longitude,
          address,
          wardNo,
          district: "Varanasi",
          beforePhotoUrl: capture.photoDataUrl,
          beforeWatermark: capture.watermarkText,
          voiceTranscript: voiceText || null,
        }),
      });

      const created = await res.json();
      if (!res.ok) {
        setErrorMsg(created.error || "Failed to submit grievance. Please try again.");
        return;
      }
      setSubmitBanner({
        grievanceId: created.grievanceId,
        officer: created.assignedOfficerName || "District Admin",
        dlpTender: created.matchedTenderId,
        contractor: created.matchedContractorName,
        hash: created.timelineHash,
      });
      // Refresh list
      const listRes = await fetch("/api/complaints?full=true");
      if (listRes.ok) {
        setComplaints(await listRes.json());
      }
      // Reset form
      setCapture(null);
      setTitle("");
      setDescription("");
      setCustomProblemType("");
      setVoiceText("");
      setAiResult(null);
    } catch {
      setErrorMsg("Network error while submitting grievance.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerify = async (id: string) => {
    setErrorMsg(null);
    const res = await fetch(`/api/complaints/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ intent: "CITIZEN_VERIFY" }),
    });
    if (res.ok) {
      setActionMsg("✅ Resolution Verified & Closed! Officer resolution score updated.");
      const listRes = await fetch("/api/complaints?full=true");
      if (listRes.ok) setComplaints(await listRes.json());
    } else {
      const err = await res.json().catch(() => ({}));
      setErrorMsg(err.error || "Failed to verify resolution.");
    }
  };

  const handleReject = async (id: string) => {
    setErrorMsg(null);
    const res = await fetch(`/api/complaints/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        intent: "CITIZEN_REJECT",
        rejectionReason: rejectReason || "Work not completed properly on ground.",
      }),
    });
    if (res.ok) {
      setRejectingId(null);
      setRejectReason("");
      setActionMsg("❌ Resolution Rejected & Reopened! Officer SLA score penalized.");
      const listRes = await fetch("/api/complaints?full=true");
      if (listRes.ok) setComplaints(await listRes.json());
    } else {
      const err = await res.json().catch(() => ({}));
      setErrorMsg(err.error || "Failed to reject resolution.");
    }
  };

  const pendingVerificationCount = complaints.filter(
    (c) => c.status === "RESOLVED_PENDING_VERIFICATION"
  ).length;

  return (
    <div className="min-h-screen bg-gray-950 pb-12">
      {/* Header */}
      <div className="bg-gradient-to-r from-gray-900 via-blue-950 to-gray-900 border-b border-blue-900 px-4 py-5">
        <div className="max-w-4xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-black text-white">
              👤 <span className="text-blue-400">Citizen</span> Portal
            </h1>
            <p className="text-xs text-gray-400 mt-0.5">
              Live Camera Only · Auto GPS + IST Watermark · Gemini AI Triage · Citizen Sign-Off
            </p>
          </div>
          <div className="flex gap-2">
            <span className="bg-blue-900/60 border border-blue-700 text-blue-200 text-xs px-3 py-1 rounded-full font-semibold">
              🔒 Anti-Fraud Verified
            </span>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="max-w-4xl mx-auto px-4 pt-4">
        <div className="flex gap-2 bg-gray-900 p-1 rounded-xl mb-5 w-full sm:w-fit">
          <button
            onClick={() => setTab("report")}
            className={`flex-1 sm:flex-initial px-4 py-2 rounded-lg text-sm font-bold flex items-center justify-center gap-2 transition ${
              tab === "report" ? "bg-blue-600 text-white shadow" : "text-gray-400 hover:text-white"
            }`}
          >
            <Camera className="w-4 h-4" /> Report Issue
          </button>
          <button
            onClick={() => setTab("my-cases")}
            className={`flex-1 sm:flex-initial px-4 py-2 rounded-lg text-sm font-bold flex items-center justify-center gap-2 transition ${
              tab === "my-cases" ? "bg-blue-600 text-white shadow" : "text-gray-400 hover:text-white"
            }`}
          >
            <ListChecks className="w-4 h-4" /> My Grievances & Verify
            {pendingVerificationCount > 0 && (
              <span className="bg-teal-500 text-white text-xs px-2 py-0.5 rounded-full animate-pulse">
                {pendingVerificationCount} Verify
              </span>
            )}
          </button>
        </div>

        {/* ── REPORT TAB ───────────────────────────────────────────────── */}
        {tab === "report" && (
          <form onSubmit={handleSubmit} className="space-y-4">
            {errorMsg && (
              <div className="bg-red-950/80 border border-red-600 text-red-200 rounded-xl px-4 py-3 text-sm font-semibold">
                ⚠️ {errorMsg}
              </div>
            )}
            {submitBanner && (
              <div className="bg-green-950/80 border border-green-600 rounded-xl p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-green-300 font-black text-base flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5" /> Grievance Filed: {submitBanner.grievanceId}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setTab("my-cases")}
                    className="text-xs bg-green-700 hover:bg-green-600 text-white px-3 py-1 rounded-lg font-bold"
                  >
                    Track Status →
                  </button>
                </div>
                <p className="text-xs text-gray-300">
                  👮 Assigned Officer: <strong>{submitBanner.officer}</strong>
                </p>
                {submitBanner.dlpTender && (
                  <p className="text-xs bg-purple-950 border border-purple-700 text-purple-200 px-3 py-2 rounded-lg font-semibold">
                    🛡️ AUTO-DLP WARRANTY MATCHED: Road falls under Tender{" "}
                    <strong>{submitBanner.dlpTender}</strong>! Mandatory ₹0 Free-Repair liability
                    assigned to <strong>{submitBanner.contractor}</strong>.
                  </p>
                )}
                <p className="text-[11px] font-mono text-gray-400 break-all">
                  🔐 SHA-256 Block Hash: {submitBanner.hash}
                </p>
              </div>
            )}

            {/* Step 1: Live Camera ONLY */}
            <div>
              <h2 className="text-sm font-bold text-gray-300 mb-2 flex items-center gap-2">
                <span className="bg-blue-600 text-white w-5 h-5 rounded-full text-xs flex items-center justify-center font-black">
                  1
                </span>
                Capture Live Geo-Tagged Photo / Video
              </h2>
              <CameraCapture mode="BEFORE" onCapture={handleCapture} />
            </div>

            {/* Step 2: Voice-to-Text */}
            <div>
              <h2 className="text-sm font-bold text-gray-300 mb-2 flex items-center gap-2">
                <span className="bg-blue-600 text-white w-5 h-5 rounded-full text-xs flex items-center justify-center font-black">
                  2
                </span>
                Speak or Add Voice Grievance (Hindi / English)
              </h2>
              <AudioRecorder
                currentText={voiceText}
                onTranscript={(txt) => {
                  const prevVoice = voiceText;
                  setVoiceText(txt);
                  if (!description || description === prevVoice) {
                    setDescription(txt);
                  }
                }}
              />
              {voiceText && (
                <p className="mt-2 text-xs text-indigo-300 bg-indigo-950/50 border border-indigo-800 rounded-lg px-3 py-2">
                  🗣️ Transcript: &ldquo;{voiceText}&rdquo;
                </p>
              )}
            </div>

            {/* Step 3: Gemini AI Triage & Details */}
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-gray-200 flex items-center gap-2">
                  <span className="bg-blue-600 text-white w-5 h-5 rounded-full text-xs flex items-center justify-center font-black">
                    3
                  </span>
                  Gemini AI Auto-Classification & Details
                </h2>
                <button
                  type="button"
                  disabled={!capture || aiLoading}
                  onClick={() => runGeminiTriage()}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 ${
                    !capture
                      ? "bg-gray-800 text-gray-500 cursor-not-allowed"
                      : "bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 text-white shadow"
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {aiLoading ? "Analyzing Image..." : "✨ Analyze with Gemini AI"}
                </button>
              </div>

              {aiResult && (
                <div className="bg-purple-950/40 border border-purple-700/70 rounded-lg p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-purple-200 font-semibold">
                    🤖 {aiResult.aiPowered ? "Gemini Flash Vision" : "Smart Civic AI Fallback"} · Confidence:{" "}
                    {Math.round((aiResult.confidence ?? 0.9) * 100)}%
                  </span>
                  <span className="text-orange-300 font-mono font-bold">
                    Est. Repair Cost: {aiResult.estimatedCost}
                  </span>
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="bg-red-950/60 border border-red-700 text-red-200 rounded-lg px-3 py-2 text-xs font-semibold"
                >
                  ⚠️ {errorMsg}
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-gray-400 mb-1">Department Category (AI Detected)</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white"
                  >
                    {REPORT_CATEGORIES.map((k) => (
                      <option key={k} value={k}>
                        {DEPT_LABELS[k]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-gray-400 mb-1">Severity Level (AI Detected)</label>
                  <select
                    value={severity}
                    onChange={(e) => setSeverity(e.target.value)}
                    className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white"
                  >
                    <option value="LOW">🟢 LOW</option>
                    <option value="MEDIUM">🟡 MEDIUM</option>
                    <option value="HIGH">🟠 HIGH</option>
                    <option value="CRITICAL_HAZARD">🔴 CRITICAL HAZARD (24h SLA)</option>
                  </select>
                </div>
              </div>

              {category === "OTHER_PROBLEM" && (
                <div className="bg-blue-950/40 border border-blue-800 rounded-lg p-3">
                  <label className="block text-xs font-semibold text-blue-300 mb-1">
                    📌 Specify Other Problem Type
                  </label>
                  <input
                    required
                    value={customProblemType}
                    onChange={(e) => setCustomProblemType(e.target.value)}
                    placeholder="e.g., Broken Traffic Signal, Illegal Encroachment, Stray Animal Hazard, Fallen Tree..."
                    className="w-full bg-gray-900 border border-blue-700 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-500"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs text-gray-400 mb-1">Grievance Title</label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Deep Pothole Outside Sigra Stadium Main Gate"
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white"
                />
              </div>

              <div>
                <label className="block text-xs text-gray-400 mb-1">Description</label>
                <textarea
                  required
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe the civic hazard, duration, and impact..."
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-gray-400 mb-1">Exact Landmark / Address</label>
                  <input
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-400 mb-1">Ward</label>
                  <input
                    value={wardNo}
                    onChange={(e) => setWardNo(e.target.value)}
                    className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={!capture || submitting}
              className={`w-full py-3.5 rounded-xl font-black text-base flex items-center justify-center gap-2 transition shadow-xl ${
                !capture || submitting
                  ? "bg-gray-800 text-gray-500 cursor-not-allowed"
                  : "bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-400 hover:to-amber-400 text-white"
              }`}
            >
              <Send className="w-5 h-5" />
              {submitting
                ? "Submitting & Checking DLP Warranty..."
                : capture
                ? "Submit Tamper-Proof Grievance"
                : "Capture Live Photo Above to Enable Submit"}
            </button>
          </form>
        )}

        {/* ── MY GRIEVANCES & VERIFICATION TAB ─────────────────────────── */}
        {tab === "my-cases" && (
          <div className="space-y-4">
            {actionMsg && (
              <div className="bg-gray-900 border border-blue-700 text-blue-200 px-4 py-3 rounded-xl text-sm font-semibold">
                {actionMsg}
              </div>
            )}
            {errorMsg && (
              <div className="bg-red-950/80 border border-red-600 text-red-200 px-4 py-3 rounded-xl text-sm font-semibold">
                ⚠️ {errorMsg}
              </div>
            )}

            {complaints.map((c) => {
              const overdue = getDaysOverdue(c.slaDeadline);
              const needsVerify = c.status === "RESOLVED_PENDING_VERIFICATION";

              return (
                <div
                  key={c.id}
                  className={`bg-gray-900 border rounded-xl p-4 space-y-3 ${
                    needsVerify
                      ? "border-teal-500 shadow-lg shadow-teal-950/40"
                      : "border-gray-800"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-mono font-bold text-orange-400">
                        {c.grievanceId}
                      </span>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-bold ${SEVERITY_COLORS[c.severity]}`}>
                        {c.severity.replace("_", " ")}
                      </span>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-bold ${STATUS_COLORS[c.status]}`}>
                        {c.status.replace(/_/g, " ")}
                      </span>
                    </div>
                    <span className="text-xs text-gray-400">📅 {formatDate(c.createdAt)}</span>
                  </div>

                  <div>
                    <h3 className="font-bold text-white text-base">{c.title}</h3>
                    <p className="text-xs text-gray-400 mt-1">{c.description}</p>
                  </div>

                  <div className="flex flex-wrap gap-3 text-xs text-gray-400">
                    <span>📍 {c.address}</span>
                    <span>{DEPT_LABELS[c.category]}</span>
                    {c.officerName && <span className="text-blue-400">👮 {c.officerName}</span>}
                    {c.tenderRef && (
                      <span className="text-purple-400 font-semibold">
                        🛡️ DLP: {c.tenderRef} ({c.contractorName})
                      </span>
                    )}
                    {!c.resolvedAt && overdue > 0 && (
                      <span className="text-red-400 font-bold">🚨 {overdue}d Overdue</span>
                    )}
                  </div>

                  {/* Before & After Photos */}
                  <div className={`grid gap-3 ${c.afterPhotoUrl ? "sm:grid-cols-2" : "grid-cols-1"}`}>
                    <EvidencePhoto
                      mode="BEFORE"
                      photoUrl={c.beforePhotoUrl}
                      watermark={c.beforeWatermark}
                      category={c.category}
                      heightClass="h-40"
                    />
                    {c.afterPhotoUrl && (
                      <EvidencePhoto
                        mode="AFTER"
                        photoUrl={c.afterPhotoUrl}
                        watermark={c.afterWatermark}
                        category={c.category}
                        heightClass="h-40"
                      />
                    )}
                  </div>

                  {/* Citizen Verification Actions */}
                  {needsVerify && (
                    <div className="bg-teal-950/60 border border-teal-700 rounded-xl p-3 space-y-3">
                      <p className="text-xs text-teal-200 font-bold flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4" /> Officer submitted live &apos;After&apos; proof!
                        Verify if work is actually completed on ground:
                      </p>

                      {rejectingId === c.id ? (
                        <div className="space-y-2">
                          <input
                            value={rejectReason}
                            onChange={(e) => setRejectReason(e.target.value)}
                            placeholder="Explain why repair is unsatisfactory..."
                            className="w-full bg-gray-900 border border-red-700 rounded-lg px-3 py-2 text-xs text-white"
                          />
                          <div className="flex gap-2">
                            <button
                              onClick={() => handleReject(c.id)}
                              className="flex-1 py-2 bg-red-600 hover:bg-red-500 text-white rounded-lg text-xs font-bold"
                            >
                              Confirm Reject & Reopen
                            </button>
                            <button
                              onClick={() => setRejectingId(null)}
                              className="px-3 py-2 bg-gray-800 text-gray-300 rounded-lg text-xs"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleVerify(c.id)}
                            className="flex-1 py-2 bg-green-600 hover:bg-green-500 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1.5"
                          >
                            <CheckCircle2 className="w-4 h-4" /> Verify & Close Issue
                          </button>
                          <button
                            onClick={() => setRejectingId(c.id)}
                            className="flex-1 py-2 bg-red-700 hover:bg-red-600 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1.5"
                          >
                            <XCircle className="w-4 h-4" /> Reject & Reopen
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {c.status === "REOPENED_REJECTED" && c.rejectionReason && (
                    <div className="bg-red-950/60 border border-red-800 rounded-lg px-3 py-2 text-xs text-red-300 flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>Citizen Rejected: {c.rejectionReason}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
