"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { IconLock } from "@tabler/icons-react";
import { Loader } from "lucide-react";
import { toast } from "sonner";

import { Bone } from "#/components/page-skeletons";
import { formatMoney } from "#/features/money/money";
import { MobileMoneyFields } from "#/features/subscription/components/mobile-money-fields";
import { PaymentStatus, REQUEST_SECONDS, type PaymentPhase } from "#/features/subscription/components/payment-dialog";
import { useMobileMoney } from "#/features/subscription/use-mobile-money";
import { buyPractice, getPracticeState, practiceStateKey, type PracticeState } from "#/lib/api/interview-practice-controller";
import { getPaymentByToken, initiatePayment } from "#/lib/api/payment-controller";
import { useWhyNot } from "#/lib/use-why-not";
import { PracticeActions, practiceHref } from "./practice-actions";
import { PracticeHeader } from "./practice-header";
import { practiceAction, purchaseArrived } from "./practice-state";
import { usePracticeError } from "./use-practice-error";

/** The practice state is asked this often while the phone validates. */
const POLL_MS = 4000;

/**
 * One more session, paid by mobile money without an account, on a page of its
 * own: the network and the number (the business pay page's own pieces), then
 * the request validated on the phone, in place of the form. Paid shows as one
 * more session bought in the practice state; a refusal, as `failureReason` on
 * the request. With nothing to pay (a free session left, closed, the daily
 * cap), the page says what can be done instead.
 */
export function PracticePayPage({ token }: Readonly<{ token: string }>) {
  const t = useTranslations("interviewPractice");
  const state = useQuery({ queryKey: practiceStateKey(token), queryFn: () => getPracticeState(token) });
  const [phase, setPhase] = useState<PaymentPhase | null>(null);
  const practiceError = usePracticeError();
  const s = state.data;
  // Once a payment is under way the state stops asking to pay: the outcome stays.
  const mustPay = phase !== null || (s ? practiceAction(s).kind === "pay" : false);

  return (
    <main className="min-h-svh bg-page px-4 py-6 sm:py-12">
      <div className="mx-auto w-full max-w-lg space-y-5">
        <PracticeHeader href={practiceHref(token)} label={t("pay.back")} />

        {state.isPending ? (
          <section className="space-y-4 rounded-3xl bg-card p-6 sm:p-8">
            <Bone className="h-8 w-2/3 rounded-xl" />
            <Bone className="h-16 rounded-2xl" />
            <Bone className="h-40 rounded-2xl" />
          </section>
        ) : state.isError || !s ? (
          <section className="space-y-4 rounded-3xl bg-card p-6 text-center sm:p-8">
            <p className="text-destructive text-sm">{practiceError(state.error, t("pay.prepareFailed"))}</p>
            <button
              type="button"
              onClick={() => void state.refetch()}
              className="inline-flex h-11 items-center rounded-full bg-ink px-6 font-medium text-sm text-white hover:bg-ink/90"
            >
              {t("retry")}
            </button>
          </section>
        ) : mustPay && s.price ? (
          <PayForm token={token} price={s.price} phase={phase} setPhase={setPhase} />
        ) : (
          <section className="space-y-5 rounded-3xl bg-card p-6 sm:p-8">
            <div className="space-y-1.5">
              <h1 className="font-semibold text-2xl tracking-tight">{t("pay.title")}</h1>
              <p className="text-muted-foreground text-sm">{t("pay.nothingToPay")}</p>
            </div>
            <PracticeActions token={token} state={s} />
          </section>
        )}
      </div>
    </main>
  );
}

