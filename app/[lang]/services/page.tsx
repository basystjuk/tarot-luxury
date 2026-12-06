import { getPublicOrg, getPublicServices } from "@/lib/public-content";
import ServicesPageClient from "./ServicesPageClient";

export default async function ServicesPage() {
  return <ServicesPageClient services={await getPublicServices()} orgItems={await getPublicOrg()} />;
}
