import { refereeServer } from "#/lib/api/careers-server";
import { logoIcon } from "#/lib/seo/logo-icon";

/** The tab of a referee's page shows the logo of the business asking. */
export default async function Icon({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const view = await refereeServer(token);
  return logoIcon(view?.business.logoUrl);
}
