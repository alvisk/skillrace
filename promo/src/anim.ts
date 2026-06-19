/**
 * Shared animation helpers for Remotion promo scenes.
 *
 * Nearly every scene uses `interpolate(frame, [...], [...], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })`
 * — this module provides a shorter alias and the common ease-in preset.
 */
import { Easing, interpolate } from "remotion";

const CLAMP = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };

export const EASE_OUT = Easing.bezier(0.16, 1, 0.3, 1);

export const clampedInterpolate = (
  frame: number,
  input: readonly number[],
  output: readonly number[],
  easing?: (t: number) => number,
): number =>
  interpolate(frame, input as number[], output as number[], easing ? { ...CLAMP, easing } : CLAMP);

export const fadeIn = (frame: number, from: number, to: number): number =>
  clampedInterpolate(frame, [from, to], [0, 1], EASE_OUT);
