import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole, SessionRole, SessionPayload } from "@/lib/auth";

export interface ActiveAccount {
  id: string;
  role: string;
  name: string;
  officerId: string | null;
  contractorId: string | null;
}

/**
 * API-route authorization that validates both the signed session and its current
 * database account. Revoked/deleted/downgraded accounts cannot keep using an
 * otherwise-valid cookie until its expiry. Development demo sessions have no DB user.
 */
export async function requireActiveRole(
  req: Request,
  allowedRoles: SessionRole[]
): Promise<
  | { ok: true; session: SessionPayload; account: ActiveAccount | null }
  | { ok: false; response: NextResponse }
> {
  const auth = requireRole(req, allowedRoles);
  if (!auth.ok) return auth;

  if (!auth.session.userId) {
    return { ok: true, session: auth.session, account: null };
  }

  const account = await prisma.user.findUnique({
    where: { id: auth.session.userId },
    select: { id: true, name: true, role: true, officerId: true, contractorId: true },
  });

  if (!account || account.role !== auth.session.role) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Account session is no longer valid. Please sign in again." },
        { status: 401 }
      ),
    };
  }

  if (auth.session.role === "OFFICER" && !account.officerId) {
    return {
      ok: false,
      response: NextResponse.json({ error: "No officer profile is linked to this account." }, { status: 403 }),
    };
  }
  if (auth.session.role === "CONTRACTOR" && !account.contractorId) {
    return {
      ok: false,
      response: NextResponse.json({ error: "No contractor profile is linked to this account." }, { status: 403 }),
    };
  }

  return { ok: true, session: auth.session, account };
}
