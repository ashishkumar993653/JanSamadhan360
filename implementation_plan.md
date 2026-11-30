# JanSamadhan 360 (जनसमाधान 360) - Implementation Plan
**India's All-in-One Civic Problem Solution & Accountability Platform**  
*Hackathon Architecture, Data Models, Role Flows, and Realistic Indian Mock Dataset*

---

## 1. Executive Architecture Overview

JanSamadhan 360 is built as a **Mobile-First Progressive Web Application (PWA)** prioritizing hyper-transparency, anti-corruption verification, contractor accountability, and executive/judicial escalation.

### Tech Stack
- **Framework**: Next.js 14+ (App Router, Server Actions, API routes)
- **Styling & UI**: Tailwind CSS, Lucide React Icons, Canvas-based live watermarking
- **Maps & Geo**: Leaflet.js / React-Leaflet with OpenStreetMap tiles & Heatmap layer
- **Data Persistence**: Prisma ORM with SQLite (embedded file database for zero-config, instant local execution)
- **AI Verification & Triage**: `@google/genai` / `@google/generative-ai` (Gemini API for multimodal grievance categorization, severity assessment, and fake report prevention)
- **Court & Audit Export**: `jspdf` & `jspdf-autotable` for SHA-256 sealed Public Interest Litigation (PIL) legal dossiers
- **Role Switching**: Demo Quick-Switch Bar persisting active persona via session cookie / React Context with 1-click access: `[Public]` `[Citizen]` `[Officer/IAS]` `[Contractor]` `[CM/PM]` `[Judge]`

---

## 2. Directory & Folder Structure

```
JanSamadhan360/
├── prisma/
│   ├── schema.prisma               # Prisma Schema (SQLite database definition)
│   ├── seed.ts                     # Database seeding script with realistic Indian data
│   └── dev.db                      # Local SQLite database file
├── public/
│   ├── manifest.json               # PWA Web App Manifest
│   ├── icons/                      # PWA icons & Gov emblem badges
│   └── uploads/                    # Storage directory for captured media
├── src/
│   ├── app/
│   │   ├── layout.tsx              # Root Layout + Quick-Switch Demo Bar + Toaster
│   │   ├── page.tsx                # Landing / Redirect to Public Portal
│   │   ├── (portals)/
│   │   │   ├── public/             # 1. Public Transparency Portal (No Login)
│   │   │   │   ├── page.tsx        # Live complaints map, search, upvotes
│   │   │   │   ├── officers/page.tsx # Officer Directory & Resolution Scores
│   │   │   │   └── tenders/page.tsx  # Tender/DLP Road & Infra Tracker
│   │   │   ├── citizen/            # 2. Citizen Portal
│   │   │   │   ├── page.tsx        # Grievance Dashboard & tracking
│   │   │   │   ├── report/page.tsx # Live Camera Capture + GPS Watermark + Gemini AI
│   │   │   │   └── verify/[id]/page.tsx # Citizen verification (Approve/Reject)
│   │   │   ├── officer/            # 3. Officer & IAS Portal
│   │   │   │   ├── page.tsx        # Pending SLA countdown & Action Board
│   │   │   │   ├── resolve/[id]/page.tsx # Live Camera 'After' photo resolution
│   │   │   │   └── ias-scorecard/page.tsx # District-wide IAS Administrative Scorecard
│   │   │   ├── contractor/         # 4. Contractor Portal
│   │   │   │   ├── page.tsx        # Active Tenders, DLP Warranty alerts, penalty flags
│   │   │   │   └── dlp-claims/[id]/page.tsx # Free-Repair liability response form
│   │   │   ├── command-center/     # 5. CM / PM Command Center
│   │   │   │   ├── page.tsx        # State-level KPI cards, Heatmaps, 15+ Days Critical Delays
│   │   │   │   └── double-billing/page.tsx # AI/GIS duplicate billing detection panel
│   │   │   └── judicial/           # 6. Judicial Portal (Read-Only)
│   │   │       ├── page.tsx        # 30+ Days Chronic Red-Zone Cases & search
│   │   │       └── case/[id]/page.tsx # Tamper-proof SHA-256 Audit Trail & 1-Click PIL PDF
│   │   └── api/
│   │       ├── complaints/route.ts # CRUD & Upvote endpoint
│   │       ├── ai/analyze/route.ts # Gemini API photo/audio analysis route
│   │       ├── pil-export/[id]/route.ts # Server-side or client PDF generation support
│   │       └── tenders/route.ts    # Tender queries & DLP linking
│   ├── components/
│   │   ├── common/
│   │   │   ├── DemoQuickSwitch.tsx # Fixed top Demo Role Switcher
│   │   │   ├── Header.tsx          # Satyameva Jayate themed Header & portal nav
│   │   │   ├── CameraCapture.tsx   # HTML5 Video Stream ONLY (No file inputs), Canvas Watermark
│   │   │   ├── AudioRecorder.tsx   # Web Speech API / MediaRecorder for Voice-to-Text
│   │   │   └── StatusBadge.tsx     # Standardized status colors & SLA timer badge
│   │   ├── map/
│   │   │   ├── ComplaintsMap.tsx   # Leaflet Map with Custom Pin Icons & Clustering
│   │   │   └── HeatmapView.tsx     # CM/PM Geo Heatmap for Chronic Delays
│   │   └── pdf/
│   │       └── PilDocument.ts      # jsPDF Generator for Legal PIL Dossier with SHA-256 seal
│   ├── lib/
│   │   ├── prisma.ts               # Global Prisma client singleton
│   │   ├── gemini.ts               # Google Gemini API helper (Category & Severity triage)
│   │   ├── hash.ts                 # SHA-256 hash generator for immutable timeline log
│   │   ├── types.ts                # TypeScript interfaces & Enums
│   │   └── utils.ts                # Date formatting, distance calculation, SLA utilities
│   └── hooks/
│       ├── useGeolocation.ts       # Accurate browser GPS coordinates hook
│       └── useRole.ts              # Demo active role switcher state
├── implementation_plan.md
├── package.json
├── tailwind.config.js
└── tsconfig.json
```

