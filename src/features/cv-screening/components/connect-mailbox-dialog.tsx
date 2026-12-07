"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { IconAlertTriangle, IconCheck, IconExternalLink, IconEye, IconEyeOff, IconKey, IconMail, IconSearch, IconServer } from "@tabler/icons-react";
import type { ReactNode } from "react";

import { ActionDialog } from "#/components/action-dialog";
import { Switch } from "#/components/ui/switch";
import { Input } from "#/components/ui/input";
import { MailHostTile } from "#/components/mail-provider-logos";
import { useFriendlyError } from "#/lib/api/use-friendly-error";
import { useWhyNot } from "#/lib/use-why-not";
import { connectMailbox, mailboxesKey } from "#/lib/api/mailbox-controller";
import { cn } from "#/lib/utils";
import { connectErrorCode, domainOf, hostGuide, MAIL_HOSTS, serviceOf, type MailHost } from "../mail-services";

const FIELD = "h-12 rounded-xl border-0 bg-page px-4 shadow-none";

/** « Je ne sais pas » finds the server from the address; « Autre serveur » takes it typed. */
type HostChoice = MailHost | "auto" | "other";

/**
 * « Connecter votre messagerie »: an address and its password, checked by the
 * server logging in once. For the services that refuse the usual password
 * (Gmail, Yahoo, iCloud…), the dialog says so as soon as the address is typed,
 * with the page where an application password is made.
 *
 * A company address does not say where its mail is: the business picks its
 * host (Google Workspace, Zoho, OVH…), or leaves « Je ne sais pas » and the
 * server looks it up, or types the server in « Autre serveur ».
 */
