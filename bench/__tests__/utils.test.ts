import { describe, expect, it } from "vitest";
import {
  CONVENTIONAL_RE,
  median,
  parseArgs,
  parseJsonl,
  runPool,
  summarize,
  type TrialResult,
} from "../utils";

describe("parseArgs", () => {
  it("returns defaults when no args provided", () => {
    const args = parseArgs([]);
    expect(args.categoryId).toBe("commit-message");
    expect(args.agent).toBe("claude");
    expect(args.trials).toBeUndefined();
    expect(args.skills).toBeUndefined();
    expect(args.model).toBeUndefined();
    expect(args.concurrency).toBe(3);
    expect(args.keep).toBe(false);
  });

  it("parses a positional category id", () => {
    expect(parseArgs(["changelog"]).categoryId).toBe("changelog");
  });

  it("parses --agent flag", () => {
    expect(parseArgs(["--agent", "codex"]).agent).toBe("codex");
    expect(parseArgs(["--agent", "claude"]).agent).toBe("claude");
  });

  it("throws on unknown agent", () => {
    expect(() => parseArgs(["--agent", "gpt"])).toThrow("unknown agent: gpt");
  });

  it("parses --trials flag", () => {
    expect(parseArgs(["--trials", "5"]).trials).toBe(5);
  });

  it("parses --skills flag as comma-separated list", () => {
    expect(parseArgs(["--skills", "a,b,c"]).skills).toEqual(["a", "b", "c"]);
  });

  it("parses --model flag", () => {
    expect(parseArgs(["--model", "claude-opus-4-8"]).model).toBe("claude-opus-4-8");
  });

  it("parses --concurrency flag", () => {
    expect(parseArgs(["--concurrency", "8"]).concurrency).toBe(8);
  });

  it("detects --keep flag", () => {
    expect(parseArgs(["--keep"]).keep).toBe(true);
    expect(parseArgs([]).keep).toBe(false);
  });

  it("combines positional and flags", () => {
    const args = parseArgs(["changelog", "--agent", "codex", "--trials", "5", "--keep"]);
    expect(args.categoryId).toBe("changelog");
    expect(args.agent).toBe("codex");
    expect(args.trials).toBe(5);
    expect(args.keep).toBe(true);
  });

  it("ignores flag values when extracting positional args", () => {
    const args = parseArgs(["--model", "opus", "pdf-extract"]);
    expect(args.categoryId).toBe("pdf-extract");
    expect(args.model).toBe("opus");
  });
});

describe("parseJsonl", () => {
  it("parses valid JSONL lines", () => {
    const input = '{"type":"a"}\n{"type":"b"}\n';
    const result = parseJsonl(input);
    expect(result).toEqual([{ type: "a" }, { type: "b" }]);
  });

  it("skips invalid JSON lines", () => {
    const input = '{"valid":true}\nnot-json\n{"also":"valid"}\n';
    const result = parseJsonl(input);
    expect(result).toEqual([{ valid: true }, { also: "valid" }]);
  });

  it("returns empty array for empty input", () => {
    expect(parseJsonl("")).toEqual([]);
  });

  it("handles single line without trailing newline", () => {
    expect(parseJsonl('{"x":1}')).toEqual([{ x: 1 }]);
  });

  it("skips empty lines between valid JSON", () => {
    const input = '{"a":1}\n\n{"b":2}\n';
    expect(parseJsonl(input)).toEqual([{ a: 1 }, { b: 2 }]);
  });
});

describe("median", () => {
  it("returns null for empty array", () => {
    expect(median([])).toBeNull();
  });

  it("returns the single value for length-1 array", () => {
    expect(median([42])).toBe(42);
  });

  it("returns the middle value for odd-length array", () => {
    expect(median([3, 1, 2])).toBe(2);
  });

  it("returns average of two middle values for even-length array", () => {
    expect(median([1, 2, 3, 4])).toBe(2.5);
  });

  it("handles already-sorted input", () => {
    expect(median([10, 20, 30])).toBe(20);
  });

  it("handles unsorted input", () => {
    expect(median([30, 10, 20])).toBe(20);
  });

  it("handles duplicate values", () => {
    expect(median([5, 5, 5])).toBe(5);
  });

  it("handles negative numbers", () => {
    expect(median([-3, -1, -2])).toBe(-2);
  });
});

