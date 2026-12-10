import { careersCompanyServer } from "#/lib/api/careers-server";
import { logoIcon } from "#/lib/seo/logo-icon";

/** The tab of a business's careers pages (the company, its offers, the application form) shows its logo. */
export default async function Icon({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const page = await careersCompanyServer(slug);
  return logoIcon(page?.company.logoUrl);
}
