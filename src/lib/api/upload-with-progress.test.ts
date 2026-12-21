import { describe, expect, it } from "vitest";

import { friendlyError } from "./friendly-error";
import { errorMessageOf, UploadError } from "./upload-with-progress";

describe("upload errors", () => {
  it("take the server's sentence as mvc-front-sdk does", () => {
    expect(errorMessageOf({ message: "Cette offre est fermée." })).toBe("Cette offre est fermée.");
    expect(errorMessageOf({ error: "Bad Request" })).toBe("Bad Request");
    expect(errorMessageOf(undefined)).toBe("Unknown error");
  });

  it("read like the API's own errors to friendlyError", () => {
    expect(friendlyError(new UploadError("Vous avez déjà postulé à cette offre.", 400), "fallback")).toBe(
      "Vous avez déjà postulé à cette offre.",
    );
    expect(friendlyError(new UploadError("Network error occurred", 0), "fallback")).toMatch(/connexion/);
  });
});
