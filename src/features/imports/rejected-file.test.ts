import { describe, expect, it } from "vitest";

import { baseName, rejectedCsv } from "./rejected-file";

describe("rejectedCsv", () => {
  it("gives the rows back with why, ready for Excel in French", () => {
    const csv = rejectedCsv(
      ["Prénom", "Note"],
      [
        { line: 3, cells: ["Jean", 'dit "oui"; rappeler'], issues: [{ code: "needContact" }] },
        { line: 4, cells: ["=HYPERLINK()", "+242 06 12"], issues: [{ code: "needName" }] },
      ],
      (r) => `Ligne ${r.line} : ${r.issues.map((i) => i.code).join(", ")}`,
      "Motif",
    );
    expect(csv).toBe(
      '﻿Prénom;Note;Motif\r\nJean;"dit ""oui""; rappeler";Ligne 3 : needContact\r\n\'=HYPERLINK();+242 06 12;Ligne 4 : needName\r\n',
    );
  });
});

describe("baseName", () => {
  it("drops the extension", () => {
    expect(baseName("candidats.xlsx")).toBe("candidats");
    expect(baseName(".csv")).toBe("import");
  });
});
