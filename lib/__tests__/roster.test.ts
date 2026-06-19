import { describe, expect, it } from "vitest";
import { formatInstalls } from "../roster";

describe("formatInstalls", () => {
  it("returns empty string for undefined", () => {
    expect(formatInstalls(undefined)).toBe("");
  });

  it("returns plain number string for values under 1000", () => {
    expect(formatInstalls(0)).toBe("0");
    expect(formatInstalls(1)).toBe("1");
    expect(formatInstalls(500)).toBe("500");
    expect(formatInstalls(999)).toBe("999");
  });

  it("formats values >= 1000 with K suffix", () => {
    expect(formatInstalls(1000)).toBe("1.0K");
    expect(formatInstalls(1500)).toBe("1.5K");
    expect(formatInstalls(9400)).toBe("9.4K");
    expect(formatInstalls(14100)).toBe("14.1K");
  });

  it("formats large numbers correctly", () => {
    expect(formatInstalls(100000)).toBe("100.0K");
  });
});
