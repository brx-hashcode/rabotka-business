"use client";

import type { ReactNode } from "react";
import type { Control, FieldPath, FieldValues } from "react-hook-form";
import { IconArrowLeft, IconArrowRight } from "@tabler/icons-react";
import { Loader } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "#/components/ui/button";
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "#/components/ui/form";
import { Input } from "#/components/ui/input";
import { cn } from "#/lib/utils";
import { useWhyNot } from "#/lib/use-why-not";

/**
 * Borderless fields on the grey page tint, as the sign-in form. `dark:bg-page`:
 * the shared Input lightens itself in dark mode, which left the text fields a
 * different shade from the pickers and the size buttons beside them.
 */
export const FIELD_CLASS =
  "h-12 rounded-xl border-0 bg-page px-4 text-base shadow-none dark:bg-page md:text-[15px] focus-visible:ring-2 focus-visible:ring-whatsapp/40";

/** One labelled text input bound to react-hook-form. */
export function TextField<T extends FieldValues>({
  control,
  name,
  label,
  optional,
  hint,
  prefix,
  className,
  ...input
}: Readonly<{
  control: Control<T>;
  name: FieldPath<T>;
  label: string;
  optional?: boolean;
  hint?: string;
  /** Fixed text inside the field, before the value (a dialling code). */
  prefix?: string;
  className?: string;
}> &
  Omit<React.ComponentProps<"input">, "name" | "className">) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem className={className}>
          <FieldLabel optional={optional}>{label}</FieldLabel>
          {prefix ? (
            <div className="flex h-12 items-center rounded-xl bg-page focus-within:ring-2 focus-within:ring-whatsapp/40">
              <span className="flex h-full items-center pr-3 pl-4 font-medium text-[15px] text-muted-foreground">
                {prefix}
              </span>
              <span aria-hidden className="h-5 w-px bg-foreground/10" />
              <FormControl>
                <Input
                  {...input}
                  {...field}
                  value={field.value ?? ""}
                  className={cn(FIELD_CLASS, "min-w-0 bg-transparent pl-3 focus-visible:ring-0 dark:bg-transparent")}
                />
              </FormControl>
            </div>
          ) : (
            <FormControl>
              <Input {...input} {...field} value={field.value ?? ""} className={FIELD_CLASS} />
            </FormControl>
          )}
          {hint && <FormDescription className="text-xs">{hint}</FormDescription>}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

export function FieldLabel({ children, optional }: Readonly<{ children: ReactNode; optional?: boolean }>) {
  const t = useTranslations("signUp.form");
  return (
    <FormLabel className="font-medium text-sm">
      {children}
      {optional && <span className="font-normal text-muted-foreground"> ({t("optional")})</span>}
    </FormLabel>
  );
}

/** The title block every step opens with. */
export function StepHeading({ title, text }: Readonly<{ title: string; text: string }>) {
  return (
    <div className="space-y-2">
      <h1 className="font-semibold text-2xl tracking-tight sm:text-3xl">{title}</h1>
      <p className="text-muted-foreground">{text}</p>
    </div>
  );
}

/** Back and continue, the same on every step. */
export function StepActions({
  onBack,
  continueLabel,
  pending,
  disabled,
  reason,
  type = "submit",
  onContinue,
}: Readonly<{
  onBack?: () => void;
  continueLabel?: string;
  pending?: boolean;
  disabled?: boolean;
  /** Why it is disabled, when not just pending. */
  reason?: string;
  type?: "submit" | "button";
  onContinue?: () => void;
}>) {
  const t = useTranslations("signUp.form");
  const whyNot = useWhyNot();
  return (
    <div className={cn("flex items-center gap-3 pt-2", onBack ? "justify-between" : "justify-end")}>
      {onBack && (
        <Button type="button" variant="ghost" onClick={onBack} disabled={pending} title={whyNot([pending, "wait"])} className="h-12 rounded-full px-5 hover:bg-page sm:h-12">
          <IconArrowLeft />
          {t("back")}
        </Button>
      )}
      <Button
        type={type}
        onClick={onContinue}
        disabled={disabled || pending}
        title={whyNot([pending, "wait"], [disabled, reason ? { say: reason } : "complete"])}
        aria-busy={pending || undefined}
        className={cn(
          "h-12 min-w-44 rounded-full border-0 bg-ink px-6 text-[15px] text-white shadow-none hover:bg-ink/90 hover:brightness-100 sm:h-12 sm:text-[15px]",
          // Waiting is not unavailable: full strength while it loads.
          pending && "disabled:opacity-100",
        )}
        variant="ghost"
      >
        {/* Not Button's `loading`: its spinner takes the ghost variant's dark
            text colour, invisible on this ink button. */}
        {pending ? (
          <Loader aria-label={t("loading")} className="size-5 animate-spin text-white opacity-100" />
        ) : (
          <>
            {continueLabel ?? t("continue")}
            <IconArrowRight />
          </>
        )}
      </Button>
    </div>
  );
}

/** A server error under the form, in a tinted block. */
export function FormError({ message }: Readonly<{ message: string | null }>) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-xl bg-destructive/8 px-4 py-3 text-destructive text-sm">
      {message}
    </p>
  );
}