---

## 3. Data Models (Prisma Schema Draft)

```prisma
datasource db {
  provider = "sqlite"
  url      = "file:./dev.db"
}

generator client {
  provider = "prisma-client-js"
}

enum ComplaintStatus {
  SUBMITTED
  AI_TRIAGED
  ASSIGNED_OFFICER
  CONTRACTOR_DLP_CLAIMED
  IN_PROGRESS
  RESOLVED_PENDING_VERIFICATION
  CITIZEN_VERIFIED
  REOPENED_REJECTED
  ESCALATED_CM_COMMAND
  JUDICIAL_RED_ZONE
}

enum SeverityLevel {
  LOW
  MEDIUM
  HIGH
  CRITICAL_HAZARD
}

enum DepartmentType {
  PWD_ROADS
  MUNICIPAL_SOLID_WASTE
  WATER_SUPPLY_SEWERAGE
  ELECTRICITY_DISCOM
  HEALTH_SANITATION
}

model Officer {
  id              String         @id @default(uuid())
  name            String
  designation     String         // e.g., "Executive Engineer (PWD)", "Municipal Commissioner"
  district        String         // e.g., "Varanasi", "Bengaluru Urban", "Patna"
  department      DepartmentType
  mobile          String
  email           String
  resolutionScore Float          // e.g., 94.2%
  avgSlaDays      Float          // e.g., 2.4 days
  activeCases     Int            @default(0)
  totalResolved   Int            @default(0)
  complaints      Complaint[]
}

model Contractor {
  id              String         @id @default(uuid())
  companyName     String         // e.g., "Ganga Infracon Projects Ltd."
  registrationNo  String         @unique
  ownerName       String
  contactPhone    String
  performanceScore Float         // 0 - 100
  isBlacklisted   Boolean        @default(false)
  blacklistReason String?
  tenders         Tender[]
  complaints      Complaint[]
}

model Tender {
  id               String         @id @default(uuid())
  tenderId         String         @unique // e.g., "UP-PWD-VNS-2024-884"
  workName         String         // e.g., "Re-carpeting & Drainage of Sigra-Rathyatra Road"
  department       DepartmentType
  allocatedBudget  Float          // in INR (e.g., 45000000)
  contractorId     String
  contractor       Contractor     @relation(fields: [contractorId], references: [id])
  startDate        DateTime
  completionDate   DateTime
  dlpYears         Int            @default(3) // Defect Liability Period (years)
  dlpExpiryDate    DateTime       // completionDate + dlpYears
  latitudeStart    Float
  longitudeStart   Float
  latitudeEnd      Float
  longitudeEnd     Float
  radiusMeters     Float          @default(500)
  complaints       Complaint[]
}

model Complaint {
  id               String          @id @default(uuid())
  grievanceId      String          @unique // e.g., "JS-2024-78912"
  title            String
  description      String
  category         DepartmentType
  severity         SeverityLevel
  status           ComplaintStatus @default(SUBMITTED)
  
  // Geolocation & Live Media
  latitude         Float
  longitude        Float
  address          String
  wardNo           String?
  district         String
  
  // Evidence Images (strictly captured via Camera)
  beforePhotoUrl   String
  beforeWatermark  String          // "LAT: 25.3176, LON: 82.9739 | 2024-11-29 14:02:11 IST"
  afterPhotoUrl    String?
  afterWatermark   String?
  audioVoiceNoteUrl String?
  voiceTranscript  String?

  // SLA Tracking
  createdAt        DateTime        @default(now())
  slaDeadline      DateTime
  resolvedAt       DateTime?
  rejectionReason  String?
  upvotesCount     Int             @default(0)

  // Double Billing & Fraud Flags
  isDoubleBillingSuspect Boolean    @default(false)
  doubleBillingNotes    String?

  // Cryptographic Ledger for Court Verification
  timelineHash     String          // Current state SHA-256 hash chaining previous hash

  // Foreign keys
  officerId        String?
  officer          Officer?        @relation(fields: [officerId], references: [id])
  tenderId         String?         // Linked if falls within tender DLP zone
  tender           Tender?         @relation(fields: [tenderId], references: [id])
  contractorId     String?
  contractor       Contractor?     @relation(fields: [contractorId], references: [id])
  
  events           ComplaintAuditLog[]
}

model ComplaintAuditLog {
  id            String    @id @default(uuid())
  complaintId   String
  complaint     Complaint @relation(fields: [complaintId], references: [id])
  timestamp     DateTime  @default(now())
  action        String    // e.g., "CITIZEN_REPORTED", "GEMINI_TRIAGED", "DLP_ALERT_DISPATCHED", "RESOLVED_BY_OFFICER"
  performedBy   String    // "Citizen (Aadhaar-verified)", "Gemini-1.5 AI", "IAS District Magistrate"
  notes         String?
  evidenceUrl   String?
  previousHash  String
  currentHash   String    // SHA256(previousHash + timestamp + action + performedBy)
}
```

