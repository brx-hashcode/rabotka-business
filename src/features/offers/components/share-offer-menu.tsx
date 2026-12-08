"use client";

import { useTranslations } from "next-intl";
import {
  IconBrandFacebook,
  IconBrandLinkedin,
  IconBrandTiktok,
  IconPhoto,
  IconPrinter,
  IconBrandWhatsapp,
  IconLink,
  IconShare,
  IconUsersGroup,
} from "@tabler/icons-react";
import { useState } from "react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu";
import { PreviewSheet } from "#/components/preview-sheet";
import { appConfig } from "#/config";
import { useOfferShare } from "../use-offer-share";
import { LinkedinPostDialog, type LinkedinOffer } from "./linkedin-post-dialog";
import { ReferralLinksDialog } from "./referral-links-dialog";

const ITEM = "cursor-pointer gap-2.5 rounded-xl px-3 py-2.5 text-sm focus:bg-page";

/**
 * Where the offer's public page goes, for anyone not on Rabotka. Each network's
 * link says where it was shared, so the candidates it brings are counted there.
 */
export function ShareOfferMenu({ slug, offer }: Readonly<{ slug: string; offer: LinkedinOffer }>) {
  const { id: offerId, reference, title } = offer;
  // Each network with the offer's details and its tagged link (use-offer-share.ts).
  const share = useOfferShare(slug, offer);
  const t = useTranslations("offers.share");

  const [posterOpen, setPosterOpen] = useState(false);
  // The poster as an image, in the feed's portrait size (4:5).
  const [visualOpen, setVisualOpen] = useState(false);
  // LinkedIn: published from the recruiter's account, or its share box (the dialog decides).
  const [linkedinOpen, setLinkedinOpen] = useState(false);
  // « Liens de cooptation »: each colleague's own link, their candidates named.
  const [referralsOpen, setReferralsOpen] = useState(false);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger className="inline-flex h-10 items-center gap-2 rounded-full bg-page px-4 font-medium text-sm outline-none hover:bg-page/70">
          <IconShare className="size-4" />
          {t("share")}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64 rounded-2xl border-0 bg-card p-2 shadow-soft">
          <DropdownMenuItem
            className={ITEM}
            onSelect={() => setLinkedinOpen(true)}
          >
            <IconBrandLinkedin className="size-4 text-[#0a66c2]" />
            LinkedIn
          </DropdownMenuItem>
          <DropdownMenuItem
            className={ITEM}
            onSelect={share.whatsapp}
          >
            <IconBrandWhatsapp className="size-4 text-[#1ebe5b]" />
            WhatsApp
          </DropdownMenuItem>
          <DropdownMenuItem
            className={ITEM}
            onSelect={share.facebook}
          >
            <IconBrandFacebook className="size-4 text-[#1877f2]" />
            Facebook
          </DropdownMenuItem>
          <DropdownMenuItem className={ITEM} onSelect={share.tiktok}>
            <IconBrandTiktok className="size-4" />
            TikTok
          </DropdownMenuItem>
          <DropdownMenuItem className={ITEM} onSelect={() => void share.copyLink()}>
            <IconLink className="size-4" />
            {t("copyLink")}
          </DropdownMenuItem>
          <DropdownMenuItem className={ITEM} onSelect={() => setReferralsOpen(true)}>
            <IconUsersGroup className="size-4" />
            {t("referrals")}
          </DropdownMenuItem>
          <DropdownMenuItem className={ITEM} onSelect={() => setPosterOpen(true)}>
            <IconPrinter className="size-4" />
            {t("poster")}
          </DropdownMenuItem>
          <DropdownMenuItem className={ITEM} onSelect={() => setVisualOpen(true)}>
            <IconPhoto className="size-4" />
            {t("visual")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <LinkedinPostDialog
        open={linkedinOpen}
        onOpenChange={setLinkedinOpen}
        slug={slug}
        offer={offer}
      />
      <ReferralLinksDialog open={referralsOpen} onOpenChange={setReferralsOpen} slug={slug} offer={offer} />
      {/* Read, downloaded and printed from the drawer, like the dashboard's report. */}
      <PreviewSheet
        open={posterOpen}
        onOpenChange={setPosterOpen}
        title={t("poster")}
        subtitle={title}
        src={`${appConfig.apiUrl}/business/me/job-offers/${encodeURIComponent(offerId)}/poster.pdf`}
        kind="pdf"
        fileName={t("posterFile", { reference })}
        unavailable={t("posterFailed")}
      />
      <PreviewSheet
        open={visualOpen}
        onOpenChange={setVisualOpen}
        title={t("visual")}
        subtitle={title}
        src={`${appConfig.apiUrl}/business/me/job-offers/${encodeURIComponent(offerId)}/poster.png?format=post`}
        kind="image"
        fileName={t("visualFile", { reference })}
        unavailable={t("posterFailed")}
      />
    </>
  );
}
