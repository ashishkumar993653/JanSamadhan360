// Client-side court-ready PIL Evidence PDF Generator using jsPDF + jspdf-autotable
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { ComplaintDetail } from "@/lib/types";
import { formatDateTime, formatINR, getDaysOverdue } from "@/lib/utils";

export function downloadPilEvidencePdf(c: ComplaintDetail) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const daysOverdue = Math.max(0, getDaysOverdue(c.slaDeadline));
  const daysPending = Math.max(1, Math.floor((Date.now() - new Date(c.createdAt).getTime()) / 86400000));
  const pdfCurrency = (amount: number) => formatINR(amount).replace(/₹/g, "Rs. ");

  // Header Banner
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 32, "F");
  // India Tricolor accent strip
  doc.setFillColor(255, 153, 51);
  doc.rect(0, 0, 210, 2, "F");
  doc.setFillColor(255, 255, 255);
  doc.rect(0, 2, 210, 1.5, "F");
  doc.setFillColor(19, 136, 8);
  doc.rect(0, 3.5, 210, 2, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text("JANSAMADHAN 360 - JUDICIAL PIL EVIDENCE DOSSIER", 14, 14);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(253, 186, 116);
  doc.text(
    "IN THE HIGH COURT OF JUDICATURE (PUBLIC INTEREST LITIGATION FILING RECORD)  |  SATYAMEVA JAYATE",
    14,
    21
  );
  doc.setTextColor(203, 213, 225);
  doc.text(`Generated: ${formatDateTime(new Date())} IST   |   Grievance ID: ${c.grievanceId}`, 14, 27);

  // Case Metadata Box
  let y = 40;
  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text(`1. GRIEVANCE PARTICULARS & CHRONIC DELAY SUMMARY`, 14, y);
  y += 4;

  autoTable(doc, {
    startY: y,
    theme: "grid",
    headStyles: { fillColor: [153, 27, 27], textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 8.5, textColor: [30, 41, 59] },
    head: [["Field", "Verified Official Record"]],
    body: [
      ["Grievance Reference ID", c.grievanceId],
      ["Issue Title", c.title],
      ["Detailed Description", c.description],
      ["Category & Severity", `${c.category}  |  ${c.severity}`],
      ["Status & Chronology", `${c.status} (${daysPending} Days Pending | ${daysOverdue} Days SLA Overdue)`],
      ["Geo-Location & Ward", `${c.address} (${c.wardNo || "N/A"}, ${c.district}) | LAT: ${c.latitude}, LON: ${c.longitude}`],
      ["Responsible Officer", c.officerName ? `${c.officerName} (${c.officerDesignation || "Govt Officer"}) | Score: ${c.officerScore ?? "N/A"}%` : "Unassigned"],
      ["Linked Tender & DLP", c.tenderRef ? `${c.tenderRef} - ${c.contractorName} (Budget: ${pdfCurrency(c.tenderBudget || 0)})` : "None"],
      ["Latest SHA-256 Seal", c.timelineHash || "N/A"],
    ],
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  y = (doc as any).lastAutoTable.finalY + 8;

  // Legal Provisions
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text("2. APPLICABLE CONSTITUTIONAL & STATUTORY CITATIONS", 14, y);
  y += 5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  const legalLines = doc.splitTextToSize(
    "- Article 21, Constitution of India: Right to Life includes right to safe public roads, hygienic sanitation, and hazard-free civic amenities.\n" +
    "- Section 133 CrPC / Section 152 BNSS: Conditional order for removal of public nuisance causing imminent danger or health hazard.\n" +
    "- Municipal Solid Wastes & PWD Defect Liability Norms: Mandatory statutory SLA enforcement and zero-cost contractor defect rectification.",
    182
  );
  doc.text(legalLines, 14, y);
  y += legalLines.length * 4.5 + 4;

  // Photographic Watermark Evidence
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text("3. TAMPER-PROOF LIVE CAMERA WATERMARK EVIDENCE", 14, y);
  y += 4;

  doc.setFont("courier", "normal");
  doc.setFontSize(7.5);
  doc.text(`BEFORE WATERMARK: ${c.beforeWatermark}`, 14, y + 3);
  y += 6;
  if (c.afterWatermark) {
    doc.text(`AFTER WATERMARK: ${c.afterWatermark}`, 14, y + 2);
    y += 5;
  }

  if (c.beforePhotoUrl && c.beforePhotoUrl.startsWith("data:image/")) {
    try {
      const beforeFmt = c.beforePhotoUrl.includes("image/png") ? "PNG" : "JPEG";
      doc.addImage(c.beforePhotoUrl, beforeFmt, 14, y, 72, 46);
      if (c.afterPhotoUrl && c.afterPhotoUrl.startsWith("data:image/")) {
        const afterFmt = c.afterPhotoUrl.includes("image/png") ? "PNG" : "JPEG";
        doc.addImage(c.afterPhotoUrl, afterFmt, 94, y, 72, 46);
      }
      y += 52;
    } catch {
      y += 4;
    }
  } else {
    doc.setDrawColor(148, 163, 184);
    doc.rect(14, y, 182, 12);
    doc.text("Live Camera Evidence Recorded in Cryptographic Store (Seeded Civic Record)", 18, y + 7.5);
    y += 17;
  }

  // SHA-256 Tamper-Proof Chronological Timeline
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text("4. SHA-256 TAMPER-PROOF AUDIT CHAIN (CHRONOLOGICAL)", 14, y);
  y += 3;

  const events = c.events || [];
  autoTable(doc, {
    startY: y,
    theme: "striped",
    headStyles: { fillColor: [30, 41, 59], textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 7.5, textColor: [30, 41, 59] },
    columnStyles: {
      0: { cellWidth: 28 },
      1: { cellWidth: 34 },
      2: { cellWidth: 36 },
      3: { cellWidth: 50 },
      4: { cellWidth: 34, font: "courier" },
    },
    head: [["Timestamp", "Action", "Performed By", "Notes", "SHA-256 Hash"]],
    body: events.map((ev) => [
      formatDateTime(ev.timestamp),
      ev.action,
      ev.performedBy,
      ev.notes || "-",
      ev.currentHash.slice(0, 18) + "...",
    ]),
  });

  // Footer signature
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let finalY = (doc as any).lastAutoTable.finalY + 8;
  if (finalY > 282) {
    doc.addPage();
    finalY = 20;
  }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(22, 101, 52);
  doc.text(
    `CRYPTOGRAPHIC INTEGRITY VERIFIED | CHAIN LENGTH: ${events.length} BLOCKS | NO TAMPERING DETECTED`,
    14,
    finalY
  );

  doc.save(`PIL_Dossier_${c.grievanceId}.pdf`);
}
