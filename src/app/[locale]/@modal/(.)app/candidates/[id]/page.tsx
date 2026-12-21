import { NextIntlClientProvider } from "next-intl";

import { CandidateDialog } from "#/features/candidates/components/candidate-dialog";
import { allClientMessages } from "#/i18n/client-messages";

/**
 * /app/candidates/[id] reached by a link inside the app: a dialog over the
 * page. The slot sits beside the space's layout, not inside it: it brings
 * the space's copy itself.
 */
export default async function CandidateModal({ params }: Readonly<{ params: Promise<{ id: string }> }>) {
  const { id } = await params;
  return (
    <NextIntlClientProvider messages={await allClientMessages()}>
      <CandidateDialog workerId={id} />
    </NextIntlClientProvider>
  );
}
