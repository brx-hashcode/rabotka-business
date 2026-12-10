"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useMutation, useQuery } from "@tanstack/react-query";
import { IconPlayerPlayFilled } from "@tabler/icons-react";
import { Loader } from "lucide-react";

import { DescriptionText } from "#/features/careers/components/description-text";
import { answerTranscriptKey, fetchAnswerFile, getAnswerTranscript } from "#/lib/api/answer-files-controller";
import { useFriendlyError } from "#/lib/api/use-friendly-error";
import { useWhyNot } from "#/lib/use-why-not";

/** A transcript being written: asked again now and then, until it is. */
const PENDING_POLL = 20_000;

/**
 * A « Réponse vocale »: the candidate's recording, loaded when « Écouter » is
 * pressed (the whole file, played from memory: Safari cannot play it from
 * the API), and its transcript under it.
 */
export function AudioAnswer({ fileId }: Readonly<{ fileId: string }>) {
  const t = useTranslations("offers.audioAnswer");
  const friendlyError = useFriendlyError();
  const whyNot = useWhyNot();
  const [src, setSrc] = useState<string | null>(null);
  const made = useRef<string | null>(null);
  const transcript = useQuery({
    queryKey: answerTranscriptKey(fileId),
    queryFn: () => getAnswerTranscript(fileId),
    refetchInterval: (q) => (q.state.data?.status === "PENDING" ? PENDING_POLL : false),
  });
  const load = useMutation({
    mutationFn: () => fetchAnswerFile(fileId),
    onSuccess: (blob) => {
      if (made.current) URL.revokeObjectURL(made.current);
      made.current = URL.createObjectURL(blob);
      setSrc(made.current);
    },
  });

  // The recording is let go with the answer.
  useEffect(() => {
    const held = made;
    return () => {
      if (held.current) URL.revokeObjectURL(held.current);
    };
  }, []);

  const tr = transcript.data;
  const text = tr?.text?.trim() ?? "";

  return (
    <div className="mt-1.5 w-full space-y-2.5 rounded-xl bg-page p-3 font-normal">
      {src ? (
        <audio controls autoPlay src={src} className="h-10 w-full" />
      ) : (
        <button
          type="button"
          onClick={() => load.mutate()}
          disabled={load.isPending}
          title={whyNot([load.isPending, "wait"])}
          className="inline-flex h-9 items-center gap-2 rounded-full bg-card px-4 font-medium text-sm hover:bg-card/70 disabled:opacity-60"
        >
          {load.isPending ? <Loader className="size-4 animate-spin" /> : <IconPlayerPlayFilled className="size-4" />}
          {t("listen")}
        </button>
      )}
      {load.isError && <p className="text-destructive text-sm">{friendlyError(load.error, t("loadFailed"))}</p>}

      <div className="space-y-1">
        <p className="font-medium text-muted-foreground text-xs">{t("transcript")}</p>
        {transcript.isLoading ? (
          <p className="text-muted-foreground text-sm">{t("pending")}</p>
        ) : !tr || tr.status === "FAILED" || tr.status === "NONE" ? (
          <p className="text-muted-foreground text-sm">{t("unavailable")}</p>
        ) : tr.status === "PENDING" ? (
          <p className="text-muted-foreground text-sm">{t("pending")}</p>
        ) : text ? (
          <div className="text-sm">
            <DescriptionText text={text} />
          </div>
        ) : (
          <p className="text-muted-foreground text-sm">{t("silent")}</p>
        )}
      </div>
    </div>
  );
}
