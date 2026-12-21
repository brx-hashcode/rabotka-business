import { candidateStatusServer } from "#/lib/api/careers-server";
import { logoIcon } from "#/lib/seo/logo-icon";

/** The tab of a candidate's status page and of its « Test pratique » shows the business's logo. */
export default async function Icon({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const view = await candidateStatusServer(token);
  return logoIcon(view?.business.logoUrl);
}
