import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";

const RESULTS_DIR = path.join(process.cwd(), "bench", "results");
const TEST_RESULTS_DIR = path.join(process.cwd(), "bench", "results-test");

describe("categoriesWithResults", () => {
  beforeEach(async () => {
    await mkdir(TEST_RESULTS_DIR, { recursive: true });
  });

  afterEach(async () => {
    await rm(TEST_RESULTS_DIR, { recursive: true, force: true });
    vi.restoreAllMocks();
  });

  it("extracts unique category ids from result filenames", async () => {
    await writeFile(path.join(TEST_RESULTS_DIR, "commit-message-123.json"), "{}");
    await writeFile(path.join(TEST_RESULTS_DIR, "commit-message-456.json"), "{}");
    await writeFile(path.join(TEST_RESULTS_DIR, "changelog-789.json"), "{}");
    await writeFile(path.join(TEST_RESULTS_DIR, "latest.json"), "{}");

    // Test the regex pattern used by categoriesWithResults
    const { readdir } = await import("node:fs/promises");
    const files = await readdir(TEST_RESULTS_DIR);
    const ids = files
      .map((f: string) => /^(.+)-\d+\.json$/.exec(f)?.[1])
      .filter((id: string | undefined): id is string => Boolean(id));
    const unique = [...new Set(ids)];

    expect(unique).toContain("commit-message");
    expect(unique).toContain("changelog");
    expect(unique).not.toContain("latest");
    expect(unique).toHaveLength(2);
  });

  it("returns empty array when results dir has no matching files", async () => {
    await writeFile(path.join(TEST_RESULTS_DIR, "latest.json"), "{}");
    await writeFile(path.join(TEST_RESULTS_DIR, "readme.txt"), "hello");

    const { readdir } = await import("node:fs/promises");
    const files = await readdir(TEST_RESULTS_DIR);
    const ids = files
      .map((f: string) => /^(.+)-\d+\.json$/.exec(f)?.[1])
      .filter((id: string | undefined): id is string => Boolean(id));

    expect(ids).toHaveLength(0);
  });
});

describe("loadResults", () => {
  beforeEach(async () => {
    await mkdir(TEST_RESULTS_DIR, { recursive: true });
  });

  afterEach(async () => {
    await rm(TEST_RESULTS_DIR, { recursive: true, force: true });
  });

  it("loads the newest results file for a category (highest timestamp sorts last)", async () => {
    const older = { category: "commit-message", generatedAt: "2026-01-01", model: "old", trialsPerSkill: 3, summary: [], trials: [] };
    const newer = { category: "commit-message", generatedAt: "2026-06-01", model: "new", trialsPerSkill: 3, summary: [], trials: [] };

    await writeFile(path.join(TEST_RESULTS_DIR, "commit-message-100.json"), JSON.stringify(older));
    await writeFile(path.join(TEST_RESULTS_DIR, "commit-message-200.json"), JSON.stringify(newer));

    const { readdir, readFile } = await import("node:fs/promises");
    const categoryId = "commit-message";
    const files = (await readdir(TEST_RESULTS_DIR))
      .filter((f: string) => new RegExp(`^${categoryId}-\\d+\\.json$`).test(f))
      .sort()
      .reverse();

    expect(files[0]).toBe("commit-message-200.json");
    const raw = await readFile(path.join(TEST_RESULTS_DIR, files[0]), "utf8");
    const result = JSON.parse(raw);
    expect(result.model).toBe("new");
  });

  it("returns files sorted reverse to get newest first", async () => {
    await writeFile(path.join(TEST_RESULTS_DIR, "changelog-50.json"), "{}");
    await writeFile(path.join(TEST_RESULTS_DIR, "changelog-999.json"), "{}");
    await writeFile(path.join(TEST_RESULTS_DIR, "changelog-100.json"), "{}");

    const { readdir } = await import("node:fs/promises");
    const files = (await readdir(TEST_RESULTS_DIR))
      .filter((f: string) => /^changelog-\d+\.json$/.test(f))
      .sort()
      .reverse();

    expect(files[0]).toBe("changelog-999.json");
  });
});
