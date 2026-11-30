import OfficerPortalClient from "./OfficerPortalClient";
import { getOfficerPortalData } from "@/lib/portal-data";

export const dynamic = "force-dynamic";

export default async function OfficerPage() {
  const { officers, complaints } = await getOfficerPortalData();
  return <OfficerPortalClient initialOfficers={officers} initialComplaints={complaints} />;
}
