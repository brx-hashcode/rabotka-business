"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { IconPlayerPauseFilled, IconPlayerPlayFilled, IconRepeat, IconVolume } from "@tabler/icons-react";
import { Loader } from "lucide-react";

import { fetchPracticeDebriefAudio, type PracticeDebrief } from "#/lib/api/interview-practice-controller";
import { closeSound, levelReader, openSound, type Sound } from "./conversation-audio";
import { spokenDebriefText } from "./spoken-debrief";
import { orbLevel } from "./turn-taking";
import { useSpokenAudio } from "./use-question-voice";
import { VoiceOrb } from "./voice-orb";

/** The browser's voice gives no level: a gentle pulse while it speaks. */
const pulse = () => 0.3 + 0.2 * Math.sin(performance.now() / 170);

/**
 * The debrief said aloud, with a small orb that follows the voice. Right
 * after a hands-free session (`sound`: the session's own, unlocked by its
 * tap) it plays by itself; opened later it waits for « Écouter mon bilan »,
 * whose tap unlocks a sound of its own. No recording (404): the browser's
 * voice reads the coach's spoken text, or the mark and the tips.
 */
export function DebriefVoice({
  token,
  sessionId,
  language,
  debrief,
  sound,
}: Readonly<{
  token: string;
  sessionId: string;
  language: "fr" | "en";
  debrief: PracticeDebrief;
  /** The session's sound, unlocked by its tap: plays at once. Null: on a tap. */
  sound: Sound | null;
}>) {
  const t = useTranslations("interviewPractice.debrief");
  const text = spokenDebriefText(debrief, t);
  const queryKey = useMemo(() => ["interview-practice-debrief-audio", token, sessionId] as const, [token, sessionId]);
  const queryFn = useCallback(() => fetchPracticeDebriefAudio(token, sessionId), [token, sessionId]);
  // A sound unlocked by « Écouter mon bilan », when the session's is not there.
  const own = useRef<Sound | null>(null);
  const [ownElement, setOwnElement] = useState<HTMLAudioElement | null>(null);
  const voice = useSpokenAudio({
    queryKey,
    queryFn,
    text,
    language,
    element: sound?.element ?? ownElement,
    // Only fetched ahead when it is about to play.
    enabled: !!sound,
  });
  const [loading, setLoading] = useState(false);
  const level = useRef<(() => number) | null>(null);

  const start = useCallback(
    async (s: Sound) => {
      void s.context?.resume().catch(() => {});
      const read = levelReader(s.voice);
      level.current = s.voice ? () => orbLevel(read()) : pulse;
      const how = await voice.play(s.element);
      if (how === "speech") level.current = pulse;
      if (how === "blocked" || how === "none") level.current = null;
    },
    [voice],
  );
  const startRef = useRef(start);
  useEffect(() => {
    startRef.current = start;
  });

  // Right after the session: said as soon as the recording is here.
  const { ready } = voice;
  useEffect(() => {
    if (!sound) return;
    let live = true;
    void ready().then(() => {
      if (live) void startRef.current(sound);
    });
    return () => {
      live = false;
    };
  }, [sound, ready]);

  // Leaving: a sound of its own goes with it.
  useEffect(
    () => () => {
      closeSound(own.current);
      own.current = null;
    },
    [],
  );

  /** From a tap: the sound unlocked now, the recording fetched if need be, then said. */
  const listen = () => {
    let s = sound ?? own.current;
    if (!s) {
      s = openSound();
      own.current = s;
      setOwnElement(s.element);
    }
    const target = s;
    setLoading(true);
    void ready().then(() => {
      setLoading(false);
      void start(target);
    });
  };

  const started = voice.played || voice.playing || voice.paused;
  const ROUND = "flex size-12 shrink-0 items-center justify-center rounded-full bg-card transition-colors hover:bg-card/70";

  return (
    <div className="flex items-center gap-4 rounded-2xl bg-page p-4">
      <VoiceOrb mode={voice.playing ? "speaking" : "idle"} level={level} size="sm" />
      <div className="min-w-0 flex-1 space-y-2">
        <p className="flex items-center gap-1.5 font-medium text-sm">
          <IconVolume className="size-4 shrink-0 text-muted-foreground" />
          {t("speaking")}
        </p>
        {!started ? (
          <button
            type="button"
            onClick={listen}
            disabled={loading}
            title={loading ? t("loadingVoice") : t("listen")}
            className="inline-flex h-12 items-center gap-2 rounded-full bg-ink px-5 font-medium text-white hover:bg-ink/90 disabled:opacity-60"
          >
            {loading ? <Loader className="size-5 animate-spin" /> : <IconPlayerPlayFilled className="size-5" />}
            {loading ? t("loadingVoice") : t("listen")}
          </button>
        ) : (
          // Two round icons side by side: a labelled replay wrapped under the
          // pause on a phone.
          <div className="flex items-center gap-2">
            {voice.playing ? (
              <button type="button" onClick={voice.pause} aria-label={t("pause")} title={t("pause")} className={ROUND}>
                <IconPlayerPauseFilled className="size-5" />
              </button>
            ) : voice.paused ? (
              <button type="button" onClick={voice.resume} aria-label={t("resume")} title={t("resume")} className={ROUND}>
                <IconPlayerPlayFilled className="size-5" />
              </button>
            ) : null}
            <button
              type="button"
              onClick={listen}
              disabled={loading}
              aria-label={loading ? t("loadingVoice") : t("replay")}
              title={loading ? t("loadingVoice") : t("replay")}
              className={`${ROUND} disabled:opacity-60`}
            >
              {loading ? <Loader className="size-5 animate-spin" /> : <IconRepeat className="size-5" />}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
