"use client";
import { useState } from "react";
import {
  Terminal,
  FileText,
  Users,
  Briefcase,
  Settings,
  Trash2,
  Save,
  RotateCcw,
  RefreshCw,
  ShieldAlert,
  CheckCircle2,
  Database,
  Cpu,
} from "lucide-react";
import { formatDate, formatDateTime, formatINR } from "@/lib/utils";
import { SEVERITY_COLORS, STATUS_COLORS } from "@/lib/types";

export interface DevComplaintRow {
  id: string;
  grievanceId: string;
  title: string;
  description: string;
  category: string;
  severity: string;
  status: string;
  address: string;
  wardNo: string | null;
  district: string;
  upvotesCount: number;
  isDoubleBilling: boolean;
  officerId: string | null;
  officerName: string | null;
  contractorName: string | null;
  tenderRef: string | null;
  eventsCount: number;
  createdAt: string;
  slaDeadline: string;
}

export interface DevUserRow {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: string;
  department: string | null;
  ward: string | null;
  createdAt: string;
}

export interface DevOfficerRow {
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

export interface DevTenderRow {
  id: string;
  tenderId: string;
  workName: string;
  department: string;
  allocatedBudget: number;
  contractorId: string;
  contractorName: string;
  dlpYears: number;
  dlpExpiryDate: string;
  status: string;
}

export interface DevContractorRow {
  id: string;
  companyName: string;
  registrationNo: string;
  ownerName: string;
  contactPhone: string;
  performanceScore: number;
  isBlacklisted: boolean;
  blacklistReason: string | null;
}

export interface DeveloperOverviewData {
  complaints: DevComplaintRow[];
  users: DevUserRow[];
  officers: DevOfficerRow[];
  tenders: DevTenderRow[];
  contractors: DevContractorRow[];
  systemStatus: {
    geminiConfigured: boolean;
    geminiMode: string;
    sessionSecretConfigured: boolean;
    nodeVersion: string;
    serverTime: string;
    dbCounts: {
      complaints: number;
      users: number;
      officers: number;
      tenders: number;
      contractors: number;
      auditLogs: number;
    };
  };
}

interface Props {
  initialData: DeveloperOverviewData;
  currentUserId: string;
  currentUserEmail: string;
}

type DevTab = "grievances" | "users" | "officers-tenders" | "system";

const STATUS_OPTIONS = [
  "SUBMITTED",
  "AI_TRIAGED",
  "ASSIGNED_OFFICER",
  "CONTRACTOR_DLP_CLAIMED",
  "IN_PROGRESS",
  "RESOLVED_PENDING_VERIFICATION",
  "CITIZEN_VERIFIED",
  "REOPENED_REJECTED",
  "ESCALATED_CM_COMMAND",
  "JUDICIAL_RED_ZONE",
];

const SEVERITY_OPTIONS = ["LOW", "MEDIUM", "HIGH", "CRITICAL_HAZARD"];
const CATEGORY_OPTIONS = [
  "PWD_ROADS",
  "MUNICIPAL_SOLID_WASTE",
  "WATER_SUPPLY_SEWERAGE",
  "ELECTRICITY_DISCOM",
  "DISTRICT_ADMIN",
  "OTHER_PROBLEM",
];
const ROLE_OPTIONS = ["CITIZEN", "OFFICER", "CONTRACTOR", "CM_COMMAND", "JUDICIAL", "DEVELOPER"];
const TENDER_STATUS_OPTIONS = ["ACTIVE", "DLP_ACTIVE", "DLP_EXPIRED", "COMPLETED"];

export default function DeveloperPortalClient({
  initialData,
  currentUserId,
  currentUserEmail,
}: Props) {
  const [data, setData] = useState<DeveloperOverviewData>(initialData);
  const [tab, setTab] = useState<DevTab>("grievances");
  const [search, setSearch] = useState("");
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const reloadOverview = async () => {
    const res = await fetch("/api/developer/overview", { method: "GET" });
    if (res.ok) {
      setData(await res.json());
    }
  };

  const notify = (msg: string) => {
    setErrorMsg(null);
    setToast(msg);
  };

  const fail = (msg: string) => {
    setToast(null);
    setErrorMsg(msg);
  };

  // ── GRIEVANCE ACTIONS ─────────────────────────────────────────────────────
  const updateLocalComplaint = (id: string, patch: Partial<DevComplaintRow>) => {
    setData((prev) => ({
      ...prev,
      complaints: prev.complaints.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    }));
  };

  const saveComplaint = async (c: DevComplaintRow) => {
    setBusyKey(`cmp-${c.id}`);
    try {
      const res = await fetch(`/api/developer/complaints/${c.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: c.title,
          status: c.status,
          severity: c.severity,
          category: c.category,
          officerId: c.officerId || "",
          isDoubleBilling: c.isDoubleBilling,
        }),
      });
      const json = await res.json();
      if (!res.ok) return fail(json.error || "Failed to update grievance.");
      notify(`✅ Saved changes to ${c.grievanceId} (+SHA-256 override block logged).`);
      await reloadOverview();
    } finally {
      setBusyKey(null);
    }
  };

  const deleteComplaint = async (c: DevComplaintRow) => {
    if (!window.confirm(`Delete grievance ${c.grievanceId} and all its audit logs?`)) return;
    setBusyKey(`cmp-del-${c.id}`);
    try {
      const res = await fetch(`/api/developer/complaints/${c.id}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok) return fail(json.error || "Failed to delete grievance.");
      notify(`🗑️ Deleted grievance ${c.grievanceId}.`);
      await reloadOverview();
    } finally {
      setBusyKey(null);
    }
  };

  // ── USER ACTIONS ──────────────────────────────────────────────────────────
  const updateLocalUser = (id: string, patch: Partial<DevUserRow>) => {
    setData((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === id ? { ...u, ...patch } : u)),
    }));
  };

  const saveUser = async (u: DevUserRow) => {
    setBusyKey(`usr-${u.id}`);
    try {
      const res = await fetch(`/api/developer/users/${u.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: u.name,
          role: u.role,
          department: u.department || "",
          ward: u.ward || "",
        }),
      });
      const json = await res.json();
      if (!res.ok) return fail(json.error || "Failed to update user.");
      notify(`✅ Updated user ${u.email} (Role: ${u.role}).`);
      await reloadOverview();
    } finally {
      setBusyKey(null);
    }
  };

  const deleteUser = async (u: DevUserRow) => {
    if (!window.confirm(`Delete user account ${u.email}?`)) return;
    setBusyKey(`usr-del-${u.id}`);
    try {
      const res = await fetch(`/api/developer/users/${u.id}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok) return fail(json.error || "Failed to delete user.");
      notify(`🗑️ Deleted user ${u.email}.`);
      await reloadOverview();
    } finally {
      setBusyKey(null);
    }
  };

  // ── OFFICER / TENDER / CONTRACTOR ACTIONS ─────────────────────────────────
  const updateLocalOfficer = (id: string, patch: Partial<DevOfficerRow>) => {
    setData((prev) => ({
      ...prev,
      officers: prev.officers.map((o) => (o.id === id ? { ...o, ...patch } : o)),
    }));
  };

  const saveOfficer = async (o: DevOfficerRow) => {
    setBusyKey(`off-${o.id}`);
    try {
      const res = await fetch(`/api/developer/officers/${o.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: o.name,
          designation: o.designation,
          mobile: o.mobile,
          resolutionScore: Number(o.resolutionScore),
          avgSlaDays: Number(o.avgSlaDays),
        }),
      });
      const json = await res.json();
      if (!res.ok) return fail(json.error || "Failed to update officer.");
      notify(`✅ Updated officer ${o.name}.`);
      await reloadOverview();
    } finally {
      setBusyKey(null);
    }
  };

  const updateLocalTender = (id: string, patch: Partial<DevTenderRow>) => {
    setData((prev) => ({
      ...prev,
      tenders: prev.tenders.map((t) => (t.id === id ? { ...t, ...patch } : t)),
    }));
  };

  const saveTender = async (t: DevTenderRow) => {
    setBusyKey(`ten-${t.id}`);
    try {
      const res = await fetch(`/api/developer/tenders/${t.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workName: t.workName,
          status: t.status,
          dlpYears: Number(t.dlpYears),
          allocatedBudget: Number(t.allocatedBudget),
        }),
      });
      const json = await res.json();
      if (!res.ok) return fail(json.error || "Failed to update tender.");
      notify(`✅ Updated tender ${t.tenderId} (${t.status}).`);
      await reloadOverview();
    } finally {
      setBusyKey(null);
    }
  };

  const updateLocalContractor = (id: string, patch: Partial<DevContractorRow>) => {
    setData((prev) => ({
      ...prev,
      contractors: prev.contractors.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    }));
  };

  const saveContractor = async (con: DevContractorRow) => {
    setBusyKey(`con-${con.id}`);
    try {
      const res = await fetch(`/api/developer/contractors/${con.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          performanceScore: Number(con.performanceScore),
          isBlacklisted: con.isBlacklisted,
          blacklistReason: con.blacklistReason || "",
        }),
      });
      const json = await res.json();
      if (!res.ok) return fail(json.error || "Failed to update contractor.");
      notify(`✅ Updated contractor ${con.companyName}.`);
      await reloadOverview();
    } finally {
      setBusyKey(null);
    }
  };

  // ── RESET DEMO DATA ───────────────────────────────────────────────────────
  const handleResetDemo = async () => {
    if (
      !window.confirm(
        "Reset all Grievances, Officers, Tenders, Contractors, and default Demo Users back to initial hackathon state?"
      )
    ) {
      return;
    }
    setBusyKey("reset-demo");
    try {
      const res = await fetch("/api/developer/reset-demo", { method: "POST" });
      const json = await res.json();
      if (!res.ok) return fail(json.error || "Failed to reset demo data.");
      notify("🔄 Demo database reset to clean hackathon baseline!");
      await reloadOverview();
    } finally {
      setBusyKey(null);
    }
  };

  const filteredComplaints = data.complaints.filter(
    (c) =>
      !search.trim() ||
      c.grievanceId.toLowerCase().includes(search.toLowerCase()) ||
      c.title.toLowerCase().includes(search.toLowerCase()) ||
      c.address.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-gray-950 pb-14">
      {/* Header */}
      <div className="bg-gradient-to-r from-gray-950 via-emerald-950/60 to-gray-950 border-b border-emerald-800/70 px-4 py-5">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-black text-white flex items-center gap-2">
              <Terminal className="w-6 h-6 text-emerald-400" />
              Super-Admin & <span className="text-emerald-400">Developer</span> Console
            </h1>
            <p className="text-xs text-gray-400 mt-0.5">
              Authenticated as <span className="text-emerald-300 font-mono">{currentUserEmail}</span> · Full Platform CRUD & System Telemetry
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="bg-emerald-950 border border-emerald-600 text-emerald-200 text-xs px-3 py-1 rounded-full font-black flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5" /> DEVELOPER RBAC VERIFIED
            </span>
            <button
              onClick={() => void reloadOverview()}
              className="bg-gray-900 hover:bg-gray-800 border border-gray-700 text-gray-200 text-xs px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Sync
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 pt-5 space-y-5">
        {/* Tabs */}
        <div className="flex flex-wrap gap-1.5 bg-gray-900 p-1.5 rounded-xl w-fit border border-gray-800">
          {([
            { id: "grievances", label: `📋 Grievances (${data.complaints.length})`, icon: FileText },
            { id: "users", label: `👥 Users & Roles (${data.users.length})`, icon: Users },
            { id: "officers-tenders", label: `🏛️ Officers & Tenders`, icon: Briefcase },
            { id: "system", label: `⚙️ System Controls`, icon: Settings },
          ] as const).map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition ${
                tab === t.id
                  ? "bg-emerald-600 text-white shadow"
                  : "text-gray-400 hover:text-white"
              }`}
            >
              <t.icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          ))}
        </div>

        {toast && (
          <div className="bg-emerald-950/70 border border-emerald-600 text-emerald-200 px-4 py-3 rounded-xl text-xs font-bold">
            {toast}
          </div>
        )}
        {errorMsg && (
          <div className="bg-red-950/70 border border-red-600 text-red-200 px-4 py-3 rounded-xl text-xs font-bold">
            ⚠️ {errorMsg}
          </div>
        )}

        {/* ── TAB 1: GRIEVANCES MANAGER ──────────────────────────────── */}
        {tab === "grievances" && (
          <div className="space-y-4">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search grievances by ID, title, or address..."
              className="w-full sm:w-96 bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-500"
            />

            <div className="space-y-3">
              {filteredComplaints.map((c) => (
                <div key={c.id} className="bg-gray-900 border border-gray-800 rounded-xl p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-black text-orange-400">{c.grievanceId}</span>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${SEVERITY_COLORS[c.severity] || "bg-gray-700"}`}>
                        {c.severity}
                      </span>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${STATUS_COLORS[c.status] || "bg-gray-700"}`}>
                        {c.status.replace(/_/g, " ")}
                      </span>
                      <span className="text-[11px] text-gray-500">
                        {c.eventsCount} SHA-256 blocks · {formatDate(c.createdAt)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        disabled={busyKey === `cmp-${c.id}`}
                        onClick={() => void saveComplaint(c)}
                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold flex items-center gap-1"
                      >
                        <Save className="w-3.5 h-3.5" /> Save
                      </button>
                      <button
                        disabled={busyKey === `cmp-del-${c.id}`}
                        onClick={() => void deleteComplaint(c)}
                        className="px-3 py-1.5 bg-red-800 hover:bg-red-700 text-white rounded-lg text-xs font-bold flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Delete
                      </button>
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
                    <div className="lg:col-span-2">
                      <label className="text-[11px] text-gray-500">Title</label>
                      <input
                        value={c.title}
                        onChange={(e) => updateLocalComplaint(c.id, { title: e.target.value })}
                        className="w-full bg-gray-950 border border-gray-700 rounded px-2.5 py-1.5 text-white mt-0.5"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-gray-500">Status</label>
                      <select
                        value={c.status}
                        onChange={(e) => updateLocalComplaint(c.id, { status: e.target.value })}
                        className="w-full bg-gray-950 border border-gray-700 rounded px-2 py-1.5 text-white mt-0.5"
                      >
                        {STATUS_OPTIONS.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[11px] text-gray-500">Severity</label>
                      <select
                        value={c.severity}
                        onChange={(e) => updateLocalComplaint(c.id, { severity: e.target.value })}
                        className="w-full bg-gray-950 border border-gray-700 rounded px-2 py-1.5 text-white mt-0.5"
                      >
                        {SEVERITY_OPTIONS.map((sev) => (
                          <option key={sev} value={sev}>
                            {sev}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[11px] text-gray-500">Assigned Officer</label>
                      <select
                        value={c.officerId || ""}
                        onChange={(e) => updateLocalComplaint(c.id, { officerId: e.target.value || null })}
                        className="w-full bg-gray-950 border border-gray-700 rounded px-2 py-1.5 text-white mt-0.5"
                      >
                        <option value="">-- Unassigned --</option>
                        {data.officers.map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-gray-400">
                    <select
                      aria-label="Category"
                      value={c.category}
                      onChange={(e) => updateLocalComplaint(c.id, { category: e.target.value })}
                      className="bg-gray-950 border border-gray-700 rounded px-2 py-1 text-xs text-gray-200"
                    >
                      {CATEGORY_OPTIONS.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                    <label className="flex items-center gap-1.5 cursor-pointer text-orange-300 font-semibold">
                      <input
                        type="checkbox"
                        checked={c.isDoubleBilling}
                        onChange={(e) => updateLocalComplaint(c.id, { isDoubleBilling: e.target.checked })}
                      />
                      Double-Billing Flag
                    </label>
                    <span>📍 {c.address}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── TAB 2: USERS & ROLES MANAGER ───────────────────────────── */}
        {tab === "users" && (
          <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-800 flex items-center justify-between">
              <h2 className="font-bold text-white text-sm">Registered Users & RBAC Roles</h2>
              <span className="text-xs text-gray-400">Password hashes are never exposed</span>
            </div>
            <div className="divide-y divide-gray-800">
              {data.users.map((u) => {
                const isSelf = u.id === currentUserId || u.email === currentUserEmail;
                return (
                  <div key={u.id} className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-white text-sm">{u.name}</span>
                        {isSelf && (
                          <span className="text-[10px] bg-emerald-900 text-emerald-200 px-2 py-0.5 rounded-full font-bold">
                            YOU (ACTIVE)
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-gray-400 font-mono">
                        {u.email} {u.phone ? `· ${u.phone}` : ""} · Joined {formatDate(u.createdAt)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <input
                        aria-label="Department or Ward"
                        value={u.role === "CITIZEN" ? u.ward || "" : u.department || ""}
                        onChange={(e) =>
                          updateLocalUser(
                            u.id,
                            u.role === "CITIZEN" ? { ward: e.target.value } : { department: e.target.value }
                          )
                        }
                        placeholder={u.role === "CITIZEN" ? "Ward" : "Department"}
                        className="bg-gray-950 border border-gray-700 rounded px-2.5 py-1.5 text-white w-40"
                      />
                      <select
                        aria-label="User role"
                        disabled={isSelf}
                        value={u.role}
                        onChange={(e) => updateLocalUser(u.id, { role: e.target.value })}
                        className="bg-gray-950 border border-gray-700 rounded px-2.5 py-1.5 text-white font-semibold disabled:opacity-60"
                      >
                        {ROLE_OPTIONS.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                      <button
                        disabled={busyKey === `usr-${u.id}`}
                        onClick={() => void saveUser(u)}
                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-bold flex items-center gap-1"
                      >
                        <Save className="w-3.5 h-3.5" /> Save
                      </button>
                      <button
                        disabled={isSelf || busyKey === `usr-del-${u.id}`}
                        onClick={() => void deleteUser(u)}
                        className="px-3 py-1.5 bg-red-800 hover:bg-red-700 disabled:opacity-40 text-white rounded-lg font-bold flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Delete
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ── TAB 3: OFFICERS, TENDERS & CONTRACTORS ─────────────────── */}
        {tab === "officers-tenders" && (
          <div className="space-y-6">
            {/* Officers */}
            <div className="space-y-3">
              <h2 className="text-base font-black text-white">👮 Officers Directory Editor</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {data.officers.map((o) => (
                  <div key={o.id} className="bg-gray-900 border border-gray-800 rounded-xl p-4 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-orange-400">{o.id}</span>
                      <button
                        disabled={busyKey === `off-${o.id}`}
                        onClick={() => void saveOfficer(o)}
                        className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded font-bold flex items-center gap-1"
                      >
                        <Save className="w-3 h-3" /> Save
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        value={o.name}
                        onChange={(e) => updateLocalOfficer(o.id, { name: e.target.value })}
                        className="bg-gray-950 border border-gray-700 rounded px-2 py-1 text-white"
                      />
                      <input
                        value={o.designation}
                        onChange={(e) => updateLocalOfficer(o.id, { designation: e.target.value })}
                        className="bg-gray-950 border border-gray-700 rounded px-2 py-1 text-white"
                      />
                      <div>
                        <label className="text-[10px] text-gray-500">Resolution Score (%)</label>
                        <input
                          type="number"
                          step="0.1"
                          value={o.resolutionScore}
                          onChange={(e) =>
                            updateLocalOfficer(o.id, { resolutionScore: Number(e.target.value) })
                          }
                          className="w-full bg-gray-950 border border-gray-700 rounded px-2 py-1 text-white"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-gray-500">Avg SLA (Days)</label>
                        <input
                          type="number"
                          step="0.1"
                          value={o.avgSlaDays}
                          onChange={(e) =>
                            updateLocalOfficer(o.id, { avgSlaDays: Number(e.target.value) })
                          }
                          className="w-full bg-gray-950 border border-gray-700 rounded px-2 py-1 text-white"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Tenders & DLP */}
            <div className="space-y-3">
              <h2 className="text-base font-black text-white">📋 Tenders & DLP Warranty Editor</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {data.tenders.map((t) => (
                  <div key={t.id} className="bg-gray-900 border border-gray-800 rounded-xl p-4 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-orange-400">{t.tenderId}</span>
                      <button
                        disabled={busyKey === `ten-${t.id}`}
                        onClick={() => void saveTender(t)}
                        className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded font-bold flex items-center gap-1"
                      >
                        <Save className="w-3 h-3" /> Save
                      </button>
                    </div>
                    <input
                      value={t.workName}
                      onChange={(e) => updateLocalTender(t.id, { workName: e.target.value })}
                      className="w-full bg-gray-950 border border-gray-700 rounded px-2 py-1.5 text-white"
                    />
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="text-[10px] text-gray-500">DLP Status</label>
                        <select
                          value={t.status}
                          onChange={(e) => updateLocalTender(t.id, { status: e.target.value })}
                          className="w-full bg-gray-950 border border-gray-700 rounded px-2 py-1 text-white"
                        >
                          {TENDER_STATUS_OPTIONS.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-[10px] text-gray-500">DLP Years</label>
                        <input
                          type="number"
                          value={t.dlpYears}
                          onChange={(e) => updateLocalTender(t.id, { dlpYears: Number(e.target.value) })}
                          className="w-full bg-gray-950 border border-gray-700 rounded px-2 py-1 text-white"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-gray-500">Budget ({formatINR(t.allocatedBudget)})</label>
                        <input
                          type="number"
                          value={t.allocatedBudget}
                          onChange={(e) =>
                            updateLocalTender(t.id, { allocatedBudget: Number(e.target.value) })
                          }
                          className="w-full bg-gray-950 border border-gray-700 rounded px-2 py-1 text-white"
                        />
                      </div>
                    </div>
                    <p className="text-[11px] text-gray-400">
                      🏗️ {t.contractorName} · DLP Expiry: {formatDate(t.dlpExpiryDate)}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Contractors & Blacklist */}
            <div className="space-y-3">
              <h2 className="text-base font-black text-white">🏗️ Contractors & Blacklist Flags</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {data.contractors.map((con) => (
                  <div
                    key={con.id}
                    className={`bg-gray-900 border rounded-xl p-4 space-y-2.5 text-xs ${
                      con.isBlacklisted ? "border-red-700" : "border-gray-800"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="font-bold text-white text-sm">{con.companyName}</p>
                        <p className="text-[11px] text-gray-400">
                          {con.registrationNo} · {con.ownerName}
                        </p>
                      </div>
                      <button
                        disabled={busyKey === `con-${con.id}`}
                        onClick={() => void saveContractor(con)}
                        className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded font-bold flex items-center gap-1"
                      >
                        <Save className="w-3 h-3" /> Save
                      </button>
                    </div>
                    <div className="flex items-center gap-4">
                      <div>
                        <label className="text-[10px] text-gray-500 block">Performance (%)</label>
                        <input
                          type="number"
                          step="0.5"
                          value={con.performanceScore}
                          onChange={(e) =>
                            updateLocalContractor(con.id, {
                              performanceScore: Number(e.target.value),
                            })
                          }
                          className="bg-gray-950 border border-gray-700 rounded px-2 py-1 text-white w-24"
                        />
                      </div>
                      <label className="flex items-center gap-2 font-bold text-red-300 cursor-pointer pt-3">
                        <input
                          type="checkbox"
                          checked={con.isBlacklisted}
                          onChange={(e) =>
                            updateLocalContractor(con.id, { isBlacklisted: e.target.checked })
                          }
                        />
                        🚫 Blacklisted Status
                      </label>
                    </div>
                    <input
                      value={con.blacklistReason || ""}
                      onChange={(e) =>
                        updateLocalContractor(con.id, { blacklistReason: e.target.value })
                      }
                      placeholder="Blacklist / Show-cause reason (optional)..."
                      className="w-full bg-gray-950 border border-gray-700 rounded px-2 py-1.5 text-white"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ── TAB 4: SYSTEM CONTROLS ─────────────────────────────────── */}
        {tab === "system" && (
          <div className="space-y-5">
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 space-y-2">
                <h3 className="text-sm font-black text-white flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-purple-400" /> Gemini AI Integration Status
                </h3>
                <div className="flex items-center gap-2">
                  <span
                    className={`text-xs px-2.5 py-0.5 rounded-full font-bold flex items-center gap-1 ${
                      data.systemStatus.geminiConfigured
                        ? "bg-emerald-900 text-emerald-200 border border-emerald-600"
                        : "bg-amber-900 text-amber-200 border border-amber-600"
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {data.systemStatus.geminiConfigured ? "API Key Active" : "Demo Fallback Mode"}
                  </span>
                </div>
                <p className="text-xs text-gray-400">{data.systemStatus.geminiMode}</p>
              </div>

              <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 space-y-2">
                <h3 className="text-sm font-black text-white flex items-center gap-2">
                  <Database className="w-4 h-4 text-blue-400" /> Runtime & Security Posture
                </h3>
                <p className="text-xs text-gray-300">
                  Node.js: <span className="font-mono text-emerald-400">{data.systemStatus.nodeVersion}</span>
                </p>
                <p className="text-xs text-gray-300">
                  SESSION_SECRET:{" "}
                  <span className="font-semibold text-gray-200">
                    {data.systemStatus.sessionSecretConfigured
                      ? "Configured via ENV"
                      : "Using Deterministic Local Dev Key"}
                  </span>
                </p>
                <p className="text-[11px] text-gray-500">
                  Synced: {formatDateTime(data.systemStatus.serverTime)}
                </p>
              </div>
            </div>

            {/* DB Counts */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {Object.entries(data.systemStatus.dbCounts).map(([label, count]) => (
                <div key={label} className="bg-gray-900 border border-gray-800 rounded-xl p-3 text-center">
                  <p className="text-xl font-black text-emerald-400">{count}</p>
                  <p className="text-[11px] uppercase tracking-wider text-gray-400 mt-0.5">{label}</p>
                </div>
              ))}
            </div>

            {/* 1-Click Reset Demo Data */}
            <div className="bg-red-950/30 border border-red-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-black text-red-300">Reset Demo Database</h3>
                <p className="text-xs text-gray-400 mt-1">
                  Restores all 6 seeded Indian civic complaints, 18 SHA-256 audit log blocks, 6 officers, 4 tenders, 4 contractors, and 5 demo accounts while preserving your active Developer session.
                </p>
              </div>
              <button
                disabled={busyKey === "reset-demo"}
                onClick={() => void handleResetDemo()}
                className="px-4 py-2.5 bg-red-700 hover:bg-red-600 disabled:opacity-60 text-white rounded-xl text-xs font-black flex items-center gap-2 shrink-0 shadow-lg"
              >
                <RotateCcw className={`w-4 h-4 ${busyKey === "reset-demo" ? "animate-spin" : ""}`} />
                {busyKey === "reset-demo" ? "Resetting DB..." : "1-Click Reset Demo Data"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
