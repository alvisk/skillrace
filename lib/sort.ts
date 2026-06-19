/**
 * Reusable sort comparators for SkillSummary-shaped objects.
 *
 * Each comparator accepts anything with the relevant nullable numeric field,
 * so it works with both SkillSummary (lib) and the bench summarize() output.
 */

type HasDuration = { medianDurationS: number | null };
type HasQuality = { medianQuality: number | null };

export const byDurationAsc = (a: HasDuration, b: HasDuration): number =>
  (a.medianDurationS ?? Infinity) - (b.medianDurationS ?? Infinity);

export const byQualityDesc = (a: HasQuality, b: HasQuality): number =>
  (b.medianQuality ?? 0) - (a.medianQuality ?? 0);

export const byQualityDescThenDurationAsc = (
  a: HasDuration & HasQuality,
  b: HasDuration & HasQuality,
): number => byQualityDesc(a, b) || byDurationAsc(a, b);
