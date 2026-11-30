"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, LogIn, ChevronDown, ChevronUp, Sparkles, ShieldCheck } from "lucide-react";

const DEMO_ACCOUNTS = [
  { role: "Citizen",     emoji: "👤", email: "citizen@jansamadhan.in",    badge: "bg-blue-900/70 text-blue-200 border-blue-700" },
  { role: "Officer/IAS", emoji: "👮", email: "officer@jansamadhan.in",    badge: "bg-indigo-900/70 text-indigo-200 border-indigo-700" },
  { role: "Contractor",  emoji: "🏗️", email: "contractor@jansamadhan.in", badge: "bg-amber-900/70 text-amber-200 border-amber-700" },
  { role: "CM Command",  emoji: "🏛️", email: "cm@jansamadhan.in",         badge: "bg-orange-900/70 text-orange-200 border-orange-700" },
  { role: "Judicial",    emoji: "⚖️", email: "judicial@jansamadhan.in",   badge: "bg-red-900/70 text-red-200 border-red-700" },
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showDemoPanel, setShowDemoPanel] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const quickFill = (demoEmail: string) => {
    setEmail(demoEmail);
    setPassword("Demo@1234");
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Login failed.");
        return;
      }

      window.dispatchEvent(new Event("js360-auth-changed"));
      router.push(data.redirectTo || "/citizen");
    } catch {
      setError("Network error while signing in.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-56px)] bg-gray-950 relative flex items-center justify-center px-4 py-10 overflow-hidden">
      {/* Subtle tricolor ambient glow */}
      <div className="pointer-events-none absolute -top-24 left-1/4 w-96 h-96 bg-orange-600/15 rounded-full blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 right-1/4 w-96 h-96 bg-green-600/15 rounded-full blur-3xl" />

      <div className="w-full max-w-md bg-gray-900/80 backdrop-blur-xl border border-gray-800 rounded-2xl shadow-2xl overflow-hidden relative z-10">
        {/* India Tricolor top bar */}
        <div
          className="h-1.5 w-full"
          style={{ background: "linear-gradient(to right, #FF9933 33%, #FFFFFF 33% 66%, #138808 66%)" }}
        />

        <div className="p-6 sm:p-8 space-y-5">
          <div className="text-center space-y-1">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider bg-emerald-950/70 border border-emerald-700/60 text-emerald-300 px-3 py-1 rounded-full">
              <ShieldCheck className="w-3.5 h-3.5" /> Scrypt + Signed HttpOnly Session
            </span>
            <h1 className="text-2xl font-black text-white pt-2">
              Sign In to <span className="text-orange-400">JanSamadhan 360</span>
            </h1>
            <p className="text-xs text-gray-400">
              Authenticated access for Citizens, IAS Officers, Contractors, CM Command & Judiciary
            </p>
          </div>

          {error && (
            <div
              role="alert"
              aria-live="polite"
              className="bg-red-950/80 border border-red-700 text-red-200 px-3.5 py-2.5 rounded-xl text-xs font-semibold"
            >
              ⚠️ {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label htmlFor="login-email" className="block text-xs font-semibold text-gray-300 mb-1">Email Address</label>
              <input
                id="login-email"
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="citizen@jansamadhan.in"
                className="w-full bg-gray-950/80 border border-gray-700 focus:border-orange-500 rounded-lg px-3 py-2 text-sm text-white outline-none"
              />
            </div>

            <div>
              <label htmlFor="login-password" className="block text-xs font-semibold text-gray-300 mb-1">Password</label>
              <div className="relative">
                <input
                  id="login-password"
                  required
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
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
              <LogIn className="w-4 h-4" />
              {loading ? "Signing In..." : "Sign In"}
            </button>
          </form>

          {/* Collapsible Quick Fill Demo Credentials */}
          <div className="bg-gray-950/70 border border-gray-800 rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={() => setShowDemoPanel((s) => !s)}
              className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-bold text-orange-300 hover:bg-gray-900/60 transition"
            >
              <span className="flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" /> Quick Fill Demo Credentials
              </span>
              {showDemoPanel ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>

            {showDemoPanel && (
              <div className="px-3.5 pb-3.5 pt-1 space-y-2 border-t border-gray-800/80">
                <p className="text-[11px] text-gray-400">
                  1-click autofill for seeded hackathon accounts (Password:{" "}
                  <code className="text-orange-300">Demo@1234</code>):
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {DEMO_ACCOUNTS.map((acc) => (
                    <button
                      key={acc.email}
                      type="button"
                      onClick={() => quickFill(acc.email)}
                      className={`px-2.5 py-1.5 rounded-lg border text-left text-xs font-semibold hover:brightness-125 transition ${acc.badge}`}
                    >
                      <div>
                        {acc.emoji} {acc.role}
                      </div>
                      <div className="text-[10px] opacity-80 truncate">{acc.email}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <p className="text-center text-xs text-gray-400 pt-2 border-t border-gray-800">
            New to JanSamadhan 360?{" "}
            <Link href="/register" className="text-orange-400 hover:text-orange-300 font-bold">
              Create an account →
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
