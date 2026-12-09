"use client";

import { useCallback } from "react";
import { useLocale } from "next-intl";

import { httpStatusOf } from "#/lib/api/friendly-error";
import { useFriendlyError } from "#/lib/api/use-friendly-error";

/**
 * friendlyError for the practice pages. The backend says its refusals
 * (« Vous vous êtes déjà entraîné 3 fois… ») in French only: on a page in
 * another language the page's own sentence stands in for them.
 */
export function usePracticeError() {
  const friendly = useFriendlyError();
  const locale = useLocale();
  return useCallback(
    (error: unknown, fallback: string) => {
      const status = httpStatusOf(error);
      if (locale !== "fr" && status !== null && status >= 400 && status < 500 && status !== 429) return fallback;
      return friendly(error, fallback);
    },
    [friendly, locale],
  );
}
