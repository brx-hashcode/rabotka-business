// @vitest-environment jsdom
import { StrictMode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MESSAGES } from "#/i18n/messages";
import type { CandidateTestView } from "#/lib/api/practical-test-controller";

const api = vi.hoisted(() => ({ take: vi.fn(), leave: vi.fn(), save: vi.fn(), submit: vi.fn(), start: vi.fn() }));
vi.mock("#/lib/api/practical-test-controller", () => ({
  candidateTestKey: (token: string) => ["candidate-test", token],
  getCandidateTest: api.take,
  leaveCandidateTest: api.leave,
  saveCandidateTest: api.save,
  submitCandidateTest: api.submit,
  startCandidateTest: api.start,
}));

import { TestPage } from "./test-page";

const copy = MESSAGES.fr.careers.test;
const started = (over: Partial<CandidateTestView> = {}): CandidateTestView => ({
  state: "STARTED",
  business: { name: "Acme", logoUrl: null },
  jobTitle: "Analyste",
  language: "fr",
  questionCount: 1,
  timeLimitMinutes: null,
  expiresAt: "2099-01-01T00:00:00.000Z",
  deadlineAt: null,
  questions: [{ kind: "YES_NO", label: "Prêt ?" }],
  answers: [null],
  leftCount: 0,
  leaveLimit: 2,
  endedBy: null,
  ...over,
});
const ended = () => started({ state: "DONE", questions: null, answers: null, leftCount: 2, endedBy: "LEFT_PAGE" });

/** What the server holds: each read and departure answers with it. */
let server: CandidateTestView;

function show(initial: CandidateTestView) {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: 5 * 60_000 } } });
  return render(
    <StrictMode>
      <NextIntlClientProvider locale="fr" messages={MESSAGES.fr}>
        <QueryClientProvider client={client}>
          <TestPage token="tok" initial={initial} />
        </QueryClientProvider>
      </NextIntlClientProvider>
    </StrictMode>,
  );
}

async function visibility(state: "hidden" | "visible") {
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state });
  await act(async () => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
}

beforeEach(() => {
  window.history.replaceState(null, "", "/careers/status/tok/test");
  server = started();
  api.take.mockImplementation(() => Promise.resolve(server));
  api.save.mockResolvedValue({ savedAt: "" });
  api.leave.mockImplementation(() => {
    server = server.leftCount === 0 ? started({ leftCount: 1 }) : ended();
    return Promise.resolve(server);
  });
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  Reflect.deleteProperty(document, "visibilityState");
});

describe("leaving the test page", () => {
  it("warns the first time, keeping the answers, and ends the test the second", async () => {
    show(started());
    fireEvent.click(screen.getByRole("radio", { name: copy.yes }));
    await visibility("hidden");
    expect(api.leave).toHaveBeenCalledExactlyOnceWith("tok", ["yes"]);
    await visibility("visible");
    expect(await screen.findByText(copy.left)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: copy.leftOk }));
    await waitFor(() => expect(screen.queryByText(copy.left)).toBeNull());
    expect(screen.getByRole("radio", { name: copy.yes }).getAttribute("aria-checked")).toBe("true");

    await visibility("hidden");
    await visibility("visible");
    expect(await screen.findByText(copy.leftEnded.replace("{business}", "Acme"))).toBeTruthy();
    expect(api.leave).toHaveBeenCalledTimes(2);
  });

  it("warns after a reload, when the page was read before the departure was counted", async () => {
    server = started({ leftCount: 1 });
    show(started());
    expect(await screen.findByText(copy.left)).toBeTruthy();
    expect(api.leave).not.toHaveBeenCalled();
  });

  it("counts going to another of our pages, where nothing hides", () => {
    const page = show(started());
    window.history.pushState(null, "", "/careers/status/tok");
    page.unmount();
    expect(api.leave).toHaveBeenCalledTimes(1);
  });

  it("offers no way back while the test runs", () => {
    show(started());
    expect(screen.queryByText(copy.back)).toBeNull();
  });

  it("does not count the page hiding while the test is being handed in", async () => {
    api.submit.mockReturnValue(new Promise(() => undefined));
    show(started({ answers: ["yes"] }));
    fireEvent.click(screen.getByRole("button", { name: copy.submit }));
    await waitFor(() => expect(api.submit).toHaveBeenCalled());
    await visibility("hidden");
    expect(api.leave).not.toHaveBeenCalled();
  });

  it("stops watching once the test is over", async () => {
    server = ended();
    show(ended());
    await visibility("hidden");
    expect(api.leave).not.toHaveBeenCalled();
  });
});
