import { describe, expect, it } from "vitest";

import { chosenOption, withColumn, withOption } from "./mapping";

const NAME = {
  label: "name",
  either: [
    { key: "split", fields: ["firstName", "lastName"] },
    { key: "full", fields: ["fullName"] },
  ],
} as const;

describe("withColumn", () => {
  it("moves a column to the field picked, the other one reads nothing", () => {
    expect(withColumn({ firstName: 0, lastName: 1, email: null }, "email", 1)).toEqual({ firstName: 0, lastName: null, email: 1 });
  });

  it("lets a field read nothing", () => {
    expect(withColumn({ firstName: 0, lastName: 1 }, "firstName", null)).toEqual({ firstName: null, lastName: 1 });
  });
});

describe("chosenOption", () => {
  it("shows what was picked, else what the file fills, else the first", () => {
    expect(chosenOption(NAME, { fullName: 0, firstName: null }, "split").key).toBe("split");
    expect(chosenOption(NAME, { fullName: 0, firstName: null, lastName: null }).key).toBe("full");
    expect(chosenOption(NAME, { fullName: null, firstName: null, lastName: null }).key).toBe("split");
  });
});

describe("withOption", () => {
  it("empties the other option and takes back Rabotka's match", () => {
    const suggested = { fullName: 2, firstName: 0, lastName: 1, email: 3 };
    expect(withOption({ fullName: 2, firstName: null, lastName: null, email: 3 }, NAME, "split", suggested)).toEqual({
      fullName: null,
      firstName: 0,
      lastName: 1,
      email: 3,
    });
    // A column taken meanwhile by another field stays with it.
    expect(withOption({ fullName: null, firstName: 0, lastName: null, email: 2 }, NAME, "full", suggested)).toEqual({
      fullName: null,
      firstName: null,
      lastName: null,
      email: 2,
    });
  });
});
