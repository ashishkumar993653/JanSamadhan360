export type Role = "public" | "citizen" | "officer" | "contractor" | "command" | "judicial";

export interface ComplaintSummary {
  id: string;
  grievanceId: string;
  title: string;
  category: string;
  severity: string;
  status: string;
  latitude: number;
  longitude: number;
  address: string;
  district: string;
  upvotesCount: number;
  createdAt: string;
  slaDeadline: string;
  resolvedAt?: string | null;
  officerName?: string | null;
  contractorName?: string | null;
  tenderRef?: string | null;
  isDoubleBilling: boolean;
  wardNo?: string | null;
  beforeWatermark: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  action: string;
  performedBy: string;
  notes?: string | null;
  previousHash: string;
  currentHash: string;
}

export interface ComplaintDetail extends ComplaintSummary {
  description: string;
  beforePhotoUrl: string;
  afterPhotoUrl?: string | null;
  afterWatermark?: string | null;
  voiceTranscript?: string | null;
  rejectionReason?: string | null;
  timelineHash: string;
  officerId?: string | null;
  officerDesignation?: string | null;
  officerMobile?: string | null;
  officerScore?: number | null;
  tenderId?: string | null;
  tenderWorkName?: string | null;
  tenderBudget?: number | null;
  tenderDlpExpiry?: string | null;
  contractorId?: string | null;
  contractorOwner?: string | null;
  contractorBlacklisted?: boolean;
  events?: AuditLogEntry[];
  serverChainVerified?: boolean;
  verifiedBlocksCount?: number;
  chainVerificationReason?: string;
}

export interface OfficerSummary {
  id: string;
  name: string;
  designation: string;
  district: string;
  department: string;
  mobile: string;
  email: string;
  resolutionScore: number;
  avgSlaDays: number;
  activeCases: number;
  totalResolved: number;
}

export interface TenderSummary {
  id: string;
  tenderId: string;
  workName: string;
  department: string;
  allocatedBudget: number;
  contractorName: string;
  ownerName: string;
  isBlacklisted: boolean;
  startDate: string;
  completionDate: string;
  dlpYears: number;
  dlpExpiryDate: string;
  status: string;
  latitude: number;
  longitude: number;
}

export interface ContractorDetail {
  id: string;
  companyName: string;
  registrationNo: string;
  ownerName: string;
  contactPhone: string;
  performanceScore: number;
  isBlacklisted: boolean;
  blacklistReason?: string | null;
  tenders: TenderSummary[];
  complaints: ComplaintDetail[];
}

export const SEVERITY_COLORS: Record<string, string> = {
  CRITICAL_HAZARD: "bg-red-600 text-white",
  HIGH: "bg-orange-500 text-white",
  MEDIUM: "bg-yellow-500 text-black",
  LOW: "bg-green-500 text-white",
};

export const STATUS_COLORS: Record<string, string> = {
  SUBMITTED: "bg-gray-500 text-white",
  AI_TRIAGED: "bg-blue-500 text-white",
  ASSIGNED_OFFICER: "bg-indigo-500 text-white",
  CONTRACTOR_DLP_CLAIMED: "bg-purple-500 text-white",
  IN_PROGRESS: "bg-yellow-500 text-black",
  RESOLVED_PENDING_VERIFICATION: "bg-teal-500 text-white",
  CITIZEN_VERIFIED: "bg-green-600 text-white",
  REOPENED_REJECTED: "bg-red-500 text-white",
  ESCALATED_CM_COMMAND: "bg-orange-700 text-white",
  JUDICIAL_RED_ZONE: "bg-red-800 text-white",
};

export const DEPT_LABELS: Record<string, string> = {
  PWD_ROADS: "🛣️ PWD Roads",
  MUNICIPAL_SOLID_WASTE: "🗑️ Municipal Waste",
  WATER_SUPPLY_SEWERAGE: "💧 Jal Sansthan",
  ELECTRICITY_DISCOM: "⚡ DISCOM Electricity",
  DISTRICT_ADMIN: "🏛️ District Admin",
  OTHER_PROBLEM: "📌 Other Problem",
  URBAN_GRIEVANCE: "🏙️ Urban Grievance",
};

export const REPORT_CATEGORIES = [
  "PWD_ROADS",
  "MUNICIPAL_SOLID_WASTE",
  "WATER_SUPPLY_SEWERAGE",
  "ELECTRICITY_DISCOM",
  "DISTRICT_ADMIN",
  "OTHER_PROBLEM",
] as const;

export const ROLE_CONFIG: Record<Role, { label: string; emoji: string; color: string; path: string }> = {
  public:     { label: "Public",      emoji: "🌐", color: "bg-slate-700 hover:bg-slate-600",    path: "/public" },
  citizen:    { label: "Citizen",     emoji: "👤", color: "bg-blue-700 hover:bg-blue-600",      path: "/citizen" },
  officer:    { label: "Officer/IAS", emoji: "👮", color: "bg-indigo-700 hover:bg-indigo-600",  path: "/officer" },
  contractor: { label: "Contractor",  emoji: "🏗️", color: "bg-amber-700 hover:bg-amber-600",   path: "/contractor" },
  command:    { label: "CM Command",  emoji: "🏛️", color: "bg-orange-700 hover:bg-orange-600", path: "/command-center" },
  judicial:   { label: "Judicial",    emoji: "⚖️", color: "bg-red-800 hover:bg-red-700",        path: "/judicial" },
};
