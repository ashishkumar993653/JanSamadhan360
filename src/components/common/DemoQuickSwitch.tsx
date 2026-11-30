"use client";
import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ROLE_CONFIG, Role } from "@/lib/types";
import { LogOut, LogIn, UserPlus, Terminal } from "lucide-react";

const UI_TO_SESSION_ROLE: Record<Role, string> = {
  public: "PUBLIC",
  citizen: "CITIZEN",
  officer: "OFFICER",
  contractor: "CONTRACTOR",
  command: "CM_COMMAND",
  judicial: "JUDICIAL",
};

interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: string;
}

export default function DemoQuickSwitch() {
  const router = useRouter();
  const pathname = usePathname();

  const [activeRole, setActiveRole] = useState<Role>("public");
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);

  const issueDemoSession = useCallback(async (role: Role) => {
    try {
      await fetch("/api/auth/demo-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: UI_TO_SESSION_ROLE[role] }),
      });
    } catch {
      // Keep UI responsive even during route transitions
    }
  }, []);

  const syncAuthState = useCallback(
    async (matchedRole?: Role) => {
      try {
        const res = await fetch("/api/auth/me", { method: "GET" });
        if (res.ok) {
          const data = (await res.json()) as {
            authenticated: boolean;
            user: AuthUser | null;
            demoRole: string | null;
          };
          if (data.authenticated && data.user) {
            setAuthUser(data.user);
            return;
          }
          setAuthUser(null);
          // Only issue demo role cookie when not logged in as an authenticated DB user
          if (matchedRole && data.demoRole !== UI_TO_SESSION_ROLE[matchedRole]) {
            await issueDemoSession(matchedRole);
          }
          return;
        }
      } catch {
        // Fallback silently on offline transition
      }

      if (matchedRole) {
        await issueDemoSession(matchedRole);
      }
    },
    [issueDemoSession]
  );

  // Detect active role from URL & preserve signed-in user session
  useEffect(() => {
    const matched = (Object.keys(ROLE_CONFIG) as Role[]).find((r) =>
      pathname.startsWith(ROLE_CONFIG[r].path)
    );
    if (matched) setActiveRole(matched);
    void syncAuthState(matched);
  }, [pathname, syncAuthState]);

  // Listen for login / register events from auth pages
  useEffect(() => {
    const onAuthChanged = () => {
      void syncAuthState();
    };
    window.addEventListener("js360-auth-changed", onAuthChanged);
    return () => window.removeEventListener("js360-auth-changed", onAuthChanged);
  }, [syncAuthState]);

  const handleSwitch = async (role: Role) => {
    setActiveRole(role);
    setAuthUser(null);
    await issueDemoSession(role);
    router.push(ROLE_CONFIG[role].path);
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      setAuthUser(null);
      router.push("/login");
    }
  };

  return (
    <div className="sticky top-0 z-[9999] bg-gray-950 border-b border-gray-800 shadow-lg">
      {/* India Tricolor strip */}
      <div
        className="h-1 w-full"
        style={{ background: "linear-gradient(to right, #FF9933 33%, #fff 33% 66%, #138808 66%)" }}
      />
      <nav
        aria-label="Primary portal navigation"
        className="flex flex-wrap items-center gap-1.5 px-3 py-2"
      >
        {/* Branding */}
        <Link href="/public" className="flex items-center gap-2 mr-2">
          <span className="text-lg">🇮🇳</span>
          <span className="font-bold text-white text-sm hidden sm:block">
            JanSamadhan <span className="text-orange-400">360</span>
          </span>
        </Link>

        {/* Divider */}
        <span className="text-gray-600 text-xs mr-1 hidden md:block">| Demo Portal:</span>

        {/* Demo Quick-Switch Role buttons */}
        {(Object.keys(ROLE_CONFIG) as Role[]).map((role) => {
          const cfg = ROLE_CONFIG[role];
          const isActive =
            activeRole === role &&
            !pathname.startsWith("/login") &&
            !pathname.startsWith("/register") &&
            !pathname.startsWith("/developer");
          return (
            <button
              key={role}
              onClick={() => void handleSwitch(role)}
              className={`
                flex items-center gap-1 px-2 py-1 rounded text-xs font-semibold
                transition-all duration-150 border
                ${
                  isActive
                    ? "bg-orange-500 border-orange-400 text-white scale-105 shadow-lg"
                    : `${cfg.color} border-transparent text-gray-200`
                }
              `}
              title={`Switch to ${cfg.label} portal`}
              aria-current={isActive ? "page" : undefined}
              aria-label={`Switch to ${cfg.label} portal`}
            >
              <span>{cfg.emoji}</span>
              <span className="hidden sm:inline">{cfg.label}</span>
            </button>
          );
        })}

        {/* Auth Status Pill + Live badge */}
        <div className="ml-auto flex items-center gap-2">
          {authUser ? (
            <div className="flex items-center gap-1.5 bg-gray-900 border border-gray-700 rounded-lg px-2.5 py-1 text-xs">
              <span className="text-gray-200 font-semibold max-w-[110px] sm:max-w-[160px] truncate">
                {authUser.name}
              </span>
              <span className="px-1.5 py-0.5 rounded bg-emerald-900/80 border border-emerald-600 text-emerald-200 text-[10px] font-bold">
                {authUser.role}
              </span>
              {authUser.role === "DEVELOPER" && (
                <Link
                  href="/developer"
                  className={`px-2 py-0.5 rounded text-[11px] font-bold flex items-center gap-1 border transition ${
                    pathname.startsWith("/developer")
                      ? "bg-emerald-600 border-emerald-400 text-white"
                      : "bg-emerald-950 hover:bg-emerald-900 border-emerald-700 text-emerald-300"
                  }`}
                  title="Open Super-Admin Developer Console"
                >
                  <Terminal className="w-3 h-3" />
                  <span>Dev Panel</span>
                </Link>
              )}
              <button
                onClick={() => void handleLogout()}
                className="ml-1 text-red-400 hover:text-red-300 font-bold flex items-center gap-1"
                title="Logout"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Logout</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1">
              <Link
                href="/login"
                className={`px-2.5 py-1 rounded text-xs font-bold flex items-center gap-1 border transition ${
                  pathname.startsWith("/login")
                    ? "bg-orange-500 border-orange-400 text-white"
                    : "bg-gray-900 hover:bg-gray-800 border-gray-700 text-gray-200"
                }`}
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Login</span>
              </Link>
              <Link
                href="/register"
                className={`px-2.5 py-1 rounded text-xs font-bold flex items-center gap-1 border transition ${
                  pathname.startsWith("/register")
                    ? "bg-orange-500 border-orange-400 text-white"
                    : "bg-emerald-900/70 hover:bg-emerald-800 border-emerald-700 text-emerald-200"
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Register</span>
              </Link>
            </div>
          )}

          {/* Live badge */}
          <div className="hidden lg:flex items-center gap-1 text-xs text-gray-400 pl-1">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
            </span>
            <span>LIVE</span>
          </div>
        </div>
      </nav>
    </div>
  );
}
