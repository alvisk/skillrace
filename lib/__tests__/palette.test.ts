import { describe, expect, it } from "vitest";
import { LANE_COLORS, laneColor } from "../palette";

describe("LANE_COLORS", () => {
  it("has 6 colors", () => {
    expect(LANE_COLORS).toHaveLength(6);
  });

  it("contains valid hex color strings", () => {
    for (const color of LANE_COLORS) {
      expect(color).toMatch(/^#[0-9a-fA-F]{6}$/);
    }
  });
});

describe("laneColor", () => {
  it("returns the first color for index 0", () => {
    expect(laneColor(0)).toBe(LANE_COLORS[0]);
  });

  it("returns sequential colors for sequential indices", () => {
    for (let i = 0; i < LANE_COLORS.length; i++) {
      expect(laneColor(i)).toBe(LANE_COLORS[i]);
    }
  });

  it("wraps around when index exceeds array length", () => {
    expect(laneColor(6)).toBe(LANE_COLORS[0]);
    expect(laneColor(7)).toBe(LANE_COLORS[1]);
    expect(laneColor(12)).toBe(LANE_COLORS[0]);
  });

  it("handles large indices", () => {
    expect(laneColor(100)).toBe(LANE_COLORS[100 % 6]);
  });
});
