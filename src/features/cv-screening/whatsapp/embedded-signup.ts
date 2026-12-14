/**
 * Meta's Embedded Signup, in its WhatsApp Business app (coexistence) mode: the
 * business picks its WhatsApp Business account and number in Meta's popup,
 * and keeps using the app on its phone. The page gets a one-time code and the
 * ids of what was picked; the backend exchanges the code for the business's
 * token. Nothing here sees a token.
 *
 * The SDK is loaded only when someone clicks « Connecter WhatsApp ».
 */

/** The Graph version the SDK is set to; the backend's calls carry their own. */
const SDK_VERSION = "v25.0";
const SDK_URL = "https://connect.facebook.net/fr_FR/sdk.js";

/** How long to wait for the ids once the popup closed with a code. */
const SESSION_INFO_WAIT_MS = 10_000;

type FbLoginResponse = { authResponse?: { code?: string } | null; status?: string };

type Fb = {
  init: (options: { appId: string; autoLogAppEvents?: boolean; xfbml?: boolean; version: string }) => void;
  login: (callback: (response: FbLoginResponse) => void, options: Record<string, unknown>) => void;
};

declare global {
  interface Window {
    FB?: Fb;
    fbAsyncInit?: () => void;
  }
}

export type EmbeddedSignupResult = { code: string; wabaId: string; phoneNumberId: string };

export class EmbeddedSignupError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EmbeddedSignupError";
  }
}

let loading: Promise<Fb> | null = null;
let initialisedFor: string | null = null;

/** Meta's JS SDK, loaded once. */
function loadSdk(): Promise<Fb> {
  if (window.FB) return Promise.resolve(window.FB);
  loading ??= new Promise<Fb>((resolve, reject) => {
    window.fbAsyncInit = () => (window.FB ? resolve(window.FB) : reject(new EmbeddedSignupError("sdk")));
    const script = document.createElement("script");
    script.src = SDK_URL;
    script.async = true;
    script.defer = true;
    script.crossOrigin = "anonymous";
    script.onerror = () => {
      loading = null;
      script.remove();
      reject(new EmbeddedSignupError("sdk"));
    };
    document.body.appendChild(script);
  });
  return loading;
}

/** A message the popup posts, when it is Meta's Embedded Signup session info. */
export function readSessionInfo(
  origin: string,
  data: unknown,
):
  | { kind: "finish"; wabaId: string; phoneNumberId: string }
  | { kind: "cancel" }
  | { kind: "error"; message: string }
  | null {
  let host: string;
  try {
    host = new URL(origin).hostname;
  } catch {
    return null;
  }
  if (host !== "facebook.com" && !host.endsWith(".facebook.com")) return null;
  let parsed: unknown = data;
  if (typeof data === "string") {
    try {
      parsed = JSON.parse(data);
    } catch {
      return null;
    }
  }
  const msg = parsed as { type?: unknown; event?: unknown; data?: Record<string, unknown> } | null;
  if (!msg || msg.type !== "WA_EMBEDDED_SIGNUP") return null;
  const event = typeof msg.event === "string" ? msg.event : "";
  if (event.startsWith("FINISH")) {
    const wabaId = msg.data?.waba_id;
    const phoneNumberId = msg.data?.phone_number_id;
    if (typeof wabaId === "string" && typeof phoneNumberId === "string") return { kind: "finish", wabaId, phoneNumberId };
    return { kind: "error", message: "missing ids" };
  }
  if (event === "CANCEL") return { kind: "cancel" };
  if (event === "ERROR") {
    const message = msg.data?.error_message;
    return { kind: "error", message: typeof message === "string" ? message : "error" };
  }
  return null;
}

/**
 * Opens the popup and waits for both the code (FB.login's answer) and the ids
 * (a message from the popup), which come in either order. `null`: the
 * business closed it.
 */
export async function runEmbeddedSignup(options: { appId: string; configId: string }): Promise<EmbeddedSignupResult | null> {
  const fb = await loadSdk();
  if (initialisedFor !== options.appId) {
    fb.init({ appId: options.appId, autoLogAppEvents: true, xfbml: false, version: SDK_VERSION });
    initialisedFor = options.appId;
  }

  return new Promise<EmbeddedSignupResult | null>((resolve, reject) => {
    let code: string | null = null;
    let ids: { wabaId: string; phoneNumberId: string } | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const done = () => {
      window.removeEventListener("message", onMessage);
      if (timer) clearTimeout(timer);
    };
    const settle = () => {
      if (code && ids) {
        done();
        resolve({ code, ...ids });
      }
    };
    const onMessage = (event: MessageEvent) => {
      const info = readSessionInfo(event.origin, event.data);
      if (!info) return;
      if (info.kind === "finish") {
        ids = { wabaId: info.wabaId, phoneNumberId: info.phoneNumberId };
        settle();
      } else if (info.kind === "cancel") {
        done();
        resolve(null);
      } else {
        done();
        reject(new EmbeddedSignupError(info.message));
      }
    };
    window.addEventListener("message", onMessage);

    // The SDK refuses an async callback.
    fb.login(
      (response) => {
        const got = response.authResponse?.code;
        if (!got) {
          done();
          resolve(null);
          return;
        }
        code = got;
        if (ids) settle();
        else
          timer = setTimeout(() => {
            done();
            reject(new EmbeddedSignupError("no session info"));
          }, SESSION_INFO_WAIT_MS);
      },
      {
        config_id: options.configId,
        response_type: "code",
        override_default_response_type: true,
        extras: { setup: {}, featureType: "whatsapp_business_app_onboarding", sessionInfoVersion: "3" },
      },
    );
  });
}