---

## 4. Key Portal Flows & Anti-Fraud Mechanisms

### 1. Citizen Portal: Fraud-Proof Media Capture
- `<input type="file">` is completely blocked.
- HTML5 `navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })` streams live view.
- Snapshot draws directly onto an HTML5 Canvas, burning an immutable watermark containing:
  - Exact GPS Lat/Long (`25.3176° N, 82.9739° E`)
  - Timestamp in IST (`29-Nov-2024 02:45:12 PM`)
  - Anti-tamper verification hash snippet
- Integrated voice recording parses Hindi/English grievance into title & description.
- Calls Gemini API (`@google/genai`) with prompt analyzing the captured image to detect:
  - Civic category (Road pothole, Water leak, Garbage dump, Open manhole)
  - Severity level (`CRITICAL_HAZARD` if open manhole or heavy flooding)
  - Estimated repair cost & validity rating

### 2. Officer & IAS Portal: Proof of Work
- Officer cannot mark a complaint "Resolved" with a simple checkbox or file upload.
- Must open the in-app live camera on-site at the exact coordinates.
- Canvas watermark confirms "AFTER" photo location matches initial coordinates within 100 meters.
- Citizen receives an SMS/Notification to **Verify** or **Reject**. If citizen rejects, status changes to `REOPENED_REJECTED` and officer SLA score drops.
- IAS District Scorecard ranks subdivisions by average resolution speed and citizen satisfaction.

