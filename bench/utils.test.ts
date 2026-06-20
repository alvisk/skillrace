import { describe, expect, it } from "vitest";
import { median, parseArgs, parseJsonl, runPool, validateInstall } from "./utils";

describe("parseArgs", () => {
  it("returns defaults for empty argv", () => {
    const args = parseArgs([]);
    expect(args.categoryId).toBe("commit-message");
    expect(args.agent).toBe("claude");
    expect(args.concurrency).toBe(3);
    expect(args.keep).toBe(false);
    expect(args.trials).toBeUndefined();
  });

  it("parses positional category", () => {
    expect(parseArgs(["changelog"]).categoryId).toBe("changelog");
  });

  it("parses --agent codex", () => {
    expect(parseArgs(["--agent", "codex"]).agent).toBe("codex");
  });

  it("throws on unknown agent", () => {
    expect(() => parseArgs(["--agent", "gpt"])).toThrow("unknown agent");
  });

  it("parses --trials, --skills, --model, --concurrency, --keep", () => {
    const args = parseArgs([
      "changelog",
      "--trials", "5",
      "--skills", "a,b",
      "--model", "opus",
      "--concurrency", "2",
      "--keep",
    ]);
    expect(args.trials).toBe(5);
    expect(args.skills).toEqual(["a", "b"]);
    expect(args.model).toBe("opus");
    expect(args.concurrency).toBe(2);
    expect(args.keep).toBe(true);
  });
});

describe("parseJsonl", () => {
  it("parses valid JSONL", () => {
    const events = parseJsonl('{"a":1}\n{"b":2}\n');
    expect(events).toEqual([{ a: 1 }, { b: 2 }]);
  });

  it("silently drops malformed lines", () => {
    const events = parseJsonl('{"a":1}\nnot json\n{"b":2}\n');
    expect(events).toEqual([{ a: 1 }, { b: 2 }]);
  });

  it("returns empty array for empty string", () => {
    expect(parseJsonl("")).toEqual([]);
  });
});

describe("median", () => {
  it("returns null for empty array", () => {
    expect(median([])).toBeNull();
  });

  it("returns the single element", () => {
    expect(median([42])).toBe(42);
  });

  it("returns middle for odd-length array", () => {
    expect(median([3, 1, 2])).toBe(2);
  });

  it("returns average of two middle for even-length array", () => {
    expect(median([1, 2, 3, 4])).toBe(2.5);
  });

  it("handles two-element array", () => {
    expect(median([10, 20])).toBe(15);
  });
});

describe("validateInstall", () => {
  it("accepts valid owner/repo@skill format", () => {
    expect(() => validateInstall("jackjin1997/clawforge@smart-commit")).not.toThrow();
    expect(() => validateInstall("composiohq/awesome-claude-skills@changelog-generator")).not.toThrow();
  });

  it("rejects strings without @", () => {
    expect(() => validateInstall("owner/repo")).toThrow("invalid skill install string");
  });

  it("rejects strings with spaces", () => {
    expect(() => validateInstall("owner/repo@skill name")).toThrow("invalid skill install string");
  });

  it("rejects strings with shell metacharacters", () => {
    expect(() => validateInstall("owner/repo@skill;rm -rf /")).toThrow("invalid skill install string");
    expect(() => validateInstall("owner/repo@skill$(cmd)")).toThrow("invalid skill install string");
    expect(() => validateInstall("../etc/passwd@skill")).toThrow("invalid skill install string");
  });

  it("rejects empty string", () => {
    expect(() => validateInstall("")).toThrow("invalid skill install string");
  });
});

describe("runPool", () => {
  it("processes all items with concurrency limit", async () => {
    const items = [1, 2, 3, 4, 5];
    const results = await runPool(items, 2, async (x) => x * 2);
    expect(results).toEqual([2, 4, 6, 8, 10]);
  });

  it("preserves order", async () => {
    const items = ["a", "b", "c"];
    const results = await runPool(items, 1, async (x) => x.toUpperCase());
    expect(results).toEqual(["A", "B", "C"]);
  });

  it("handles empty items", async () => {
    const results = await runPool([], 3, async (x) => x);
    expect(results).toEqual([]);
  });
});
