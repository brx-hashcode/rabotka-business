// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";

import { pastedShare, usePasted } from "./pasted";

const PASTE = "x".repeat(100);

function Form() {
  const [value, setValue] = useState("");
  const pasted = usePasted();
  return (
    <>
      <textarea
        {...pasted.handlers("q1")}
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          pasted.changed("q1", e.target.value);
        }}
      />
      <output>{pastedShare(pasted.counts.q1 ?? 0, value)}</output>
    </>
  );
}

const box = () => screen.getByRole<HTMLTextAreaElement>("textbox");
const share = () => Number(screen.getByRole("status").textContent);
const type = (value: string) => fireEvent.change(box(), { target: { value } });
/** The browser's paste event, then the text in the field. */
function paste(text: string, value: string) {
  fireEvent.paste(box(), { clipboardData: { getData: () => text } });
  type(value);
}

afterEach(cleanup);

describe("the share of an answer pasted", () => {
  it("is none when typed, all when pasted", () => {
    render(<Form />);
    type("Je suis caissière.");
    expect(share()).toBe(0);
    type("");
    paste(PASTE, PASTE);
    expect(share()).toBe(100);
  });

  it("goes down as they write around it", () => {
    render(<Form />);
    paste(PASTE, PASTE);
    type(PASTE + "y".repeat(100));
    expect(share()).toBe(50);
  });

  it("forgets what was deleted and rewritten", () => {
    render(<Form />);
    paste(PASTE, PASTE);
    type("");
    type("y".repeat(100));
    expect(share()).toBe(0);
  });

  it("does not count their own words moved around", () => {
    render(<Form />);
    const mine = "Je suis caissière depuis dix ans.";
    type(mine);
    box().setSelectionRange(0, mine.length);
    fireEvent.cut(box());
    type("");
    paste(mine, mine);
    expect(share()).toBe(0);
  });
});

it("stays between 0 and 100", () => {
  expect(pastedShare(0, "")).toBe(0);
  expect(pastedShare(50, "court")).toBe(100);
});
