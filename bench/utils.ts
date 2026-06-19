/**
 * Pure utility functions extracted from bench/run.ts for testability.
 */

export const CONVENTIONAL_RE =
  /^(feat|fix|docs|chore|refactor|perf|test|build|ci|style|revert)(\([^)]+\))?!?: .+/;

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

type StreamEvent = Record<string, unknown>;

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

export type TrialResult = {
  skillId: string;
  trial: number;
  ok: boolean;
  error?: string;
  durationMs?: number;
  numTurns?: number;
  toolCalls?: number;
  skillInvoked?: boolean;
  costUsd?: number;
  inputTokens?: number;
  outputTokens?: number;
  checks?: {
    artifactExists: boolean;
    conventionalFormat: boolean;
    keywordCoverage: number;
    didNotCommit: boolean;
    quality: number;
  };
  artifactText?: string;
};

export const summarize = (skillId: string, trials: TrialResult[]) => {
  const ok = trials.filter((t) => t.ok);
  const med = (pick: (t: TrialResult) => number | undefined) =>
    median(ok.map(pick).filter((v): v is number => v !== undefined));
  const medDuration = med((t) => t.durationMs);
  const medCost = med((t) => t.costUsd);
  return {
    skillId,
    trials: trials.length,
    errors: trials.length - ok.length,
    medianDurationS: medDuration !== null ? Number((medDuration / 1000).toFixed(1)) : null,
    medianTurns: med((t) => t.numTurns),
    medianCostUsd: medCost !== null ? Number(medCost.toFixed(4)) : null,
    medianOutputTokens: med((t) => t.outputTokens),
    triggerRate: ok.length ? Number((ok.filter((t) => t.skillInvoked).length / ok.length).toFixed(2)) : null,
    medianQuality: med((t) => t.checks?.quality),
  };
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