### 3. Contractor Portal: Automatic Free-Repair (DLP Warranty) Alerts
- Every newly created road/pipeline has a Defect Liability Period (DLP) (typically 3 to 5 years).
- When a citizen files a pothole or road collapse, the system calculates geographic distance to all active tenders.
- If complaint coordinates fall within 500m of an active DLP road, the contractor is legally tagged for **Zero-Cost Repair**.
- SLA timer (72 hours) triggers. If ignored, contractor receives automated Blacklist Show-Cause Notice.

### 4. CM/PM Command Center: Macro Governance
- District-wise heatmap of unresolved grievances.
- **15+ Days Critical Delays**: Filter auto-flags systemic failures across municipalities.
- **Double-Billing Detection**: Flags instances where a contractor bills for new road repair over a stretch already covered under an existing active warranty tender.

### 5. Judicial Portal: Tamper-Proof PIL Dossier
- Displays **30+ Days Chronic Red-Zone Cases**.
- Every single lifecycle change records a SHA-256 chained hash.
- **1-Click PIL Evidence PDF**: Generates a court-ready dossier including:
  - Grievance ID, chronological timestamp logs, and hashes
  - Before/After photos with embedded GPS watermarks
  - Responsible Executive Engineer & Contractor details
  - Relevant legal citations (Article 21 - Right to Safe Roads / Sanitation, Section 133 CrPC public nuisance)
  - High Court PIL submission template

---

## 5. Realistic Indian Mock Dataset

### A. Public Officers & IAS Directory
| Name | Designation | District & Dept | Resolution Score | Avg SLA |
| :--- | :--- | :--- | :--- | :--- |
| **Rajesh Kumar Sharma, IAS** | District Magistrate (DM) | Varanasi District Administration | 96.4% | 1.8 Days |
| **Er. Anand Mohan Srivastava** | Executive Engineer (Roads) | Varanasi PWD Division-1 | 88.5% | 2.6 Days |
| **Dr. Sunita Deshmukh** | Municipal Commissioner | Varanasi Nagar Nigam (Waste Mgt) | 91.2% | 1.9 Days |
| **Er. K. Ramaswamy** | Chief Engineer | Varanasi Jal Sansthan (Water & Sewage) | 74.0% *(SLA Lagging)* | 5.2 Days |
| **Pooja Meena, PCS** | Additional District Magistrate (City) | Urban Grievance Redressal Cell | 93.8% | 2.1 Days |

### B. Road Tenders with Active DLP Warranty
1. **Tender: UP-PWD-VNS-2023-712**
   - **Work**: *Four-lane Recarpeting & Bitumen Overlay of Sigra to Cantt Railway Station Road*
   - **Contractor**: Ganga Infracon Projects Pvt. Ltd. (Director: Vikrant Somani)
   - **Cost**: ₹8.45 Crores
   - **Completion Date**: 15 January 2024
   - **DLP Warranty**: 3 Years (Valid till **15 January 2027**)
   - **Status**: **ACTIVE WARRANTY**. Any pothole on this road must be repaired free of cost by Ganga Infracon.

2. **Tender: VNN-SW-2023-109**
   - **Work**: *Storm Water Drainage & RCC Culvert Construction, Godowlia-Dashashwamedh Corridor*
   - **Contractor**: Purvanchal Urban Builders & Infra (Director: R.K. Yadav)
   - **Cost**: ₹3.20 Crores
   - **Completion Date**: 10 August 2023
   - **DLP Warranty**: 5 Years (Valid till **10 August 2028**)
   - **Status**: **ACTIVE WARRANTY**.

