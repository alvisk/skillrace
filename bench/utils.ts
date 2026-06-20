/**
 * Pure utility functions extracted from the bench runner for testability.
 */

export type AgentKind = "claude" | "codex";

export type CliArgs = {
  categoryId: string;
  agent: AgentKind;
  trials?: number;
  skills?: string[];
  model?: string;
  concurrency: number;
  keep: boolean;
};

/** owner/repo@skill-name — only alphanumerics, hyphens, underscores, dots. */
export const INSTALL_RE = /^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+@[a-zA-Z0-9_.-]+$/;

export const validateInstall = (install: string): void => {
  if (!INSTALL_RE.test(install)) {
    throw new Error(`invalid skill install string: ${install}`);
  }
};

export const parseArgs = (argv: string[]): CliArgs => {
  const flagValue = (name: string): string | undefined => {
    const i = argv.indexOf(name);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const positional = argv.filter((a, i) => !a.startsWith("--") && !argv[i - 1]?.startsWith("--"));
  const agent = (flagValue("--agent") ?? "claude") as AgentKind;
  if (agent !== "claude" && agent !== "codex") throw new Error(`unknown agent: ${agent}`);
  return {
    categoryId: positional[0] ?? "commit-message",
    agent,
    trials: flagValue("--trials") ? Number(flagValue("--trials")) : undefined,
    skills: flagValue("--skills")?.split(","),
    model: flagValue("--model"),
    concurrency: flagValue("--concurrency") ? Number(flagValue("--concurrency")) : 3,
    keep: argv.includes("--keep"),
  };
};

export type StreamEvent = Record<string, unknown>;

export const parseJsonl = (stdout: string): StreamEvent[] =>
  stdout
    .split("\n")
    .filter(Boolean)
    .flatMap((line) => {
      try {
        return [JSON.parse(line)];
      } catch {
        return [];
      }
    });

export const median = (xs: number[]): number | null => {
  if (xs.length === 0) return null;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};

export const runPool = async <T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> => {
  const results: R[] = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
};
