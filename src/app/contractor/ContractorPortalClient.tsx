"use client";
import { useState } from "react";
import CameraCapture, { CaptureResult } from "@/components/common/CameraCapture";
import EvidencePhoto from "@/components/common/EvidencePhoto";
import { ContractorDetail, ComplaintDetail, DEPT_LABELS, STATUS_COLORS } from "@/lib/types";
import { formatDate, formatINR, getDaysOverdue, getDaysRemaining } from "@/lib/utils";
import { ShieldAlert, Wrench, Ban, CheckCircle, AlertTriangle, Camera } from "lucide-react";

interface Props {
  initialContractors: ContractorDetail[];
}

export default function ContractorPortalClient({ initialContractors }: Props) {
  const [contractors, setContractors] = useState<ContractorDetail[]>(initialContractors);
  const [selectedId, setSelectedId] = useState<string>(initialContractors[0]?.id ?? "");

  const [repairCase, setRepairCase] = useState<ComplaintDetail | null>(null);
  const [afterCapture, setAfterCapture] = useState<CaptureResult | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const contractor = contractors.find((c) => c.id === selectedId) || contractors[0];
  if (!contractor) return null;

  const dlpAlerts = contractor.complaints.filter(
    (c) => c.status !== "CITIZEN_VERIFIED"
  );
  const hasDoubleBillingFlag = contractor.complaints.some((c) => c.isDoubleBilling);

  const handleSubmitDlpRepair = async () => {
    if (!repairCase || !afterCapture) return;
    setSubmitting(true);
    setErrorBanner(null);
    try {
      const res = await fetch(`/api/complaints/${repairCase.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          intent: "CONTRACTOR_REPAIR",
          afterPhotoUrl: afterCapture.photoDataUrl,
          afterWatermark: afterCapture.watermarkText,
          performedBy: contractor.companyName,
        }),
      });
      if (res.ok) {
        setBanner(
          `✅ Free DLP Repair Proof submitted for ${repairCase.grievanceId} (₹0 Govt Cost). Pending Citizen Verification.`
        );
        setRepairCase(null);
        setAfterCapture(null);
        const refRes = await fetch("/api/contractors");
        if (refRes.ok) {
          const updated = await refRes.json();
          setContractors(
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            updated.map((con: any) => ({
              ...con,
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              tenders: con.tenders.map((t: any) => ({
                ...t,
                contractorName: con.companyName,
                ownerName: con.ownerName,
                isBlacklisted: con.isBlacklisted,
              })),
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              complaints: con.complaints.map((c: any) => ({
                ...c,
                contractorName: con.companyName,
                tenderRef: c.tender?.tenderId ?? null,
                officerName: c.officer?.name ?? null,
              })),
            }))
          );
        }
      } else {
        const err = await res.json().catch(() => ({}));
        setErrorBanner(err.error || "Failed to submit DLP repair proof.");
      }
    } catch {
      setErrorBanner("Network error while submitting DLP repair proof.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-950 pb-12">
      {/* Header */}
      <div className="bg-gradient-to-r from-gray-900 via-amber-950 to-gray-900 border-b border-amber-900 px-4 py-5">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-black text-white">
              🏗️ <span className="text-amber-400">Contractor</span> Portal
            </h1>
            <p className="text-xs text-gray-400 mt-0.5">
              Active Tenders · Automatic ₹0 Free-Repair (DLP Warranty) Alerts · Blacklist Risk Monitor
            </p>
          </div>

          <select
            aria-label="Select Contractor"
            value={contractor.id}
            onChange={(e) => setSelectedId(e.target.value)}
            className="bg-gray-900 border border-amber-700 rounded-lg px-3 py-2 text-xs font-semibold text-white"
          >
            {contractors.map((c) => (
              <option key={c.id} value={c.id}>
                {c.isBlacklisted ? "🚫 [BLACKLISTED] " : "🏗️ "}
                {c.companyName}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 pt-5 space-y-5">
        {/* Contractor Profile + Score Card */}
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg font-black text-white">{contractor.companyName}</h2>
              {contractor.isBlacklisted ? (
                <span className="bg-red-700 text-white text-xs px-2.5 py-0.5 rounded-full font-bold">
                  🚫 BLACKLISTED
                </span>
              ) : (
                <span className="bg-green-800 text-green-200 text-xs px-2.5 py-0.5 rounded-full font-bold">
                  ✅ REGISTERED VENDOR
                </span>
              )}
            </div>
            <p className="text-xs text-gray-400 mt-1">
              Reg No: <span className="font-mono text-gray-300">{contractor.registrationNo}</span> · Director:{" "}
              {contractor.ownerName} · 📞 {contractor.contactPhone}
            </p>
          </div>

          <div className="flex items-center gap-5 text-center">
            <div>
              <p className="text-xs text-gray-500">Performance</p>
              <p
                className={`text-2xl font-black ${
                  contractor.performanceScore >= 80
                    ? "text-green-400"
                    : contractor.performanceScore >= 50
                    ? "text-amber-400"
                    : "text-red-500"
                }`}
              >
                {contractor.performanceScore}%
              </p>
            </div>
            <div>
              <p className="text-xs text-gray-500">DLP Alerts</p>
              <p className="text-2xl font-black text-purple-400">{dlpAlerts.length}</p>
            </div>
          </div>
        </div>

        {/* Blacklist Warning / Show Cause Banner */}
        {(contractor.isBlacklisted || hasDoubleBillingFlag || contractor.performanceScore < 80) && (
          <div
            className={`rounded-xl p-4 border space-y-1.5 ${
              contractor.isBlacklisted
                ? "bg-red-950 border-red-600 text-red-100"
                : "bg-amber-950/70 border-amber-600 text-amber-100"
            }`}
          >
            <div className="flex items-center gap-2 font-black text-sm">
              {contractor.isBlacklisted ? <Ban className="w-5 h-5 text-red-400" /> : <AlertTriangle className="w-5 h-5 text-amber-400" />}
              {contractor.isBlacklisted
                ? "DEBARMENT / BLACKLIST ORDER ACTIVE — BANNED FROM ALL UP GOVT TENDERS"
                : "SHOW-CAUSE & BLACKLIST WARNING: IMMEDIATE DLP COMPLIANCE REQUIRED"}
            </div>
            <p className="text-xs leading-relaxed opacity-90">
              {contractor.blacklistReason ||
                (hasDoubleBillingFlag
                  ? "⚠️ Double-billing investigation active & pending DLP repairs detected! Failure to complete free DLP defect repair within 72h will trigger Security Deposit forfeiture and automatic Blacklisting."
                  : "Performance score dropped below 80% threshold. Next missed DLP SLA automatically escalates to DM Blacklist Show-Cause Notice.")}
            </p>
          </div>
        )}

        {banner && (
          <div className="bg-green-950 border border-green-700 text-green-200 px-4 py-3 rounded-xl text-sm font-semibold">
            {banner}
          </div>
        )}
        {errorBanner && (
          <div className="bg-red-950 border border-red-700 text-red-200 px-4 py-3 rounded-xl text-sm font-semibold">
            ⚠️ {errorBanner}
          </div>
        )}

        {/* Automatic Free-Repair (DLP Warranty) Alerts */}
        <div className="space-y-3">
          <h3 className="text-base font-black text-white flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-purple-400" />
            Automatic Free-Repair (DLP Warranty) Alerts ({dlpAlerts.length})
          </h3>

          {dlpAlerts.length === 0 ? (
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 text-center text-sm text-gray-400">
              ✅ No pending DLP warranty defect alerts for this contractor.
            </div>
          ) : (
            dlpAlerts.map((c) => {
              const overdue = getDaysOverdue(c.slaDeadline);
              const hoursLeft = Math.max(0, Math.ceil((new Date(c.slaDeadline).getTime() - Date.now()) / 3600000));
              return (
                <div
                  key={c.id}
                  className={`bg-gray-900 border rounded-xl p-4 space-y-3 ${
                    c.isDoubleBilling ? "border-red-600" : "border-purple-700"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-mono font-bold text-orange-400">{c.grievanceId}</span>
                      <span className="bg-purple-800 text-purple-100 text-xs px-2.5 py-0.5 rounded-full font-bold">
                        🛡️ FREE DLP REPAIR (₹0 GOVT COST)
                      </span>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-bold ${STATUS_COLORS[c.status]}`}>
                        {c.status.replace(/_/g, " ")}
                      </span>
                      {c.isDoubleBilling && (
                        <span className="bg-red-700 text-white text-xs px-2 py-0.5 rounded-full font-bold">
                          🚨 PAYMENT FROZEN (DOUBLE BILLING)
                        </span>
                      )}
                    </div>
                    <span className={`text-xs font-bold ${overdue > 0 ? "text-red-400" : "text-amber-300"}`}>
                      {c.status === "RESOLVED_PENDING_VERIFICATION"
                        ? "✅ Proof Submitted"
                        : overdue > 0
                        ? `🚨 ${overdue}d Overdue`
                        : `⏱️ ${hoursLeft}h left in SLA`}
                    </span>
                  </div>

                  <div>
                    <h4 className="font-bold text-white text-sm">{c.title}</h4>
                    <p className="text-xs text-gray-400 mt-1">{c.description}</p>
                    <p className="text-xs text-purple-300 mt-1.5 font-semibold">
                      📋 Linked Active Tender: {c.tenderRef || "Verified DLP Zone"} · 📍 {c.address}
                    </p>
                  </div>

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

                  {c.status === "RESOLVED_PENDING_VERIFICATION" ? (
                    <p className="text-xs text-teal-400 font-semibold">
                      ⏳ Free DLP repair proof submitted — awaiting Citizen verification sign-off.
                    </p>
                  ) : (
                    <button
                      onClick={() => {
                        setRepairCase(c);
                        setAfterCapture(null);
                      }}
                      className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-lg text-xs font-bold flex items-center gap-2"
                    >
                      <Camera className="w-4 h-4" /> Submit Free DLP Repair Proof (Live Camera)
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Active Tenders & Warranty Registry */}
        <div className="space-y-3">
          <h3 className="text-base font-black text-white flex items-center gap-2">
            <Wrench className="w-5 h-5 text-amber-400" />
            Contracted Tenders & DLP Liability Windows ({contractor.tenders.length})
          </h3>

          <div className="grid gap-4 sm:grid-cols-2">
            {contractor.tenders.map((t) => {
              const daysLeft = getDaysRemaining(t.dlpExpiryDate);
              return (
                <div key={t.id} className="bg-gray-900 border border-gray-800 rounded-xl p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono font-bold text-orange-400">{t.tenderId}</span>
                    <span
                      className={`text-xs px-2 py-0.5 rounded font-bold ${
                        daysLeft > 0
                          ? "bg-green-900 text-green-300"
                          : "bg-gray-800 text-gray-400"
                      }`}
                    >
                      {daysLeft > 0 ? `🛡️ DLP Active (${daysLeft}d left)` : "DLP Expired"}
                    </span>
                  </div>
                  <h4 className="font-bold text-white text-sm">{t.workName}</h4>
                  <div className="grid grid-cols-2 gap-1 text-xs text-gray-400 pt-1">
                    <span>{DEPT_LABELS[t.department] || t.department}</span>
                    <span className="text-right font-bold text-white">{formatINR(t.allocatedBudget)}</span>
                    <span>Completed: {formatDate(t.completionDate)}</span>
                    <span className="text-right">DLP Expiry: {formatDate(t.dlpExpiryDate)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Live Repair Proof Modal */}
      {repairCase && (
        <div className="fixed inset-0 z-[10000] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-gray-950 border border-purple-700 rounded-2xl max-w-xl w-full p-5 space-y-4 my-auto">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-mono text-purple-400">{repairCase.grievanceId} · FREE DLP REPAIR</p>
                <h2 className="text-lg font-black text-white">Submit On-Site DLP Repair Proof</h2>
              </div>
              <button onClick={() => setRepairCase(null)} className="text-gray-400 hover:text-white text-xl">
                ×
              </button>
            </div>

            <CameraCapture
              mode="AFTER"
              expectedLat={repairCase.latitude}
              expectedLon={repairCase.longitude}
              onCapture={(res) => setAfterCapture(res)}
              label="Live Camera Proof of Repaired Defect (Gallery Blocked)"
            />

            <div className="flex gap-2">
              <button
                disabled={!afterCapture || submitting}
                onClick={handleSubmitDlpRepair}
                className={`flex-1 py-2.5 rounded-xl font-bold text-sm flex items-center justify-center gap-2 ${
                  !afterCapture || submitting
                    ? "bg-gray-800 text-gray-500 cursor-not-allowed"
                    : "bg-purple-600 hover:bg-purple-500 text-white"
                }`}
              >
                <CheckCircle className="w-4 h-4" />
                {submitting ? "Submitting..." : "Confirm Free DLP Repair Completed"}
              </button>
              <button
                onClick={() => setRepairCase(null)}
                className="px-4 py-2.5 bg-gray-800 text-gray-300 rounded-xl text-sm"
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
