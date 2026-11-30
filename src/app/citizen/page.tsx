import CitizenPortalClient from "./CitizenPortalClient";
import { getComplaintsWithDetails } from "@/lib/portal-data";

export const dynamic = "force-dynamic";

export default async function CitizenPage() {
  const complaints = await getComplaintsWithDetails("desc");
  return <CitizenPortalClient initialComplaints={complaints} />;
}
