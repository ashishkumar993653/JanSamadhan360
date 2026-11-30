import ContractorPortalClient from "./ContractorPortalClient";
import { getContractorPortalData } from "@/lib/portal-data";

export const dynamic = "force-dynamic";

export default async function ContractorPage() {
  const contractors = await getContractorPortalData();
  return <ContractorPortalClient initialContractors={contractors} />;
}
