import { db, evalAttempt, evalRun, evalRunCase } from "@test-evals/db";
import type { ClinicalExtraction } from "@test-evals/shared";
import { makeId } from "../lib/id";
import type { RunSummary } from "./runner.service";
import { eq, and } from "drizzle-orm";

type AttemptRecord = {
  attempt: number;
  rawText?: string;
  output: unknown;
  validationErrors: string[];
  usage?: {
    input_tokens: number;
    output_tokens: number;
    cache_read_input_tokens: number;
    cache_creation_input_tokens: number;
  };
};

function asDbNumber(value: number | undefined | null): string {
  return String(value ?? 0);
}

export async function saveRunSummary(
  summary: RunSummary,
  args: {
    model: string;
    promptHash: string;
    runId?: string;
  },
) {
  const runId = args.runId ?? makeId("run");

  if (args.runId) {
    await db
      .update(evalRun)
      .set({
        strategy: summary.strategy,
        model: args.model,
        promptHash: args.promptHash,
        status: "completed",
        totalCases: summary.totalCases,
        completedCases: summary.completedCases,
        successCount: summary.successCount,
        schemaFailureCount: summary.schemaFailureCount,
        hallucinationCount: summary.hallucinationCount,
        averageOverallScore: asDbNumber(summary.averageOverallScore),
        inputTokens: summary.tokenUsage.inputTokens,
        outputTokens: summary.tokenUsage.outputTokens,
        cacheReadInputTokens: summary.tokenUsage.cacheReadInputTokens,
        cacheCreationInputTokens: summary.tokenUsage.cacheCreationInputTokens,
        totalCostUsd: String(summary.tokenUsage.estimatedCostUsd),
        finishedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(evalRun.id, runId));
  } else {
    await db.insert(evalRun).values({
      id: runId,
      strategy: summary.strategy,
      model: args.model,
      promptHash: args.promptHash,
      status: "completed",
      totalCases: summary.totalCases,
      completedCases: summary.completedCases,
      successCount: summary.successCount,
      schemaFailureCount: summary.schemaFailureCount,
      hallucinationCount: summary.hallucinationCount,
      averageOverallScore: asDbNumber(summary.averageOverallScore),
      inputTokens: summary.tokenUsage.inputTokens,
      outputTokens: summary.tokenUsage.outputTokens,
      cacheReadInputTokens: summary.tokenUsage.cacheReadInputTokens,
      cacheCreationInputTokens: summary.tokenUsage.cacheCreationInputTokens,
      totalCostUsd: String(summary.tokenUsage.estimatedCostUsd),
      startedAt: new Date(),
      finishedAt: new Date(),
    });
  }

  for (const item of summary.cases) {
    const existingCaseRows = await db
      .select()
      .from(evalRunCase)
      .where(
        and(
          eq(evalRunCase.runId, runId),
          eq(evalRunCase.transcriptId, item.id),
        ),
      )
      .limit(1);

    let runCaseId = existingCaseRows[0]?.id;

    if (!runCaseId) {
      runCaseId = makeId("case");

      await db.insert(evalRunCase).values({
        id: runCaseId,
        runId,
        transcriptId: item.id,
        success: item.success,
        schemaInvalid: item.schemaInvalid,
        extraction: item.extraction as ClinicalExtraction | null,
        gold: item.gold ?? null,
        evaluation: item.evaluation ?? null,
        attemptCount: item.attempts,
        chiefComplaintScore: asDbNumber(item.evaluation?.chiefComplaintScore),
        vitalsScore: asDbNumber(item.evaluation?.vitalsScore),
        medicationF1: asDbNumber(item.evaluation?.medicationScore?.f1),
        diagnosisF1: asDbNumber(item.evaluation?.diagnosisScore?.f1),
        planF1: asDbNumber(item.evaluation?.planScore?.f1),
        followUpScore: asDbNumber(item.evaluation?.followUpScore),
        overallScore: asDbNumber(item.evaluation?.overallScore),
        hallucinationCount: item.evaluation?.hallucinationCount ?? 0,
        inputTokens:
          item.attemptDetails?.reduce((sum, a) => sum + (a.usage?.input_tokens ?? 0), 0) ?? 0,
        outputTokens:
          item.attemptDetails?.reduce((sum, a) => sum + (a.usage?.output_tokens ?? 0), 0) ?? 0,
        cacheReadInputTokens:
          item.attemptDetails?.reduce(
            (sum, a) => sum + (a.usage?.cache_read_input_tokens ?? 0),
            0,
          ) ?? 0,
        cacheCreationInputTokens:
          item.attemptDetails?.reduce(
            (sum, a) => sum + (a.usage?.cache_creation_input_tokens ?? 0),
            0,
          ) ?? 0,
      });
    }

    for (const attempt of item.attemptDetails ?? []) {
      await db
        .insert(evalAttempt)
        .values({
          id: makeId("attempt"),
          runId,
          runCaseId,
          transcriptId: item.id,
          attemptNumber: attempt.attempt,
          rawText: attempt.rawText ?? null,
          output: attempt.output ?? null,
          validationErrors: attempt.validationErrors,
          inputTokens: attempt.usage?.input_tokens ?? 0,
          outputTokens: attempt.usage?.output_tokens ?? 0,
          cacheReadInputTokens: attempt.usage?.cache_read_input_tokens ?? 0,
          cacheCreationInputTokens: attempt.usage?.cache_creation_input_tokens ?? 0,
        })
        .onConflictDoNothing();
    }
  }

  return { runId };
}