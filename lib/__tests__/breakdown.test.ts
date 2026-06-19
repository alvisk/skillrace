import { describe, expect, it } from "vitest";
import { buildBreakdown, type Breakdown, type ContenderBreakdown } from "../breakdown";
import type { RaceResults, SkillSummary, TrialResult } from "../results";

const makeSummary = (overrides: Partial<SkillSummary> & { skillId: string }): SkillSummary => ({
  trials: 3,
  errors: 0,
  medianDurationS: 10,
  medianTurns: 3,
  medianCostUsd: 0.05,
  medianOutputTokens: 500,
  triggerRate: 1,
  medianQuality: 0.8,
  ...overrides,
});

const makeTrial = (overrides: Partial<TrialResult> & { skillId: string }): TrialResult => ({
  trial: 1,
  ok: true,
  checks: {
    artifactExists: true,
    conventionalFormat: true,
    keywordCoverage: 0.8,
    didNotCommit: true,
    quality: 0.8,
  },
  ...overrides,
});

const makeResults = (
  summary: SkillSummary[],
  trials: TrialResult[] = [],
): RaceResults => ({
  category: "commit-message",
  generatedAt: "2026-01-01T00:00:00Z",
  model: "claude-sonnet-4-6",
  trialsPerSkill: 3,
  summary,
  trials,
});