describe("summarize", () => {
  const makeOkTrial = (overrides: Partial<TrialResult> = {}): TrialResult => ({
    skillId: "test-skill",
    trial: 1,
    ok: true,
    durationMs: 10000,
    numTurns: 3,
    costUsd: 0.05,
    outputTokens: 500,
    skillInvoked: true,
    checks: {
      artifactExists: true,
      conventionalFormat: true,
      keywordCoverage: 0.8,
      didNotCommit: true,
      quality: 0.8,
    },
    ...overrides,
  });

  it("summarizes a set of ok trials", () => {
    const trials: TrialResult[] = [
      makeOkTrial({ trial: 1, durationMs: 8000, costUsd: 0.04, checks: { artifactExists: true, conventionalFormat: true, keywordCoverage: 0.8, didNotCommit: true, quality: 0.7 } }),
      makeOkTrial({ trial: 2, durationMs: 10000, costUsd: 0.05, checks: { artifactExists: true, conventionalFormat: true, keywordCoverage: 0.8, didNotCommit: true, quality: 0.8 } }),
      makeOkTrial({ trial: 3, durationMs: 12000, costUsd: 0.06, checks: { artifactExists: true, conventionalFormat: true, keywordCoverage: 0.8, didNotCommit: true, quality: 0.9 } }),
    ];
    const result = summarize("test-skill", trials);
    expect(result.skillId).toBe("test-skill");
    expect(result.trials).toBe(3);
    expect(result.errors).toBe(0);
    expect(result.medianDurationS).toBe(10);
    expect(result.medianCostUsd).toBe(0.05);
    expect(result.triggerRate).toBe(1);
    expect(result.medianQuality).toBe(0.8);
  });

  it("counts errors from failed trials", () => {
    const trials: TrialResult[] = [
      makeOkTrial({ trial: 1 }),
      { skillId: "test-skill", trial: 2, ok: false, error: "timeout" },
      makeOkTrial({ trial: 3 }),
    ];
    const result = summarize("test-skill", trials);
    expect(result.trials).toBe(3);
    expect(result.errors).toBe(1);
  });

  it("computes triggerRate as fraction of ok trials with skillInvoked", () => {
    const trials: TrialResult[] = [
      makeOkTrial({ trial: 1, skillInvoked: true }),
      makeOkTrial({ trial: 2, skillInvoked: false }),
      makeOkTrial({ trial: 3, skillInvoked: true }),
    ];
    const result = summarize("test-skill", trials);
    expect(result.triggerRate).toBeCloseTo(0.67, 1);
  });

  it("returns null triggerRate when no ok trials exist", () => {
    const trials: TrialResult[] = [
      { skillId: "test-skill", trial: 1, ok: false },
    ];
    const result = summarize("test-skill", trials);
    expect(result.triggerRate).toBeNull();
  });

  it("returns null medians when no ok trials", () => {
    const trials: TrialResult[] = [
      { skillId: "test-skill", trial: 1, ok: false },
      { skillId: "test-skill", trial: 2, ok: false },
    ];
    const result = summarize("test-skill", trials);
    expect(result.medianDurationS).toBeNull();
    expect(result.medianCostUsd).toBeNull();
    expect(result.medianTurns).toBeNull();
    expect(result.medianOutputTokens).toBeNull();
    expect(result.medianQuality).toBeNull();
  });
});

describe("runPool", () => {
  it("processes all items", async () => {
    const items = [1, 2, 3, 4, 5];
    const results = await runPool(items, 2, async (x) => x * 2);
    expect(results).toEqual([2, 4, 6, 8, 10]);
  });

  it("preserves order regardless of completion order", async () => {
    const items = [3, 1, 2];
    const results = await runPool(items, 3, async (x) => {
      await new Promise((r) => setTimeout(r, x * 10));
      return x;
    });
    expect(results).toEqual([3, 1, 2]);
  });

  it("handles empty input", async () => {
    const results = await runPool([], 5, async (x) => x);
    expect(results).toEqual([]);
  });

  it("handles concurrency of 1 (sequential)", async () => {
    const order: number[] = [];
    await runPool([1, 2, 3], 1, async (x) => {
      order.push(x);
      return x;
    });
    expect(order).toEqual([1, 2, 3]);
  });

  it("limits concurrency to the specified value", async () => {
    let active = 0;
    let maxActive = 0;
    await runPool([1, 2, 3, 4, 5], 2, async (x) => {
      active++;
      maxActive = Math.max(maxActive, active);
      await new Promise((r) => setTimeout(r, 20));
      active--;
      return x;
    });
    expect(maxActive).toBeLessThanOrEqual(2);
  });
});

describe("CONVENTIONAL_RE", () => {
  it.each([
    "feat: add new feature",
    "fix: resolve bug",
    "docs: update readme",
    "chore: update deps",
    "refactor: simplify logic",
    "perf: optimize query",
    "test: add unit tests",
    "build: update config",
    "ci: add github action",
    "style: format code",
    "revert: undo commit",
    "feat(auth): add login",
    "fix(api)!: breaking change",
  ])("matches conventional commit: %s", (msg) => {
    expect(CONVENTIONAL_RE.test(msg)).toBe(true);
  });

  it.each([
    "Add new feature",
    "FEAT: uppercase",
    "feat:",
    "feat:no space",
    "random message",
    "",
  ])("rejects non-conventional commit: %s", (msg) => {
    expect(CONVENTIONAL_RE.test(msg)).toBe(false);
  });
});
