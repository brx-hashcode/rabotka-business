"use client";

import { useEffect, useMemo, useRef } from "react";
import { useTranslations } from "next-intl";
import { IconPhotoPlus, IconTrash } from "@tabler/icons-react";
import { toast } from "sonner";

import { MAX_COVER_BYTES, type CoverPick } from "../offer-cover";

/**
 * « Photo de l'offre », optional: picked here, sent once the offer is saved.
 * Without one, the careers page's cover stands in on the offer's card.
 */
export function OfferCoverField({ value, onChange }: Readonly<{ value: CoverPick; onChange: (v: CoverPick) => void }>) {
  const t = useTranslations("offers.form.cover");
  const tf = useTranslations("offers.form");
  const input = useRef<HTMLInputElement>(null);
  // A picked file is shown from the device until it is sent.
  const local = useMemo(() => (value.file ? URL.createObjectURL(value.file) : null), [value.file]);
  useEffect(() => () => void (local && URL.revokeObjectURL(local)), [local]);
  const shown = local ?? value.url;

  return (
    <div className="space-y-2">
      <p className="font-medium text-sm">
        {t("title")} <span className="font-normal text-muted-foreground">({tf("optional")})</span>
      </p>
      {shown ? (
        <div className="relative overflow-hidden rounded-2xl">
          {/* eslint-disable-next-line @next/next/no-img-element -- the business's own photo, or one not sent yet */}
          <img src={shown} alt="" className="aspect-[16/9] w-full object-cover sm:aspect-[21/9]" />
          <div className="absolute right-3 bottom-3 flex gap-2">
            <button
              type="button"
              onClick={() => input.current?.click()}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-card/90 px-3.5 font-medium text-sm backdrop-blur"
            >
              <IconPhotoPlus className="size-4" />
              {t("change")}
            </button>
            <button
              type="button"
              aria-label={t("remove")}
              title={t("remove")}
              onClick={() => onChange({ file: null, url: null })}
              className="inline-flex size-9 items-center justify-center rounded-full bg-card/90 backdrop-blur"
            >
              <IconTrash className="size-4" />
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => input.current?.click()}
          className="flex aspect-[21/9] w-full flex-col items-center justify-center gap-2 rounded-2xl bg-page text-muted-foreground transition-colors hover:text-foreground"
        >
          <span className="flex size-11 items-center justify-center rounded-full bg-card">
            <IconPhotoPlus className="size-5" />
          </span>
          <span className="font-medium text-foreground text-sm">{t("add")}</span>
          <span className="text-xs">{t("format")}</span>
        </button>
      )}
      <p className="text-muted-foreground text-xs">{t("hint")}</p>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          if (file.size > MAX_COVER_BYTES) toast.error(t("tooBig"));
          else onChange({ file, url: value.url });
        }}
      />
    </div>
  );
}
