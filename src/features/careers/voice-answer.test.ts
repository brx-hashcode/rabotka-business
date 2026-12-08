import { describe, expect, it } from "vitest";

import { audioExtension, canRecord, clock, recordingType } from "./voice-answer";

describe("voice answer", () => {
  it("records Opus in WebM where it can, else MP4, else the browser's default", () => {
    expect(recordingType(() => true)).toBe("audio/webm;codecs=opus");
    expect(recordingType((t) => t === "audio/mp4")).toBe("audio/mp4");
    expect(recordingType(() => false)).toBeUndefined();
    expect(
      recordingType(() => {
        throw new Error("no");
      }),
    ).toBeUndefined();
  });

  it("names the file by its type", () => {
    expect(audioExtension("audio/webm;codecs=opus")).toBe("webm");
    expect(audioExtension("audio/mp4")).toBe("m4a");
    expect(audioExtension("audio/x-m4a")).toBe("m4a");
    expect(audioExtension("audio/ogg; codecs=opus")).toBe("ogg");
    expect(audioExtension("audio/mpeg")).toBe("mp3");
    expect(audioExtension("audio/aac")).toBe("aac");
    expect(audioExtension("audio/wav")).toBe("wav");
    expect(audioExtension("")).toBe("webm");
  });

  it("shows the time as minutes and seconds", () => {
    expect(clock(0)).toBe("0:00");
    expect(clock(65.8)).toBe("1:05");
    expect(clock(120)).toBe("2:00");
    expect(clock(-3)).toBe("0:00");
  });

  it("cannot record outside a browser", () => {
    expect(canRecord()).toBe(false);
  });
});
