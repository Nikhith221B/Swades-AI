import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

export type EvalCase = {
  id: string;
  transcript: string;
  gold: unknown;
};

function resolveDataDir(): string {
  const cwd = process.cwd();

  // When running from repo root
  if (cwd.endsWith("test-evals")) {
    return path.join(cwd, "data");
  }

  // When running from apps/server
  if (cwd.endsWith(path.join("test-evals", "apps", "server"))) {
    return path.resolve(cwd, "..", "..", "data");
  }

  // Fallback: assume repo-root-style launch
  return path.resolve(cwd, "data");
}

const DATA_DIR = resolveDataDir();
const TRANSCRIPTS_DIR = path.join(DATA_DIR, "transcripts");
const GOLD_DIR = path.join(DATA_DIR, "gold");

function stripExtension(filename: string): string {
  return filename.replace(/\.[^/.]+$/, "");
}

export async function loadDataset(): Promise<EvalCase[]> {
  const transcriptFiles = await readdir(TRANSCRIPTS_DIR);

  const txtFiles = transcriptFiles.filter((file) => file.endsWith(".txt"));

  const cases: EvalCase[] = [];

  for (const txtFile of txtFiles) {
    const id = stripExtension(txtFile);
    const transcriptPath = path.join(TRANSCRIPTS_DIR, txtFile);
    const goldPath = path.join(GOLD_DIR, `${id}.json`);

    const [transcript, goldRaw] = await Promise.all([
      readFile(transcriptPath, "utf-8"),
      readFile(goldPath, "utf-8"),
    ]);

    const gold = JSON.parse(goldRaw);

    cases.push({
      id,
      transcript: transcript.trim(),
      gold,
    });
  }

  cases.sort((a, b) => a.id.localeCompare(b.id));

  return cases;
}