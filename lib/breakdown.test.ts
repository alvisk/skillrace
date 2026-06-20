import { describe, expect, it } from "vitest";
import { buildBreakdown } from "./breakdown";
import type { RaceResults, SkillSummary, TrialResult } from "./results";

const makeSummary = (overrides: Partial<SkillSummary> & { skillId: string }): SkillSummary => ({
  trials: 3,
  errors: 0,
  medianDurationS: 10,
  medianTurns: 5,
  medianCostUsd: 0.05,
  medianOutputTokens: 500,
  triggerRate: 1,
  medianQuality: 0.75,
  ...overrides,
});

const makeTrial = (overrides: Partial<TrialResult> & { skillId: string }): TrialResult => ({
  trial: 1,
  ok: true,
  durationMs: 10000,
  checks: {
    artifactExists: true,
    conventionalFormat: true,
    keywordCoverage: 1,
    didNotCommit: true,
    quality: 0.75,
  },
  ...overrides,
});

const makeResults = (
  summary: SkillSummary[],
  trials: TrialResult[],
): RaceResults => ({
  category: "test",
  generatedAt: new Date().toISOString(),
  model: "test-model",
  trialsPerSkill: 3,
  summary,
  trials,
});

describe("buildBreakdown", () => {
  it("assigns FASTEST badge to the quickest skill", () => {
    const results = makeResults(
      [
        makeSummary({ skillId: "fast", medianDurationS: 5 }),
        makeSummary({ skillId: "slow", medianDurationS: 20 }),
      ],
      [makeTrial({ skillId: "fast" }), makeTrial({ skillId: "slow" })],
    );
    const breakdown = buildBreakdown(results);
    const fast = breakdown.contenders.find((c) => c.skillId === "fast")!;
    const slow = breakdown.contenders.find((c) => c.skillId === "slow")!;
    expect(fast.badges).toContain("FASTEST");
    expect(slow.badges).not.toContain("FASTEST");
  });

  it("assigns TOP QUALITY badge to highest quality", () => {
    const results = makeResults(
      [
        makeSummary({ skillId: "good", medianQuality: 1.0 }),
        makeSummary({ skillId: "ok", medianQuality: 0.5 }),
      ],
      [makeTrial({ skillId: "good" }), makeTrial({ skillId: "ok" })],
    );
    const breakdown = buildBreakdown(results);
    const good = breakdown.contenders.find((c) => c.skillId === "good")!;
    expect(good.badges).toContain("TOP QUALITY");
  });

  it("assigns CONTROL badge to baseline", () => {
    const results = makeResults(
      [
        makeSummary({ skillId: "baseline", medianQuality: 0.5 }),
        makeSummary({ skillId: "skill-a", medianQuality: 0.75 }),
      ],
      [makeTrial({ skillId: "baseline" }), makeTrial({ skillId: "skill-a" })],
    );
    const breakdown = buildBreakdown(results);
    const base = breakdown.contenders.find((c) => c.skillId === "baseline")!;
    expect(base.badges).toContain("CONTROL");
    expect(base.control).toBe(true);
  });

  it("marks Pareto-optimal contenders", () => {
    const results = makeResults(
      [
        makeSummary({ skillId: "a", medianDurationS: 5, medianQuality: 0.8 }),
        makeSummary({ skillId: "b", medianDurationS: 10, medianQuality: 0.6 }),
      ],
      [makeTrial({ skillId: "a" }), makeTrial({ skillId: "b" })],
    );
    const breakdown = buildBreakdown(results);
    expect(breakdown.contenders.find((c) => c.skillId === "a")!.pareto).toBe(true);
    expect(breakdown.contenders.find((c) => c.skillId === "b")!.pareto).toBe(false);
  });

  it("generates insights when speed and quality diverge", () => {
    const results = makeResults(
      [
        makeSummary({ skillId: "fast", medianDurationS: 3, medianQuality: 0.5 }),
        makeSummary({ skillId: "good", medianDurationS: 15, medianQuality: 1.0 }),
      ],
      [makeTrial({ skillId: "fast" }), makeTrial({ skillId: "good" })],
    );
    const breakdown = buildBreakdown(results);
    expect(breakdown.insights.some((i) => i.includes("speed and quality diverge"))).toBe(true);
  });

  it("identifies skills that did not beat the baseline", () => {
    const results = makeResults(
      [
        makeSummary({ skillId: "baseline", medianQuality: 0.75 }),
        makeSummary({ skillId: "worse", medianQuality: 0.5 }),
      ],
      [makeTrial({ skillId: "baseline" }), makeTrial({ skillId: "worse" })],
    );
    const breakdown = buildBreakdown(results);
    expect(breakdown.insights.some((i) => i.includes("did not beat the no-skill baseline"))).toBe(true);
  });

  it("assigns PASSIVE BOOST for zero trigger rate beating baseline", () => {
    const results = makeResults(
      [
        makeSummary({ skillId: "baseline", medianQuality: 0.5 }),
        makeSummary({ skillId: "passive-skill", medianQuality: 0.8, triggerRate: 0 }),
      ],
      [makeTrial({ skillId: "baseline" }), makeTrial({ skillId: "passive-skill" })],
    );
    const breakdown = buildBreakdown(results);
    const passive = breakdown.contenders.find((c) => c.skillId === "passive-skill")!;
    expect(passive.badges).toContain("PASSIVE BOOST");
  });
});
