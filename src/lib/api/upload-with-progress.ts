/**
 * A multipart POST that reports how much has gone up. fetch cannot tell, and
 * an application carries a CV and up to five files: on a slow phone network
 * a spinner alone looked stuck, and people left or sent it twice.
 *
 * Fails the way mvc-front-sdk's ApiError does (message, statusCode, body;
 * statusCode 0 for no connection), so friendlyError reads it the same.
 */
export class UploadError extends Error {
  constructor(
    message: string,
    readonly statusCode: number,
    readonly body?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/** The server's own sentence from an error body, as mvc-front-sdk picks it. */
export function errorMessageOf(body: unknown): string {
  if (body && typeof body === "object") {
    const b = body as { message?: unknown; error?: unknown; detail?: unknown };
    for (const v of [b.message, b.error, b.detail]) if (typeof v === "string" && v) return v;
  }
  return "Unknown error";
}

function parse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

export function postWithProgress<T>(url: string, form: FormData, onProgress?: (fraction: number) => void): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    xhr.withCredentials = true;
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && e.total > 0) onProgress?.(Math.min(1, e.loaded / e.total));
    };
    xhr.onload = () => {
      const body = parse(xhr.responseText);
      if (xhr.status >= 200 && xhr.status < 300) resolve(body as T);
      else reject(new UploadError(errorMessageOf(body), xhr.status, body ?? {}));
    };
    xhr.onerror = () => reject(new UploadError("Network error occurred", 0));
    xhr.ontimeout = () => reject(new UploadError("Network error occurred", 0));
    xhr.send(form);
  });
}
