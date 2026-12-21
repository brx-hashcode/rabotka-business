import { OfferLanguage } from "#/features/careers/components/offer-language";
import { interviewLanguageServer } from "#/lib/api/careers-server";

/** What the invitation and practice pages read (and the pieces they share with the pay page). */
const NAMESPACES = [
  "interviewInvite",
  "interviewPractice",
  "common",
  "ui",
  "subscription.pay",
  "subscription.dialog",
  "subscription.country",
];

/**
 * An interview invitation's pages speak the interview's language (its
 * offer's), as its e-mails do, not the visitor's.
 */
export default async function Layout({ children, params }: LayoutProps<"/[locale]/interview/[token]">) {
  const { token } = await params;
  return (
    <OfferLanguage language={await interviewLanguageServer(token)} namespaces={NAMESPACES}>
      {children}
    </OfferLanguage>
  );
}
