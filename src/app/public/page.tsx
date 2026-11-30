// Public Portal server page — fetches serialized data using shared typed projection
import PublicPortalClient from "./PublicPortalClient";
import { getPublicPortalData } from "@/lib/portal-data";

export const dynamic = "force-dynamic";

export default async function PublicPortalPage() {
  const { complaints, officers, tenders } = await getPublicPortalData();
  return <PublicPortalClient complaints={complaints} officers={officers} tenders={tenders} />;
}
