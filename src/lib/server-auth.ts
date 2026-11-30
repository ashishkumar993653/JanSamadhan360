import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import {
  ROLE_REDIRECT_MAP,
  SESSION_COOKIE_NAME,
  SessionRole,
  verifySignedSessionToken,
} from "@/lib/auth";

/** Server-component guard. API routes must still enforce authorization independently. */
export async function requirePageRole(allowedRoles: SessionRole[]) {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const session = verifySignedSessionToken(token);

  if (!session) redirect("/login");
  if (!allowedRoles.includes(session.role)) {
    redirect(ROLE_REDIRECT_MAP[session.role] ?? "/login");
  }

  if (!session.userId) {
    if (process.env.NODE_ENV !== "development") redirect("/login");
    return { ...session, officerId: null, contractorId: null }; // Development-only demo portal session.
  }

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { role: true, officerId: true, contractorId: true },
  });
  if (!user || user.role !== session.role) redirect("/login");

  if (session.role === "OFFICER" && !user.officerId) redirect("/login");
  if (session.role === "CONTRACTOR" && !user.contractorId) redirect("/login");

  return { ...session, officerId: user.officerId, contractorId: user.contractorId };
}