function PayForm({
  token,
  price,
  phase,
  setPhase,
}: Readonly<{
  token: string;
  price: NonNullable<PracticeState["price"]>;
  phase: PaymentPhase | null;
  setPhase: (phase: PaymentPhase | null) => void;
}>) {
  const t = useTranslations("interviewPractice.pay");
  const tp = useTranslations("subscription.pay");
  const tc = useTranslations("interviewPractice.card");
  const locale = useLocale();
  const whyNot = useWhyNot();
  const practiceError = usePracticeError();
  const queryClient = useQueryClient();
  // The payment request: the backend hands back the pending one when there is
  // one, so a reload or a second visit never makes a second request.
  const request = useQuery({
    queryKey: ["interview-practice", token, "pay-request"],
    queryFn: () => buyPractice(token),
    retry: false,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
  const payToken = request.data?.payToken ?? null;
  const payment = useQuery({
    queryKey: ["payment", payToken],
    queryFn: () => getPaymentByToken(payToken as string),
    enabled: !!payToken,
    retry: false,
  });
  const mm = useMobileMoney(payment.data?.payerCountry ?? null, payment.data?.gateway);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [sentAt, setSentAt] = useState(0);
  const [phoneLabel, setPhoneLabel] = useState("");
  const [failure, setFailure] = useState<string | null>(null);
  // Sessions bought before paying: one more is this payment's.
  const boughtBefore = useRef(0);
  const loading = request.isPending || payment.isPending;
  const failed = request.isError ? request.error : payment.isError ? payment.error : null;

  // The chosen network's own amount when it charges in another currency
  // (dollars in the DRC), as the backend priced it; else the price as written.
  const charge = payment.data?.prices?.find((p) => p.currency === mm.selected?.currency);
  const amount =
    charge && mm.selected?.currency && mm.selected.currency !== price.currency
      ? formatMoney(charge.amount, charge.currency, locale)
      : price.label;

  async function pay() {
    if (!payToken) return;
    const payer = mm.read();
    if (!payer.ok) return setError(payer.error);
    setError(null);
    setSending(true);
    const now = queryClient.getQueryData<PracticeState>(practiceStateKey(token));
    boughtBefore.current = now?.bought ?? 0;
    try {
      await initiatePayment(payToken, { phone: payer.phone, ...(payer.operator ? { operator: payer.operator } : {}) });
      setFailure(null);
      setPhoneLabel(payer.label);
      setSentAt(Date.now());
      setPhase("waiting");
    } catch (err) {
      setError(practiceError(err, t("launchFailed")));
    } finally {
      setSending(false);
    }
  }

  // While the phone validates: the practice state tells when the session is
  // bought; the request tells a refusal. Past its lifetime, it has expired.
  useEffect(() => {
    if (phase !== "waiting" || !payToken) return;
    let paid = false;
    const timer = setInterval(async () => {
      const state = await queryClient
        .fetchQuery({ queryKey: practiceStateKey(token), queryFn: () => getPracticeState(token), staleTime: 0 })
        .catch(() => undefined);
      if (purchaseArrived(boughtBefore.current, state)) {
        // Spent: the next purchase asks for a request of its own.
        queryClient.removeQueries({ queryKey: ["interview-practice", token, "pay-request"] });
        return setPhase("approved");
      }
      try {
        const p = await getPaymentByToken(payToken);
        if (p.status === "REJECTED") {
          setFailure(p.failureReason ?? null);
          return setPhase("failed");
        }
      } catch {
        // Paid requests are no longer served: the session is on its way.
        paid = true;
      }
      if (!paid && Date.now() - sentAt > REQUEST_SECONDS * 1000) setPhase("expired");
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [phase, payToken, token, queryClient, sentAt, setPhase]);

  if (phase !== null) {
    return (
      <PaymentStatus
        phase={phase}
        amount={amount}
        phone={phoneLabel}
        operator={mm.selected}
        sentAt={sentAt}
        planName={null}
        failureText={failure}
        approvedText={t("approved")}
        approvedActions={
          <Link
            href={practiceHref(token)}
            className="h-12 flex-1 rounded-full bg-ink px-4 font-medium text-white leading-[3rem] hover:bg-ink/90"
          >
            {tc("start")}
          </Link>
        }
        onClose={() => {
          // Back to the form; a validation made anyway still counts.
          if (phase === "waiting") toast(t("closedWhileWaiting"));
          setPhase(null);
        }}
        onResend={() => {
          setPhase(null);
          void pay();
        }}
      />
    );
  }

  return (
    <section className="overflow-hidden rounded-3xl bg-card">
      <div className="space-y-6 px-5 pt-7 pb-6 sm:px-8">
        <div className="space-y-1.5">
          <h1 className="font-semibold text-2xl tracking-tight">{t("title")}</h1>
          <p className="text-muted-foreground text-sm">{t("text")}</p>
        </div>
        <div className="flex items-baseline justify-between rounded-2xl bg-page p-4">
          <span className="font-medium">{t("total")}</span>
          <span className="font-semibold text-2xl tracking-tight">{amount}</span>
        </div>
        {loading && !failed ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Bone className="h-20 rounded-2xl" />
              <Bone className="h-20 rounded-2xl" />
            </div>
            <Bone className="h-14 rounded-2xl" />
          </div>
        ) : failed ? (
          <div className="space-y-3">
            <p className="rounded-2xl bg-destructive/8 px-4 py-3 text-destructive text-sm">{practiceError(failed, t("prepareFailed"))}</p>
            <button
              type="button"
              onClick={() => void (request.isError ? request.refetch() : payment.refetch())}
              className="inline-flex h-11 items-center rounded-full bg-page px-5 font-medium text-sm hover:bg-page/70"
            >
              {t("retryPrepare")}
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            <MobileMoneyFields mm={mm} idPrefix="practice-pay" onCountry={() => setError(null)} onSubmit={() => void pay()} />
            {error && <p className="rounded-2xl bg-destructive/8 px-4 py-3 text-destructive text-sm">{error}</p>}
          </div>
        )}
      </div>
      <div className="space-y-3 bg-page/60 px-5 py-5 sm:px-8">
        <button
          type="button"
          onClick={() => void pay()}
          disabled={sending || !mm.available || loading || !!failed}
          title={whyNot([sending, "wait"], [mm.gateways.isPending || loading, "loading"], [!mm.available, { say: tp("unavailable") }])}
          className="inline-flex h-14 w-full items-center justify-center gap-2 rounded-full bg-ink font-semibold text-base text-white transition-colors hover:bg-ink/90 disabled:opacity-60"
        >
          {sending ? (
            <Loader className="size-5 animate-spin" />
          ) : (
            <>
              <IconLock className="size-5" />
              {t("pay", { amount })}
            </>
          )}
        </button>
        <p className="text-center text-muted-foreground text-xs">
          {!mm.gateways.isPending && !mm.available ? tp("unavailable") : tp("nothingCharged")}
        </p>
      </div>
    </section>
  );
}
