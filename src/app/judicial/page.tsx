import JudicialPortalClient from "./JudicialPortalClient";
import { getComplaintsWithDetails } from "@/lib/portal-data";

export const dynamic = "force-dynamic";

export default async function JudicialPage() {
  const complaints = await getComplaintsWithDetails("asc", { verifyChain: true });
  return <JudicialPortalClient initialComplaints={complaints} />;
}
