import { readFile } from "node:fs/promises";
import path from "node:path";

export type RosterSkill = {
  id: string;
  install: string | null;
  installs?: number;
  control?: boolean;
  note?: string;
};

export type RosterCategory = {
  id: string;
  name: string;
  taskPrompt: string;
  skills: RosterSkill[];
};

export type Roster = {
  trialsPerSkill: number;
  categories: RosterCategory[];
};

export const loadRoster = async (): Promise<Roster> => {
  const rosterPath = path.join(process.cwd(), "bench", "roster.json");
  let raw: string;
  try {
    raw = await readFile(rosterPath, "utf8");
  } catch (err) {
    throw new Error(`Cannot read roster at ${rosterPath}: ${(err as NodeJS.ErrnoException).code ?? (err as Error).message}`);
  }
  try {
    return JSON.parse(raw);
  } catch {
    throw new Error(`Malformed JSON in roster file ${rosterPath}`);
  }
};

export const formatInstalls = (n?: number): string =>
  n === undefined ? "" : n >= 1000 ? `${(n / 1000).toFixed(1)}K` : String(n);
