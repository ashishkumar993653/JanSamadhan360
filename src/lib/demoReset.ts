// Reusable in-process demo data resetter for the Developer Control Panel
import { prisma } from "@/lib/prisma";
import { buildAuditHash, sha256 } from "@/lib/hash";
import { hashPassword } from "@/lib/auth";

function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

function addYears(date: Date, years: number): Date {
  const d = new Date(date);
  d.setFullYear(d.getFullYear() + years);
  return d;
}

export async function resetDemoDatabase() {
  await prisma.$transaction([
    prisma.complaintAuditLog.deleteMany(),
    prisma.complaint.deleteMany(),
    prisma.tender.deleteMany(),
    prisma.contractor.deleteMany(),
    prisma.officer.deleteMany(),
  ]);

  await prisma.officer.createMany({
    data: [
      {
        id: "off-001",
        name: "Rajesh Kumar Sharma",
        designation: "District Magistrate (IAS)",
        district: "Varanasi",
        department: "DISTRICT_ADMIN",
        mobile: "+91-9450123456",
        email: "dm.varanasi@up.gov.in",
        resolutionScore: 96.4,
        avgSlaDays: 1.8,
        activeCases: 12,
        totalResolved: 847,
      },
      {
        id: "off-002",
        name: "Er. Anand Mohan Srivastava",
        designation: "Executive Engineer (Roads)",
        district: "Varanasi",
        department: "PWD_ROADS",
        mobile: "+91-9415234567",
        email: "ee.pwd.vns@up.gov.in",
        resolutionScore: 88.5,
        avgSlaDays: 2.6,
        activeCases: 23,
        totalResolved: 512,
      },
      {
        id: "off-003",
        name: "Dr. Sunita Deshmukh",
        designation: "Municipal Commissioner",
        district: "Varanasi",
        department: "MUNICIPAL_SOLID_WASTE",
        mobile: "+91-9839012345",
        email: "mc.vnn@up.gov.in",
        resolutionScore: 91.2,
        avgSlaDays: 1.9,
        activeCases: 8,
        totalResolved: 634,
      },
      {
        id: "off-004",
        name: "Er. K. Ramaswamy",
        designation: "Chief Engineer, Jal Sansthan",
        district: "Varanasi",
        department: "WATER_SUPPLY_SEWERAGE",
        mobile: "+91-9532109876",
        email: "ce.jal.vns@up.gov.in",
        resolutionScore: 74.0,
        avgSlaDays: 5.2,
        activeCases: 41,
        totalResolved: 289,
      },
      {
        id: "off-005",
        name: "Pooja Meena",
        designation: "Additional District Magistrate (City)",
        district: "Varanasi",
        department: "URBAN_GRIEVANCE",
        mobile: "+91-9450678901",
        email: "adm.city.vns@up.gov.in",
        resolutionScore: 93.8,
        avgSlaDays: 2.1,
        activeCases: 5,
        totalResolved: 378,
      },
      {
        id: "off-006",
        name: "Er. Pradeep Kumar Gupta",
        designation: "Executive Engineer (Electricity)",
        district: "Varanasi",
        department: "ELECTRICITY_DISCOM",
        mobile: "+91-9415876543",
        email: "ee.discom.vns@pvvnl.org",
        resolutionScore: 82.3,
        avgSlaDays: 3.4,
        activeCases: 19,
        totalResolved: 445,
      },
    ],
  });

  await prisma.contractor.createMany({
    data: [
      {
        id: "con-001",
        companyName: "Ganga Infracon Projects Pvt. Ltd.",
        registrationNo: "UP-CON-2018-4421",
        ownerName: "Vikrant Somani",
        contactPhone: "+91-9820334455",
        performanceScore: 78.5,
        isBlacklisted: false,
      },
      {
        id: "con-002",
        companyName: "Purvanchal Urban Builders & Infra",
        registrationNo: "UP-CON-2015-2201",
        ownerName: "R. K. Yadav",
        contactPhone: "+91-9532445566",
        performanceScore: 85.2,
        isBlacklisted: false,
      },
      {
        id: "con-003",
        companyName: "Shrestha Engineering Associates",
        registrationNo: "UP-CON-2012-0893",
        ownerName: "Deepak Shrestha",
        contactPhone: "+91-9415112233",
        performanceScore: 31.0,
        isBlacklisted: true,
        blacklistReason:
          "Chronic DLP non-compliance: failed to repair 14 road defects within warranty period. Final Show-Cause Notice unanswered (Order No. PWD/VNS/BL/2025/114).",
      },
      {
        id: "con-004",
        companyName: "BharatBuild Construction Co.",
        registrationNo: "UP-CON-2020-6677",
        ownerName: "Amit Pandey",
        contactPhone: "+91-9839556677",
        performanceScore: 91.0,
        isBlacklisted: false,
      },
    ],
  });

  const t1Complete = new Date("2024-01-15");
  const t2Complete = new Date("2023-08-10");
  const t3Complete = new Date("2022-03-20");
  const t4Complete = new Date("2024-10-01");

  await prisma.tender.createMany({
    data: [
      {
        id: "ten-001",
        tenderId: "UP-PWD-VNS-2023-712",
        workName: "Four-lane Recarpeting & Bitumen Overlay — Sigra to Cantt Railway Station Road (3.2 km)",
        department: "PWD_ROADS",
        allocatedBudget: 8450000,
        contractorId: "con-001",
        startDate: new Date("2023-07-01"),
        completionDate: t1Complete,
        dlpYears: 3,
        dlpExpiryDate: addYears(t1Complete, 3),
        latitude: 25.3142,
        longitude: 82.9867,
        radiusMeters: 600,
        status: "DLP_ACTIVE",
      },
      {
        id: "ten-002",
        tenderId: "VNN-SW-2023-109",
        workName: "Storm Water Drainage & RCC Culvert Construction — Godowlia-Dashashwamedh Corridor",
        department: "WATER_SUPPLY_SEWERAGE",
        allocatedBudget: 3200000,
        contractorId: "con-002",
        startDate: new Date("2023-01-15"),
        completionDate: t2Complete,
        dlpYears: 5,
        dlpExpiryDate: addYears(t2Complete, 5),
        latitude: 25.3074,
        longitude: 83.0107,
        radiusMeters: 400,
        status: "DLP_ACTIVE",
      },
      {
        id: "ten-003",
        tenderId: "UP-PWD-VNS-2021-340",
        workName: "Widening & Interlocking Pavers — Rathyatra to Mahmoorganj Bypass",
        department: "PWD_ROADS",
        allocatedBudget: 1800000,
        contractorId: "con-003",
        startDate: new Date("2021-09-01"),
        completionDate: t3Complete,
        dlpYears: 3,
        dlpExpiryDate: addYears(t3Complete, 3),
        latitude: 25.321,
        longitude: 82.978,
        radiusMeters: 350,
        status: "DLP_EXPIRED",
      },
      {
        id: "ten-004",
        tenderId: "VNN-SWM-2024-55",
        workName: "Mechanised Sweeping & Solid Waste Collection — Manduadih & Bhelupur Wards",
        department: "MUNICIPAL_SOLID_WASTE",
        allocatedBudget: 2100000,
        contractorId: "con-004",
        startDate: new Date("2024-04-01"),
        completionDate: t4Complete,
        dlpYears: 1,
        dlpExpiryDate: addYears(t4Complete, 1),
        latitude: 25.289,
        longitude: 82.9625,
        radiusMeters: 800,
        status: "COMPLETED",
      },
    ],
  });

  const now = new Date();
  const h0 = sha256("genesis-jansamadhan360");

  await prisma.complaint.createMany({
    data: [
      {
        id: "cmp-001",
        grievanceId: "JS-2024-90412",
        title: "Dangerous Deep Pothole Outside Sigra Stadium Main Gate",
        description:
          "A very deep pothole (approx. 8 inches deep) has appeared on the newly laid road outside Sigra Stadium gate. Two-wheelers have already skidded. Road was relaid just last year under tender UP-PWD-VNS-2023-712.",
        category: "PWD_ROADS",
        severity: "HIGH",
        status: "CONTRACTOR_DLP_CLAIMED",
        latitude: 25.3148,
        longitude: 82.9871,
        address: "Near Sigra Stadium Gate, Sigra, Varanasi",
        wardNo: "Ward 42 - Sigra",
        district: "Varanasi",
        beforeWatermark: "LAT:25.3148 LON:82.9871 | 29-Nov-2024 09:14:33 IST | JS-2024-90412",
        createdAt: addDays(now, -2),
        slaDeadline: addDays(now, 1),
        upvotesCount: 87,
        officerId: "off-002",
        tenderId: "ten-001",
        contractorId: "con-001",
      },
      {
        id: "cmp-002",
        grievanceId: "JS-2024-78119",
        title: "Raw Sewage Overflow Into Residential Lane & School Path, Bhelupur",
        description:
          "Raw sewage has been overflowing from a broken manhole cover for over 34 days. The overflow runs directly onto the lane used by children going to Bhelupur Primary School. Multiple prior complaints ignored.",
        category: "WATER_SUPPLY_SEWERAGE",
        severity: "CRITICAL_HAZARD",
        status: "JUDICIAL_RED_ZONE",
        latitude: 25.3015,
        longitude: 83.0031,
        address: "Gali No. 7, Behind Bhelupur Post Office, Varanasi",
        wardNo: "Ward 61 - Bhelupur",
        district: "Varanasi",
        beforeWatermark: "LAT:25.3015 LON:83.0031 | 25-Oct-2024 11:02:48 IST | JS-2024-78119",
        createdAt: addDays(now, -34),
        slaDeadline: addDays(addDays(now, -34), 3),
        upvotesCount: 312,
        officerId: "off-004",
      },
      {
        id: "cmp-003",
        grievanceId: "JS-2024-88301",
        title: "Overflowing Garbage Dump Adjacent to Manduadih Sub-District Hospital",
        description:
          "A large open garbage dump has been overflowing for 5 days right next to the hospital entrance.",
        category: "MUNICIPAL_SOLID_WASTE",
        severity: "HIGH",
        status: "CITIZEN_VERIFIED",
        latitude: 25.289,
        longitude: 82.9625,
        address: "Outside Manduadih Sub-District Hospital, Varanasi",
        wardNo: "Ward 55 - Manduadih",
        district: "Varanasi",
        beforeWatermark: "LAT:25.2890 LON:82.9625 | 28-Nov-2024 07:30:00 IST | JS-2024-88301",
        afterPhotoUrl: "/uploads/after-cmp-003.jpg",
        afterWatermark: "LAT:25.2890 LON:82.9625 | 29-Nov-2024 01:15:00 IST | AFTER | JS-2024-88301",
        createdAt: addDays(now, -1),
        slaDeadline: addDays(now, 2),
        resolvedAt: now,
        upvotesCount: 142,
        officerId: "off-003",
      },
      {
        id: "cmp-004",
        grievanceId: "JS-2024-91003",
        title: "Dangling High-Voltage Wire Fallen on Road — Extreme Electrocution Risk",
        description:
          "A high-voltage electrical wire snapped and is dangling at head-height across Luxa Road near Godowlia.",
        category: "ELECTRICITY_DISCOM",
        severity: "CRITICAL_HAZARD",
        status: "IN_PROGRESS",
        latitude: 25.3074,
        longitude: 83.0098,
        address: "Luxa Road near Godowlia Chowk, Varanasi",
        wardNo: "Ward 89 - Godowlia",
        district: "Varanasi",
        beforeWatermark: "LAT:25.3074 LON:83.0098 | 28-Nov-2024 18:45:12 IST | JS-2024-91003",
        createdAt: addDays(now, -1),
        slaDeadline: addDays(now, 1),
        upvotesCount: 198,
        officerId: "off-006",
      },
      {
        id: "cmp-005",
        grievanceId: "JS-2024-85511",
        title: "Fresh Road Dug Up on Sigra Road — DLP Tender Already Active",
        description:
          "Civic workers are digging up and relaying the road on Sigra-Rathyatra stretch already covered by active DLP tender UP-PWD-VNS-2023-712. Suspected double billing.",
        category: "PWD_ROADS",
        severity: "MEDIUM",
        status: "ESCALATED_CM_COMMAND",
        latitude: 25.316,
        longitude: 82.985,
        address: "Sigra-Rathyatra Stretch, Near Maldahiya, Varanasi",
        wardNo: "Ward 42 - Sigra",
        district: "Varanasi",
        beforeWatermark: "LAT:25.3160 LON:82.9850 | 20-Nov-2024 10:11:00 IST | JS-2024-85511",
        createdAt: addDays(now, -9),
        slaDeadline: addDays(now, -6),
        upvotesCount: 203,
        isDoubleBilling: true,
        officerId: "off-002",
        tenderId: "ten-001",
        contractorId: "con-001",
      },
      {
        id: "cmp-006",
        grievanceId: "JS-2024-91234",
        title: "Open Manhole Without Cover on Busy Footpath Near Lanka BHU Gate",
        description:
          "An uncovered open manhole on the main footpath near BHU Lanka Gate with no barrier.",
        category: "WATER_SUPPLY_SEWERAGE",
        severity: "CRITICAL_HAZARD",
        status: "AI_TRIAGED",
        latitude: 25.2677,
        longitude: 82.9913,
        address: "Footpath outside BHU Lanka Gate, Varanasi",
        wardNo: "Ward 1 - Lanka",
        district: "Varanasi",
        beforeWatermark: "LAT:25.2677 LON:82.9913 | 29-Nov-2024 08:55:04 IST | JS-2024-91234",
        createdAt: addDays(now, -0.1),
        slaDeadline: addDays(now, 3),
        upvotesCount: 55,
      },
    ],
  });

  const buildChain = (
    complaintId: string,
    entries: Array<{ action: string; performedBy: string; notes?: string; timestamp: Date }>
  ) => {
    let prev = h0;
    const rows = entries.map((e) => {
      const currentHash = buildAuditHash(
        prev,
        e.timestamp,
        e.action,
        e.performedBy,
        e.notes ?? ""
      );
      const row = {
        complaintId,
        action: e.action,
        performedBy: e.performedBy,
        notes: e.notes,
        timestamp: e.timestamp,
        previousHash: prev,
        currentHash,
      };
      prev = currentHash;
      return row;
    });
    return { rows, finalHash: prev };
  };

  const chains = [
    buildChain("cmp-001", [
      { action: "CITIZEN_REPORTED", performedBy: "Citizen (Live Camera + GPS Verified)", notes: "Deep pothole outside Sigra Stadium captured via live camera with GPS watermark.", timestamp: addDays(now, -2) },
      { action: "GEMINI_AI_TRIAGED", performedBy: "Gemini 2.5 Flash AI", notes: "Classified as PWD_ROADS (HIGH). Assigned to Er. Anand Mohan Srivastava.", timestamp: new Date(addDays(now, -2).getTime() + 1000) },
      { action: "DLP_WARRANTY_MATCHED", performedBy: "JanSamadhan GIS DLP Engine", notes: "Geo-matched within 600m of active DLP Tender UP-PWD-VNS-2023-712.", timestamp: new Date(addDays(now, -2).getTime() + 2000) },
    ]),
    buildChain("cmp-002", [
      { action: "CITIZEN_REPORTED", performedBy: "Citizen (Prem Shankar Verma, Aadhaar-verified)", notes: "Photo + Voice report submitted via JanSamadhan app.", timestamp: addDays(now, -34) },
      { action: "GEMINI_AI_TRIAGED", performedBy: "Gemini 2.5 Flash AI", notes: "Category: Water Supply. Severity: CRITICAL_HAZARD.", timestamp: new Date(addDays(now, -34).getTime() + 1000) },
      { action: "ASSIGNED_TO_OFFICER", performedBy: "System Auto-Assignment", notes: "Assigned to Er. K. Ramaswamy, Chief Engineer, Jal Sansthan.", timestamp: addDays(now, -33) },
      { action: "SLA_BREACH_ALERT", performedBy: "JanSamadhan Automated SLA Engine", notes: "72-hour SLA breached.", timestamp: addDays(now, -31) },
      { action: "ESCALATED_TO_IAS", performedBy: "DM Rajesh Kumar Sharma (IAS)", notes: "15+ Days Critical Delay flag triggered.", timestamp: addDays(now, -19) },
      { action: "JUDICIAL_RED_ZONE_FLAGGED", performedBy: "JanSamadhan Judicial Portal Engine", notes: "30+ Days Chronic Case. PIL dossier auto-prepared.", timestamp: addDays(now, -4) },
    ]),
    buildChain("cmp-003", [
      { action: "CITIZEN_REPORTED", performedBy: "Citizen (Live Camera + GPS Verified)", notes: "Overflowing garbage dump reported near Manduadih Hospital.", timestamp: addDays(now, -1) },
      { action: "OFFICER_RESOLVED_WITH_PROOF", performedBy: "Dr. Sunita Deshmukh", notes: "Site cleared and disinfected.", timestamp: new Date(now.getTime() - 3600000) },
      { action: "CITIZEN_VERIFIED_RESOLUTION", performedBy: "Citizen Complainant", notes: "Citizen verified ground cleanup.", timestamp: now },
    ]),
    buildChain("cmp-004", [
      { action: "CITIZEN_REPORTED", performedBy: "Citizen (Live Camera + GPS Verified)", notes: "Dangling high-voltage wire reported on Luxa Road.", timestamp: addDays(now, -1) },
      { action: "WORK_STARTED_BY_OFFICER", performedBy: "Er. Pradeep Kumar Gupta", notes: "DISCOM isolation crew dispatched.", timestamp: new Date(addDays(now, -1).getTime() + 1800000) },
    ]),
    buildChain("cmp-005", [
      { action: "CITIZEN_REPORTED", performedBy: "Citizen (Live Camera + GPS Verified)", notes: "Road excavation observed on active DLP stretch UP-PWD-VNS-2023-712.", timestamp: addDays(now, -9) },
      { action: "DOUBLE_BILLING_GIS_ALERT", performedBy: "JanSamadhan Anti-Corruption GIS Radar", notes: "Overlapping tender activity detected inside active DLP zone.", timestamp: new Date(addDays(now, -9).getTime() + 2000) },
    ]),
    buildChain("cmp-006", [
      { action: "CITIZEN_REPORTED", performedBy: "Citizen (Live Camera + GPS Verified)", notes: "Uncovered manhole outside BHU Lanka Gate reported.", timestamp: addDays(now, -0.1) },
      { action: "GEMINI_AI_TRIAGED", performedBy: "Gemini 2.5 Flash AI", notes: "Classified as WATER_SUPPLY_SEWERAGE (CRITICAL_HAZARD).", timestamp: new Date(addDays(now, -0.1).getTime() + 1000) },
    ]),
  ];

  for (const chain of chains) {
    const cid = chain.rows[0].complaintId;
    await prisma.complaintAuditLog.createMany({ data: chain.rows });
    await prisma.complaint.update({
      where: { id: cid },
      data: { timelineHash: chain.finalHash },
    });
  }

  // Ensure default 5 demo users exist without touching custom DEVELOPER password
  const defaultDemoUsers = [
    { name: "Prem Shankar Verma", email: "citizen@jansamadhan.in", phone: "+91-9839111222", role: "CITIZEN", ward: "Ward 42 - Sigra", department: null },
    { name: "Er. Anand Mohan Srivastava", email: "officer@jansamadhan.in", phone: "+91-9415234567", role: "OFFICER", ward: null, department: "PWD_ROADS" },
    { name: "Vikrant Somani (Ganga Infracon)", email: "contractor@jansamadhan.in", phone: "+91-9820334455", role: "CONTRACTOR", ward: null, department: "PWD_ROADS" },
    { name: "Rajesh Kumar Sharma, IAS (Command)", email: "cm@jansamadhan.in", phone: "+91-9450123456", role: "CM_COMMAND", ward: null, department: "DISTRICT_ADMIN" },
    { name: "Justice A. K. Tiwari (PIL Bench)", email: "judicial@jansamadhan.in", phone: "+91-9415000100", role: "JUDICIAL", ward: null, department: "HIGH_COURT_PIL_CELL" },
  ];

  for (const u of defaultDemoUsers) {
    const passwordHash = hashPassword("Demo@1234");
    await prisma.user.upsert({
      where: { email: u.email },
      update: { name: u.name, phone: u.phone, role: u.role, ward: u.ward, department: u.department, passwordHash },
      create: { ...u, passwordHash },
    });
  }

  return { officers: 6, contractors: 4, tenders: 4, complaints: 6, demoUsers: 5 };
}