describe("buildBreakdown", () => {
  describe("contender ranking", () => {
    it("ranks contenders by duration (place) and quality (qualityRank)", () => {
      const results = makeResults([
        makeSummary({ skillId: "fast", medianDurationS: 5, medianQuality: 0.6 }),
        makeSummary({ skillId: "slow", medianDurationS: 20, medianQuality: 0.9 }),
        makeSummary({ skillId: "mid", medianDurationS: 10, medianQuality: 0.75 }),
      ]);
      const { contenders } = buildBreakdown(results);
      const fast = contenders.find((c) => c.skillId === "fast")!;
      const slow = contenders.find((c) => c.skillId === "slow")!;
      const mid = contenders.find((c) => c.skillId === "mid")!;

      expect(fast.place).toBe(1);
      expect(mid.place).toBe(2);
      expect(slow.place).toBe(3);

      expect(slow.qualityRank).toBe(1);
      expect(mid.qualityRank).toBe(2);
      expect(fast.qualityRank).toBe(3);
    });

    it("handles null durations by treating them as Infinity for placement", () => {
      const results = makeResults([
        makeSummary({ skillId: "a", medianDurationS: 5 }),
        makeSummary({ skillId: "b", medianDurationS: null }),
      ]);
      const { contenders } = buildBreakdown(results);
      expect(contenders.find((c) => c.skillId === "a")!.place).toBe(1);
      expect(contenders.find((c) => c.skillId === "b")!.place).toBe(2);
    });
  });

  describe("badges", () => {
    it("assigns FASTEST badge to the lowest-duration contender", () => {
      const results = makeResults([
        makeSummary({ skillId: "a", medianDurationS: 5 }),
        makeSummary({ skillId: "b", medianDurationS: 15 }),
      ]);
      const { contenders } = buildBreakdown(results);
      expect(contenders.find((c) => c.skillId === "a")!.badges).toContain("FASTEST");
      expect(contenders.find((c) => c.skillId === "b")!.badges).not.toContain("FASTEST");
    });

    it("assigns TOP QUALITY badge to highest-quality contender(s)", () => {
      const results = makeResults([
        makeSummary({ skillId: "a", medianQuality: 0.9 }),
        makeSummary({ skillId: "b", medianQuality: 0.9 }),
        makeSummary({ skillId: "c", medianQuality: 0.5 }),
      ]);
      const { contenders } = buildBreakdown(results);
      expect(contenders.find((c) => c.skillId === "a")!.badges).toContain("TOP QUALITY");
      expect(contenders.find((c) => c.skillId === "b")!.badges).toContain("TOP QUALITY");
      expect(contenders.find((c) => c.skillId === "c")!.badges).not.toContain("TOP QUALITY");
    });

    it("assigns CHEAPEST badge to the lowest-cost contender", () => {
      const results = makeResults([
        makeSummary({ skillId: "a", medianCostUsd: 0.01 }),
        makeSummary({ skillId: "b", medianCostUsd: 0.10 }),
      ]);
      const { contenders } = buildBreakdown(results);
      expect(contenders.find((c) => c.skillId === "a")!.badges).toContain("CHEAPEST");
      expect(contenders.find((c) => c.skillId === "b")!.badges).not.toContain("CHEAPEST");
    });

    it("assigns BEST VALUE badge to highest quality/cost ratio", () => {
      const results = makeResults([
        makeSummary({ skillId: "a", medianQuality: 0.8, medianCostUsd: 0.02 }),
        makeSummary({ skillId: "b", medianQuality: 0.9, medianCostUsd: 0.50 }),
      ]);
      const { contenders } = buildBreakdown(results);
      expect(contenders.find((c) => c.skillId === "a")!.badges).toContain("BEST VALUE");
    });

    it("assigns CONTROL badge to 'baseline' skill", () => {
      const results = makeResults([
        makeSummary({ skillId: "baseline" }),
        makeSummary({ skillId: "other" }),
      ]);
      const { contenders } = buildBreakdown(results);
      expect(contenders.find((c) => c.skillId === "baseline")!.badges).toContain("CONTROL");
      expect(contenders.find((c) => c.skillId === "baseline")!.control).toBe(true);
      expect(contenders.find((c) => c.skillId === "other")!.badges).not.toContain("CONTROL");
    });

    it("assigns PASSIVE BOOST when triggerRate=0 but quality beats baseline", () => {
      const results = makeResults([
        makeSummary({ skillId: "baseline", medianQuality: 0.5, triggerRate: 0 }),
        makeSummary({ skillId: "passive-skill", medianQuality: 0.8, triggerRate: 0 }),
      ]);
      const { contenders } = buildBreakdown(results);
      expect(contenders.find((c) => c.skillId === "passive-skill")!.badges).toContain("PASSIVE BOOST");
    });

    it("does NOT assign PASSIVE BOOST when quality is below baseline", () => {
      const results = makeResults([
        makeSummary({ skillId: "baseline", medianQuality: 0.8, triggerRate: 0 }),
        makeSummary({ skillId: "weak-skill", medianQuality: 0.5, triggerRate: 0 }),
      ]);
      const { contenders } = buildBreakdown(results);
      expect(contenders.find((c) => c.skillId === "weak-skill")!.badges).not.toContain("PASSIVE BOOST");
    });
  });

  describe("Pareto optimality", () => {
    it("marks a contender as pareto-optimal if no other dominates it", () => {
      const results = makeResults([
        makeSummary({ skillId: "a", medianDurationS: 5, medianQuality: 0.9 }),
        makeSummary({ skillId: "b", medianDurationS: 10, medianQuality: 0.5 }),
      ]);
      const { contenders } = buildBreakdown(results);
      expect(contenders.find((c) => c.skillId === "a")!.pareto).toBe(true);
      expect(contenders.find((c) => c.skillId === "b")!.pareto).toBe(false);
    });

    it("marks both as pareto-optimal when neither dominates the other", () => {
      const results = makeResults([
        makeSummary({ skillId: "fast-low", medianDurationS: 5, medianQuality: 0.6 }),
        makeSummary({ skillId: "slow-high", medianDurationS: 15, medianQuality: 0.9 }),
      ]);
      const { contenders } = buildBreakdown(results);
      expect(contenders.find((c) => c.skillId === "fast-low")!.pareto).toBe(true);
      expect(contenders.find((c) => c.skillId === "slow-high")!.pareto).toBe(true);
    });

    it("a point dominated in both dimensions is not pareto-optimal", () => {
      const results = makeResults([
        makeSummary({ skillId: "dominant", medianDurationS: 5, medianQuality: 0.9 }),
        makeSummary({ skillId: "dominated", medianDurationS: 15, medianQuality: 0.5 }),
        makeSummary({ skillId: "trade-off", medianDurationS: 3, medianQuality: 0.4 }),
      ]);
      const { contenders } = buildBreakdown(results);
      expect(contenders.find((c) => c.skillId === "dominant")!.pareto).toBe(true);
      expect(contenders.find((c) => c.skillId === "dominated")!.pareto).toBe(false);
      expect(contenders.find((c) => c.skillId === "trade-off")!.pareto).toBe(true);
    });
  });

  describe("check rates", () => {
    it("computes check pass rates from ok trials", () => {
      const summary = [makeSummary({ skillId: "a" })];
      const trials: TrialResult[] = [
        makeTrial({
          skillId: "a",
          trial: 1,
          checks: { artifactExists: true, conventionalFormat: true, keywordCoverage: 1.0, didNotCommit: true, quality: 1.0 },
        }),
        makeTrial({
          skillId: "a",
          trial: 2,
          checks: { artifactExists: true, conventionalFormat: false, keywordCoverage: 0.5, didNotCommit: false, quality: 0.5 },
        }),
        makeTrial({
          skillId: "a",
          trial: 3,
          checks: { artifactExists: false, conventionalFormat: false, keywordCoverage: 0.0, didNotCommit: true, quality: 0.25 },
        }),
      ];
      const { contenders } = buildBreakdown(makeResults(summary, trials));
      const a = contenders.find((c) => c.skillId === "a")!;
      expect(a.checkRates.artifact).toBeCloseTo(2 / 3);
      expect(a.checkRates.format).toBeCloseTo(1 / 3);
      expect(a.checkRates.keywords).toBeCloseTo(0.5);
      expect(a.checkRates.noCommit).toBeCloseTo(2 / 3);
    });

    it("returns zero check rates when there are no ok trials", () => {
      const summary = [makeSummary({ skillId: "a" })];
      const trials: TrialResult[] = [
        makeTrial({ skillId: "a", trial: 1, ok: false, checks: undefined }),
      ];
      const { contenders } = buildBreakdown(makeResults(summary, trials));
      const a = contenders.find((c) => c.skillId === "a")!;
      expect(a.checkRates.artifact).toBe(0);
      expect(a.checkRates.format).toBe(0);
      expect(a.checkRates.keywords).toBe(0);
      expect(a.checkRates.noCommit).toBe(0);
    });
  });

  describe("sampleFirstLine", () => {
    it("extracts the first line of artifactText from the first ok trial", () => {
      const summary = [makeSummary({ skillId: "a" })];
      const trials: TrialResult[] = [
        makeTrial({
          skillId: "a",
          trial: 1,
          artifactText: "feat: add rate limiting\n\nAdded rate limiter middleware",
        }),
      ];
      const { contenders } = buildBreakdown(makeResults(summary, trials));
      expect(contenders.find((c) => c.skillId === "a")!.sampleFirstLine).toBe("feat: add rate limiting");
    });

    it("returns null when no ok trials have artifact text", () => {
      const summary = [makeSummary({ skillId: "a" })];
      const trials: TrialResult[] = [
        makeTrial({ skillId: "a", trial: 1, ok: false, checks: undefined }),
      ];
      const { contenders } = buildBreakdown(makeResults(summary, trials));
      expect(contenders.find((c) => c.skillId === "a")!.sampleFirstLine).toBeNull();
    });
  });

  describe("insights", () => {
    it("generates speed-vs-quality divergence insight when fastest != top quality", () => {
      const results = makeResults([
        makeSummary({ skillId: "speedy", medianDurationS: 5, medianQuality: 0.6 }),
        makeSummary({ skillId: "quality-king", medianDurationS: 20, medianQuality: 0.9 }),
      ]);
      const { insights } = buildBreakdown(results);
      expect(insights.some((i) => i.includes("speedy") && i.includes("quality-king"))).toBe(true);
      expect(insights.some((i) => i.includes("speed and quality diverge"))).toBe(true);
    });

    it("does NOT generate divergence insight when fastest is also top quality", () => {
      const results = makeResults([
        makeSummary({ skillId: "best", medianDurationS: 5, medianQuality: 0.9 }),
        makeSummary({ skillId: "other", medianDurationS: 20, medianQuality: 0.5 }),
      ]);
      const { insights } = buildBreakdown(results);
      expect(insights.some((i) => i.includes("speed and quality diverge"))).toBe(false);
    });

    it("generates passive boost insight", () => {
      const results = makeResults([
        makeSummary({ skillId: "baseline", medianQuality: 0.5, triggerRate: 0 }),
        makeSummary({ skillId: "passive-skill", medianQuality: 0.8, triggerRate: 0 }),
      ]);
      const { insights } = buildBreakdown(results);
      expect(insights.some((i) => i.includes("passive-skill") && i.includes("0% trigger"))).toBe(true);
    });

    it("generates cost comparison insight when top-tier skills have different costs", () => {
      const results = makeResults([
        makeSummary({ skillId: "cheap", medianQuality: 0.9, medianCostUsd: 0.02, medianDurationS: 8 }),
        makeSummary({ skillId: "pricey", medianQuality: 0.9, medianCostUsd: 0.10, medianDurationS: 15 }),
      ]);
      const { insights } = buildBreakdown(results);
      expect(insights.some((i) => i.includes("cheap") && i.includes("pricey") && i.includes("cost"))).toBe(true);
    });

    it("generates dud insight when skills don't beat baseline", () => {
      const results = makeResults([
        makeSummary({ skillId: "baseline", medianQuality: 0.8 }),
        makeSummary({ skillId: "bad-skill", medianQuality: 0.5 }),
      ]);
      const { insights } = buildBreakdown(results);
      expect(insights.some((i) => i.includes("bad-skill") && i.includes("baseline"))).toBe(true);
    });

    it("returns no dud insight when all skills beat baseline", () => {
      const results = makeResults([
        makeSummary({ skillId: "baseline", medianQuality: 0.5 }),
        makeSummary({ skillId: "good-skill", medianQuality: 0.9 }),
      ]);
      const { insights } = buildBreakdown(results);
      expect(insights.some((i) => i.includes("overhead"))).toBe(false);
    });
  });

  describe("edge cases", () => {
    it("handles a single contender", () => {
      const results = makeResults([
        makeSummary({ skillId: "solo" }),
      ]);
      const { contenders, insights } = buildBreakdown(results);
      expect(contenders).toHaveLength(1);
      expect(contenders[0].place).toBe(1);
      expect(contenders[0].qualityRank).toBe(1);
      expect(contenders[0].pareto).toBe(true);
    });

    it("handles all null metrics gracefully", () => {
      const results = makeResults([
        makeSummary({
          skillId: "null-skill",
          medianDurationS: null,
          medianCostUsd: null,
          medianTurns: null,
          medianOutputTokens: null,
          triggerRate: null,
          medianQuality: null,
        }),
      ]);
      const { contenders } = buildBreakdown(results);
      expect(contenders).toHaveLength(1);
      expect(contenders[0].medianDurationS).toBeNull();
      expect(contenders[0].medianCostUsd).toBeNull();
    });
  });
});
