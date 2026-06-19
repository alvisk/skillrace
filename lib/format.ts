/** Shared number-formatting helpers used by the HUD, breakdown panel, and bench. */

export const formatPct = (n: number): string => `${Math.round(n * 100)}%`;

export const formatPctOrDash = (n: number | null): string =>
  n === null ? "—" : formatPct(n);

export const formatCost = (n: number | null): string =>
  n != null ? `$${n.toFixed(3)}` : "?";

export const formatDuration = (n: number | null): string =>
  n != null ? `${n}s` : "?";
