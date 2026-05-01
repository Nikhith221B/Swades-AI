import { db, evalAttempt, evalRunCase } from "@test-evals/db";
import { eq } from "drizzle-orm";
import { estimateHaikuCostUsd } from "../lib/cost";

function toNumber(value: unknown): number {
  if (value == null) return 0;
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

export async function recomputeRunSummaryFromDb(runId: string) {
  const cases = await db.select().from(evalRunCase).where(eq(evalRunCase.runId, runId));
  const attempts = await db.select().from(evalAttempt).where(eq(evalAttempt.runId, runId));

  const completedCases = cases.length;
  const successCount = cases.filter((c) => c.success).length;
  const schemaFailureCount = cases.filter((c) => c.schemaInvalid).length;
  const hallucinationCount = cases.reduce((sum, c) => sum + (c.hallucinationCount ?? 0), 0);

  const averageOverallScore =
    cases.length === 0
      ? 0
      : cases.reduce((sum, c) => sum + toNumber(c.overallScore), 0) / cases.length;

  const inputTokens = attempts.reduce((sum, a) => sum + (a.inputTokens ?? 0), 0);
  const outputTokens = attempts.reduce((sum, a) => sum + (a.outputTokens ?? 0), 0);
  const cacheReadInputTokens = attempts.reduce(
    (sum, a) => sum + (a.cacheReadInputTokens ?? 0),
    0,
  );
  const cacheCreationInputTokens = attempts.reduce(
    (sum, a) => sum + (a.cacheCreationInputTokens ?? 0),
    0,
  );

  const estimatedCostUsd = estimateHaikuCostUsd({
    inputTokens,
    outputTokens,
  });

  return {
    completedCases,
    successCount,
    schemaFailureCount,
    hallucinationCount,
    averageOverallScore,
    inputTokens,
    outputTokens,
    cacheReadInputTokens,
    cacheCreationInputTokens,
    estimatedCostUsd,
  };
}