export function ConnectMailboxDialog({
  open,
  onOpenChange,
  email: initialEmail = "",
  onConnected,
}: Readonly<{
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Reconnecting: the address it had. */
  email?: string;
  onConnected: (mailbox: { id: string; email: string }) => void;
}>) {
  const t = useTranslations("cv.mail.connect");
  const friendlyError = useFriendlyError();
  const whyNot = useWhyNot();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [choice, setChoice] = useState<HostChoice>("auto");
  const [host, setHost] = useState("");
  const [port, setPort] = useState<993 | 143>(993);
  const [error, setError] = useState<string | null>(null);
  // Private unless asked (a personal address must never be shared by accident);
  // a reconnection keeps what it was.
  const [shared, setShared] = useState(false);
  const reconnecting = initialEmail !== "";

  // A personal address (gmail.com…) says its service; a company one, the host picked.
  const company = domainOf(email.trim()) !== null && serviceOf(email) === null;
  const picked = company && choice !== "auto" && choice !== "other" ? choice : null;
  const service = picked ? hostGuide(picked) : serviceOf(email);
  const guide = service && typeof service !== "string" ? service : null;
  const unsupported = typeof service === "string" ? service : null;
  const otherServer = company && choice === "other";
  const valid = domainOf(email.trim()) !== null && password.length > 0 && !unsupported && (!otherServer || host.trim().length > 0);

  const connect = useMutation({
    mutationFn: () =>
      connectMailbox({
        email: email.trim(),
        // An application password is shown in groups (« abcd efgh … »): the spaces are not part of it.
        password: guide?.appPassword ? password.replace(/\s+/g, "") : password,
        ...(otherServer && host.trim() ? { host: host.trim(), port } : {}),
        ...(picked ? { provider: picked } : {}),
        ...(reconnecting ? {} : { shared }),
      }),
    onSuccess: async (box) => {
      setPassword("");
      setError(null);
      await queryClient.invalidateQueries({ queryKey: mailboxesKey });
      onOpenChange(false);
      onConnected(box);
    },
    onError: (err) => {
      const code = connectErrorCode(err);
      setError(code ? t(`errors.${code}`) : friendlyError(err, t("failed")));
    },
  });

  const pick = (next: HostChoice) => {
    setChoice(next);
    setError(null);
  };

  const submit = () => {
    if (valid && !connect.isPending) connect.mutate();
  };

  return (
    <ActionDialog
      open={open}
      onOpenChange={(next) => {
        if (connect.isPending) return;
        if (!next) {
          setPassword("");
          setError(null);
        }
        onOpenChange(next);
      }}
      wide
      icon={<IconMail className="size-5" />}
      title={t("title")}
      description={t("text")}
      confirmLabel={connect.isPending ? t("checking") : t("confirm")}
      confirmDisabled={!valid}
      pending={connect.isPending}
      onConfirm={submit}
    >
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <Input
          type="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setError(null);
          }}
          placeholder={t("emailPlaceholder")}
          aria-label={t("email")}
          // Not the Rabotka login: Chrome would fill in the saved Rabotka (or
          // previous mailbox) account.
          autoComplete="off"
          maxLength={254}
          className={FIELD}
        />

        {company && (
          <div role="radiogroup" aria-label={t("hostLabel")} className="space-y-2">
            <p className="px-1 font-medium text-muted-foreground text-xs">{t("hostLabel")}</p>
            <div className="grid grid-cols-3 gap-2">
              {MAIL_HOSTS.map((h) => (
                <HostOption key={h.value} selected={choice === h.value} onSelect={() => pick(h.value)} icon={<MailHostTile host={h.value} />}>
                  {h.label}
                </HostOption>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <HostOption row selected={choice === "auto"} onSelect={() => pick("auto")} icon={<IconSearch className="size-4" />}>
                {t("hostAuto")}
              </HostOption>
              <HostOption row selected={choice === "other"} onSelect={() => pick("other")} icon={<IconServer className="size-4" />}>
                {t("otherServer")}
              </HostOption>
            </div>
          </div>
        )}

        {otherServer && (
          <div className="space-y-2">
            <div className="flex gap-2">
              <Input
                value={host}
                onChange={(e) => {
                  setHost(e.target.value);
                  setError(null);
                }}
                placeholder={t("hostPlaceholder")}
                aria-label={t("host")}
                autoComplete="off"
                maxLength={253}
                className={cn(FIELD, "flex-1")}
              />
              <div role="radiogroup" aria-label={t("port")} className="flex shrink-0 gap-1 rounded-xl bg-page p-1">
                {([993, 143] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    role="radio"
                    aria-checked={port === p}
                    onClick={() => setPort(p)}
                    className={cn(
                      "h-10 rounded-lg px-3 font-medium text-sm tabular-nums",
                      port === p ? "bg-card text-foreground" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
            <p className="px-1 text-muted-foreground text-xs">{t("otherServerHint")}</p>
          </div>
        )}

        {unsupported ? (
          <p className="flex items-start gap-2.5 rounded-2xl bg-chip-amber p-3.5 text-chip-amber-foreground text-sm">
            <IconAlertTriangle className="mt-0.5 size-4 shrink-0" />
            {t(`unsupported.${unsupported}`)}
          </p>
        ) : guide ? (
          <div className="space-y-2 rounded-2xl bg-page p-3.5 text-sm">
            <p className="flex items-center gap-2 font-medium">
              <IconKey className="size-4 shrink-0" />
              {guide.appPassword ? t("appPassword.title", { service: guide.label }) : t("appPassword.ifTwoStep", { service: guide.label })}
            </p>
            {guide.appPassword && (
              <ol className="list-decimal space-y-0.5 pl-5 text-muted-foreground">
                <li>{t(`appPassword.steps.${guide.service === "gmail" ? "gmailTwoStep" : "twoStep"}`)}</li>
                <li>{t("appPassword.steps.create")}</li>
                <li>{t("appPassword.steps.paste")}</li>
              </ol>
            )}
            <a
              href={guide.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 font-medium underline underline-offset-2 hover:no-underline"
            >
              {t("appPassword.open", { service: guide.label })}
              <IconExternalLink className="size-3.5" />
            </a>
          </div>
        ) : null}

        <div className="relative">
          <Input
            type={showPassword ? "text" : "password"}
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setError(null);
            }}
            placeholder={guide?.appPassword ? t("appPasswordPlaceholder") : t("passwordPlaceholder")}
            aria-label={t("password")}
            // Not this site's password. Chrome ignores "off" on a password
            // field and fills the saved one in; "new-password" stops that.
            autoComplete="new-password"
            data-1p-ignore
            data-lpignore="true"
            maxLength={200}
            disabled={!!unsupported}
            title={whyNot([!!unsupported, { say: unsupported ? t(`unsupported.${unsupported}`) : "" }])}
            className={cn(FIELD, "pr-12")}
          />
          {!unsupported && (
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? t("hidePassword") : t("showPassword")}
              aria-pressed={showPassword}
              title={showPassword ? t("hidePassword") : t("showPassword")}
              className="-translate-y-1/2 absolute top-1/2 right-2 flex size-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-card hover:text-foreground"
            >
              {showPassword ? <IconEyeOff className="size-4" /> : <IconEye className="size-4" />}
            </button>
          )}
        </div>

        {!reconnecting && !unsupported && (
          <label className="flex cursor-pointer items-center gap-3 rounded-2xl bg-page p-3">
            <span className="min-w-0 flex-1">
              <span className="block font-medium text-sm">{t("share")}</span>
              <span className="block text-muted-foreground text-xs">{t("shareHint")}</span>
            </span>
            <Switch checked={shared} onCheckedChange={setShared} />
          </label>
        )}

        {error && (
          <p role="alert" className="rounded-2xl bg-destructive/10 px-4 py-3 text-destructive text-sm">
            {error}
          </p>
        )}

        <p className="px-1 text-muted-foreground text-xs">{t("privacy")}</p>
        {/* Enter in a field submits. */}
        <button type="submit" hidden aria-hidden tabIndex={-1} />
      </form>
    </ActionDialog>
  );
}

/** One host to pick: a logo tile over its name, or (`row`) an icon beside it. */
function HostOption({
  selected,
  onSelect,
  icon,
  row = false,
  children,
}: Readonly<{ selected: boolean; onSelect: () => void; icon: ReactNode; row?: boolean; children: ReactNode }>) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        "relative flex min-w-0 items-center rounded-2xl text-left transition-colors",
        row ? "gap-2.5 px-3 py-2.5" : "flex-col justify-center gap-2 px-2 py-3 text-center",
        selected ? "bg-selected text-selected-foreground ring-2 ring-brand-lime" : "bg-page hover:bg-page/70",
      )}
    >
      {row ? (
        <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-xl", selected ? "bg-brand-lime text-brand-lime-foreground" : "bg-card text-muted-foreground")}>
          {icon}
        </span>
      ) : (
        icon
      )}
      <span className={cn("min-w-0 font-medium leading-tight", row ? "flex-1 text-sm" : "w-full truncate text-xs")}>{children}</span>
      {selected && !row && (
        <span aria-hidden className="absolute top-1.5 right-1.5 flex size-4 items-center justify-center rounded-full bg-brand-lime text-brand-lime-foreground">
          <IconCheck className="size-3" stroke={3} />
        </span>
      )}
    </button>
  );
}