3. **Tender: UP-PWD-VNS-2021-340**
   - **Work**: *Widening & Interlocking Pavers on Rathyatra-Mahmoorganj Bypass*
   - **Contractor**: Shrestha Engineering Associates *(Blacklisted)*
   - **Cost**: ₹1.80 Crores
   - **Completion Date**: 20 March 2022
   - **DLP Warranty**: 3 Years (Expired 20 March 2025)
   - **Status**: **WARRANTY EXPIRED / CONTRACTOR BLACKLISTED** for chronic non-compliance.

### C. Sample Real-World Complaints & Audit Trails
1. **Grievance JS-2024-90412 (Active DLP Pothole)**
   - **Title**: Dangerous Deep Pothole outside Sigra Stadium main gate
   - **Category**: `PWD_ROADS`
   - **Coordinates**: 25.3142° N, 82.9867° E (Sigra, Varanasi)
   - **Tender Match**: Matched with `UP-PWD-VNS-2023-712` (Ganga Infracon)
   - **Status**: `CONTRACTOR_DLP_CLAIMED` (48 hours remaining in SLA)
   - **Gemini Triage**: Category: PWD Roads | Severity: `HIGH` (Accident hazard for two-wheelers) | Cost: ₹0 (Under Contractor DLP Warranty)

2. **Grievance JS-2024-78119 (30+ Days Chronic Red-Zone / Judicial Case)**
   - **Title**: Raw Sewage Overflow into Residential Lane & School Path
   - **Category**: `WATER_SUPPLY_SEWERAGE`
   - **Coordinates**: 25.3015° N, 83.0031° E (Bhelupur, Varanasi)
   - **Responsible Officer**: Er. K. Ramaswamy (Jal Sansthan)
   - **Days Pending**: 34 Days (Exceeded standard 72-hour SLA by 31 days)
   - **Status**: `JUDICIAL_RED_ZONE` (Auto-prepared for High Court PIL)
   - **Tamper-Proof Chained Hash**: `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855...`

3. **Grievance JS-2024-88301 (Resolved with Proof-of-Work)**
   - **Title**: Open Overflowing Garbage Dump adjacent to Manduadih Sub-Hospital
   - **Category**: `MUNICIPAL_SOLID_WASTE`
   - **Coordinates**: 25.2890° N, 82.9625° E
   - **Officer**: Dr. Sunita Deshmukh (Municipal Commissioner)
   - **Status**: `CITIZEN_VERIFIED` (Resolved in 18 hours with Before & After camera verification)
   - **Upvotes**: 142 Citizen Upvotes

---

## 6. Demo Quick-Switch Bar Design

A fixed header bar at the top of the app allows judges and hackathon evaluators to instantly test all 6 roles with a single tap:
```
[🇮🇳 JanSamadhan 360] | Switch Persona: [🌐 Public] [👤 Citizen] [👮 Officer/IAS] [🏗️ Contractor] [🏛️ CM Command] [⚖️ Judicial]
```
Clicking any button instantly switches permissions, visible portal components, mock notifications, and contextual action menus without requiring re-authentication.

---

## 7. Next Implementation Steps (Post-Approval)
1. Initialize Next.js project structure with Tailwind CSS, Lucide icons, and Leaflet dependencies.
2. Setup Prisma schema with SQLite and seed the database with the realistic Indian dataset.
3. Build the Universal Demo Quick-Switch Header & persistent role state.
4. Implement the 6 portals:
   - Public Transparency Portal & Map
   - Citizen Portal with live camera watermarking & Gemini AI prompt
   - Officer & IAS Portal with live "After" camera resolution
   - Contractor Portal with DLP warranty penalty notices
   - CM/PM Command Center with heatmaps & delay alerts
   - Judicial Portal with SHA-256 audit log & 1-click PIL PDF download
5. Verify build, camera canvas, and demo walkthrough.
