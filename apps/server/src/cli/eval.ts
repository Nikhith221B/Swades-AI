import { runEvaluation } from "../services/runner.service";
import type { PromptStrategy } from "../services/extract.service";
import { buildPromptFingerprint } from "@test-evals/llm";
import { saveRunSummary } from "../services/run-store.service";

function getArg(name: string): string | undefined {
  const prefix = `--${name}=`;
  const arg = process.argv.find((item) => item.startsWith(prefix));
  return arg?.slice(prefix.length);
}

function parseForce(): boolean {
    const raw = getArg("force");
    return raw === "true";
  }
function parseStrategy(): PromptStrategy {
  const strategy = getArg("strategy");

  if (strategy === "zero_shot" || strategy === "few_shot" || strategy === "cot") {
    return strategy;
  }

  return "zero_shot";
}

function parseLimit(): number {
  const raw = getArg("limit");
  if (!raw) return 3;

  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return 3;

  return parsed;
}

async function main() {
  const strategy = parseStrategy();
  const limit = parseLimit();
  const force = parseForce();

  console.log(`Running eval with strategy=${strategy}, limit=${limit}, force=${force}`);

  const model = "claude-haiku-4-5-20251001";
  const summary = await runEvaluation(strategy, limit, {
    model,
    force,
  });

  const promptHash = buildPromptFingerprint({
    strategy,
    model,
  });
  
  const saved = await saveRunSummary(summary, {
    model,
    promptHash,
  });

  console.log("");
  console.log("=== Eval Summary ===");
  console.log(`Strategy: ${summary.strategy}`);
  console.log(`Total cases: ${summary.totalCases}`);
  console.log(`Completed: ${summary.completedCases}`);
  console.log(`Succeeded: ${summary.successCount}`);
  console.log(`Schema failures: ${summary.schemaFailureCount}`);
  console.log(`Hallucinations: ${summary.hallucinationCount}`);
  console.log(`Average overall score: ${summary.averageOverallScore.toFixed(4)}`);
  console.log(`Input tokens: ${summary.tokenUsage.inputTokens}`);
  console.log(`Output tokens: ${summary.tokenUsage.outputTokens}`);
  console.log(`Cache read tokens: ${summary.tokenUsage.cacheReadInputTokens}`);
  console.log(`Cache creation tokens: ${summary.tokenUsage.cacheCreationInputTokens}`);
  if (summary.tokenUsage.cacheReadInputTokens > 0) {
    console.log("Prompt caching verified: cache read tokens were used.");
  } else {
    console.log("Prompt caching not observed on this run.");
  }
  console.log(`Estimated cost USD: ${summary.tokenUsage.estimatedCostUsd.toFixed(6)}`);
  console.log(`Saved run: ${saved.runId}`);
  console.log("");

  console.log("=== Per-case ===");
  for (const item of summary.cases) {
    console.log(
      [
        item.id,
        `success=${item.success}`,
        `attempts=${item.attempts}`,
        `schemaInvalid=${item.schemaInvalid}`,
        `overall=${item.evaluation?.overallScore?.toFixed(4) ?? "n/a"}`,
        `hallucinations=${item.evaluation?.hallucinationCount ?? 0}`,
      ].join(" | "),
    );
  }
}

main().catch((error) => {
  console.error("CLI eval failed");
  console.error(error);
  process.exit(1);
});