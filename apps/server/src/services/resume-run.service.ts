import { db, evalRun, evalRunCase } from "@test-evals/db";
import { and, eq } from "drizzle-orm";
import { buildPromptFingerprint } from "@test-evals/llm";
import { loadDataset } from "./dataset.service";
import { runEvaluation } from "./runner.service";
import { saveRunSummary } from "./run-store.service";
import { recomputeRunSummaryFromDb } from "./recompute-run-summary.service";

export async function resumeRun(args: { runId: string }) {
  const runRows = await db
    .select()
    .from(evalRun)
    .where(eq(evalRun.id, args.runId))
    .limit(1);

  const run = runRows[0];

  if (!run) {
    throw new Error(`Run not found: ${args.runId}`);
  }

  const completedRows = await db
    .select({ transcriptId: evalRunCase.transcriptId })
    .from(evalRunCase)
    .where(eq(evalRunCase.runId, args.runId));

  const completedTranscriptIds = new Set(completedRows.map((row) => row.transcriptId));

  const dataset = await loadDataset();
  const remaining = dataset.filter((item) => !completedTranscriptIds.has(item.id));

  const promptHash = buildPromptFingerprint({
    strategy: run.strategy as "zero_shot" | "few_shot" | "cot",
    model: run.model,
  });

  const partialSummary = await runEvaluation(
    run.strategy as "zero_shot" | "few_shot" | "cot",
    remaining.length,
    {
      model: run.model,
      force: false,
      casesOverride: remaining,
    },
  );

  const mergedTotalCases = dataset.length;

  const mergedSummary = {
    ...partialSummary,
    totalCases: mergedTotalCases,
  };

  const saved = await saveRunSummary(mergedSummary, {
    model: run.model,
    promptHash,
    runId: run.id,
  });

  await saveRunSummary(partialSummary, {
    model: run.model,
    promptHash,
    runId: run.id,
  });

  const recomputed = await recomputeRunSummaryFromDb(run.id);

  await db
    .update(evalRun)
    .set({
      status: "completed",
      totalCases: dataset.length,
      completedCases: recomputed.completedCases,
      successCount: recomputed.successCount,
      schemaFailureCount: recomputed.schemaFailureCount,
      hallucinationCount: recomputed.hallucinationCount,
      averageOverallScore: String(recomputed.averageOverallScore),
      inputTokens: recomputed.inputTokens,
      outputTokens: recomputed.outputTokens,
      cacheReadInputTokens: recomputed.cacheReadInputTokens,
      cacheCreationInputTokens: recomputed.cacheCreationInputTokens,
      totalCostUsd: String(recomputed.estimatedCostUsd),
      finishedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(evalRun.id, run.id));

  return { runId: run.id };

}