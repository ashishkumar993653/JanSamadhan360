// Client-side internal case-summary PDF generator using jsPDF + jspdf-autotable
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { ComplaintDetail } from "@/lib/types";
import { formatDateTime, formatINR, getDaysOverdue } from "@/lib/utils";

export function downloadCaseSummaryPdf(c: ComplaintDetail) {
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
  doc.text("JANSAMADHAN 360 - CIVIC CASE SUMMARY", 14, 14);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(253, 186, 116);
  doc.text(
    "INTERNAL CIVIC CASE SUMMARY  |  DEMONSTRATION / REVIEW COPY",
    14,
    21
  );
  doc.setTextColor(203, 213, 225);
  doc.text(`Generated: ${formatDateTime(new Date())} IST   |   Grievance ID: ${c.grievanceId}`, 14, 27);

  doc.setTextColor(185, 28, 28);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.text("DEMO / INTERNAL SUMMARY — NOT A COURT FILING OR INDEPENDENTLY VERIFIED EVIDENCE", 14, 35);
  doc.setTextColor(15, 23, 42);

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
    head: [["Field", "Application Record (Verification Required)"]],
    body: [
      ["Grievance Reference ID", c.grievanceId],
      ["Issue Title", c.title],
      ["Detailed Description", c.description],
      ["Category & Severity", `${c.category}  |  ${c.severity}`],
      ["Status & Chronology", `${c.status} (${daysPending} Days Pending | ${daysOverdue} Days SLA Overdue)`],
      ["Geo-Location & Ward", `${c.address} (${c.wardNo || "N/A"}, ${c.district}) | LAT: ${c.latitude}, LON: ${c.longitude}`],
      ["Responsible Officer", c.officerName ? `${c.officerName} (${c.officerDesignation || "Govt Officer"}) | Score: ${c.officerScore ?? "N/A"}%` : "Unassigned"],
      ["Linked Tender & DLP", c.tenderRef ? `${c.tenderRef} - ${c.contractorName} (Budget: ${pdfCurrency(c.tenderBudget || 0)})` : "None"],
      ["Latest Audit Hash", c.timelineHash || "N/A"],
      ["Server Chain Verification", c.serverChainVerified === true ? "VERIFIED AT PAGE LOAD" : c.serverChainVerified === false ? "FAILED AT PAGE LOAD" : "NOT PROVIDED"],
    ],
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  y = (doc as any).lastAutoTable.finalY + 8;

  // Legal Provisions
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text("2. POTENTIALLY RELEVANT LEGAL REFERENCES (REVIEW REQUIRED)", 14, y);
  y += 5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  const legalLines = doc.splitTextToSize(
    "- Article 21, Constitution of India: may be relevant to cases involving life, health and public safety; applicability depends on facts and judicial interpretation.\n" +
    "- Section 133 CrPC / Section 152 BNSS: potentially relevant public-nuisance provisions; current law and applicability must be checked by qualified counsel.\n" +
    "- Contract-specific municipal / PWD defect-liability provisions: refer to the actual tender and applicable rules; this application does not determine legal liability.",
    182
  );
  doc.text(legalLines, 14, y);
  y += legalLines.length * 4.5 + 4;
  doc.setFont("helvetica", "italic");
  doc.setFontSize(7);
  doc.text("This section is informational, not legal advice. Verify all provisions before relying on them.", 14, y);
  y += 5;

  // Photographic Watermark Evidence
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text("3. CLIENT-SUBMITTED PHOTO / METADATA", 14, y);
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
    doc.text("Illustrative demo evidence record; not an independently authenticated photo.", 18, y + 7.5);
    y += 17;
  }

  // SHA-256 Audit-Chain Consistency Timeline
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text("4. SHA-256 AUDIT EVENT HISTORY (CHRONOLOGICAL)", 14, y);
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
  const chainStatus = c.serverChainVerified === true
    ? "SERVER CHECK: VERIFIED AT PAGE LOAD"
    : c.serverChainVerified === false
      ? "SERVER CHECK: FAILED AT PAGE LOAD"
      : "SERVER CHECK: NOT PROVIDED";
  doc.text(
    `INTERNAL SUMMARY | ${events.length} EVENTS | ${chainStatus} | NO EXTERNAL ANCHOR`,
    14,
    finalY
  );
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text("Legal references and factual claims must be reviewed by qualified officials / legal counsel before use.", 14, finalY + 5);

  doc.save(`Case_Summary_${c.grievanceId}.pdf`);
}
