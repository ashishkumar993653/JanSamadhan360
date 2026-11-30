"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, UserPlus, ShieldCheck, ArrowRight } from "lucide-react";

const ROLE_OPTIONS = [
  { value: "CITIZEN", label: "👤 Citizen (Report & Verify Issues)" },
  { value: "OFFICER", label: "👮 Officer / IAS (SLA & Ground Resolution)" },
  { value: "CONTRACTOR", label: "🏗️ Contractor (DLP Tenders & Repairs)" },
  { value: "CM_COMMAND", label: "🏛️ CM / PM Command Center" },
  { value: "JUDICIAL", label: "⚖️ Judicial Bench (Read-Only PIL)" },
];

const DEPT_OPTIONS = [
  "PWD_ROADS",
  "MUNICIPAL_SOLID_WASTE",
  "WATER_SUPPLY_SEWERAGE",
  "ELECTRICITY_DISCOM",
  "DISTRICT_ADMIN",
  "HIGH_COURT_PIL_CELL",
];

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState("CITIZEN");
  const [ward, setWard] = useState("Ward 42 - Sigra");
  const [department, setDepartment] = useState("PWD_ROADS");
  const [approvalCode, setApprovalCode] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          phone: phone || undefined,
          role,
          ward: role === "CITIZEN" ? ward : undefined,
          department: role !== "CITIZEN" ? department : undefined,
          approvalCode: role !== "CITIZEN" ? approvalCode : undefined,
          password,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Registration failed.");
        return;
      }

      window.dispatchEvent(new Event("js360-auth-changed"));
      router.push(data.redirectTo || "/citizen");
    } catch {
      setError("Network error while registering account.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-56px)] bg-gray-950 relative flex items-center justify-center px-4 py-10 overflow-hidden">
      {/* Subtle tricolor ambient glow */}
      <div className="pointer-events-none absolute -top-24 left-1/4 w-96 h-96 bg-orange-600/15 rounded-full blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 right-1/4 w-96 h-96 bg-green-600/15 rounded-full blur-3xl" />

      <div className="w-full max-w-lg bg-gray-900/80 backdrop-blur-xl border border-gray-800 rounded-2xl shadow-2xl overflow-hidden relative z-10">
        {/* India Tricolor top bar */}
        <div
          className="h-1.5 w-full"
          style={{ background: "linear-gradient(to right, #FF9933 33%, #FFFFFF 33% 66%, #138808 66%)" }}
        />

        <div className="p-6 sm:p-8 space-y-5">
          <div className="text-center space-y-1">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider bg-orange-950/70 border border-orange-700/60 text-orange-300 px-3 py-1 rounded-full">
              <ShieldCheck className="w-3.5 h-3.5" /> HMAC-Signed HttpOnly Portal Auth
            </span>
            <h1 className="text-2xl font-black text-white pt-2">
              Create Your <span className="text-orange-400">JanSamadhan 360</span> Account
            </h1>
            <p className="text-xs text-gray-400">
              Register as a Citizen, Officer/IAS, Contractor, Command Authority, or Judicial Observer
            </p>
          </div>

          {error && (
            <div className="bg-red-950/80 border border-red-700 text-red-200 px-3.5 py-2.5 rounded-xl text-xs font-semibold">
              ⚠️ {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1">Full Name</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Priya Srivastava"
                  className="w-full bg-gray-950/80 border border-gray-700 focus:border-orange-500 rounded-lg px-3 py-2 text-sm text-white outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1">
                  Mobile Number <span className="text-gray-500">(Optional)</span>
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91-98XXXXXXXX"
                  className="w-full bg-gray-950/80 border border-gray-700 focus:border-orange-500 rounded-lg px-3 py-2 text-sm text-white outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="register-email" className="block text-xs font-semibold text-gray-300 mb-1">Email Address</label>
              <input
                id="register-email"
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.in"
                className="w-full bg-gray-950/80 border border-gray-700 focus:border-orange-500 rounded-lg px-3 py-2 text-sm text-white outline-none"
              />
            </div>

            <div>
              <label htmlFor="register-role" className="block text-xs font-semibold text-gray-300 mb-1">Portal Role</label>
              <select
                id="register-role"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full bg-gray-950/80 border border-gray-700 focus:border-orange-500 rounded-lg px-3 py-2 text-sm text-white outline-none"
              >
                {ROLE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {role === "CITIZEN" ? (
              <div>
                <label htmlFor="register-ward" className="block text-xs font-semibold text-gray-300 mb-1">
                  Ward / Locality <span className="text-gray-400">(Optional)</span>
                </label>
                <input
                  id="register-ward"
                  value={ward}
                  onChange={(e) => setWard(e.target.value)}
                  placeholder="e.g., Ward 42 - Sigra, Varanasi"
                  className="w-full bg-gray-950/80 border border-gray-700 focus:border-orange-500 rounded-lg px-3 py-2 text-sm text-white outline-none"
                />
              </div>
            ) : (
              <div className="space-y-3">
                <div>
                  <label htmlFor="register-department" className="block text-xs font-semibold text-gray-300 mb-1">
                    Department / Jurisdiction
                  </label>
                  <select
                    id="register-department"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="w-full bg-gray-950/80 border border-gray-700 focus:border-orange-500 rounded-lg px-3 py-2 text-sm text-white outline-none"
                  >
                    {DEPT_OPTIONS.map((d) => (
                      <option key={d} value={d}>
                        {d.replace(/_/g, " ")}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="register-approval" className="block text-xs font-semibold text-orange-300 mb-1">
                    Administrative Approval Key (Required for Privileged Roles)
                  </label>
                  <input
                    id="register-approval"
                    required
                    type="password"
                    value={approvalCode}
                    onChange={(e) => setApprovalCode(e.target.value)}
                    placeholder="Enter admin approval key"
                    className="w-full bg-gray-950/80 border border-orange-700/70 focus:border-orange-500 rounded-lg px-3 py-2 text-sm text-white outline-none"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-gray-300 mb-1">
                Password <span className="text-gray-500">(Min 8 chars, letters + numbers)</span>
              </label>
              <div className="relative">
                <input
                  required
                  minLength={8}
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create a strong password"
                  className="w-full bg-gray-950/80 border border-gray-700 focus:border-orange-500 rounded-lg pl-3 pr-10 py-2 text-sm text-white outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-2.5 top-2.5 text-gray-400 hover:text-white"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-400 hover:to-amber-400 disabled:opacity-60 text-white font-black text-sm flex items-center justify-center gap-2 shadow-lg transition"
            >
              <UserPlus className="w-4 h-4" />
              {loading ? "Creating Account..." : "Register & Enter Portal"}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <p className="text-center text-xs text-gray-400 pt-2 border-t border-gray-800">
            Already registered?{" "}
            <Link href="/login" className="text-orange-400 hover:text-orange-300 font-bold">
              Sign in here →
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
