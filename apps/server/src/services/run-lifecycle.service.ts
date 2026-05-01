import { db, evalRun } from "@test-evals/db";
import { eq } from "drizzle-orm";
import { makeId } from "../lib/id";

export async function createRunningRun(args: {
  strategy: string;
  model: string;
  promptHash: string;
  totalCases: number;
}) {
  const runId = makeId("run");

  await db.insert(evalRun).values({
    id: runId,
    strategy: args.strategy,
    model: args.model,
    promptHash: args.promptHash,
    status: "running",
    totalCases: args.totalCases,
    completedCases: 0,
    successCount: 0,
    schemaFailureCount: 0,
    hallucinationCount: 0,
    averageOverallScore: "0",
    inputTokens: 0,
    outputTokens: 0,
    cacheReadInputTokens: 0,
    cacheCreationInputTokens: 0,
    totalCostUsd: "0",
    startedAt: new Date(),
  });

  return { runId };
}

export async function markRunCompleted(args: {
  runId: string;
  completedCases: number;
  successCount: number;
  schemaFailureCount: number;
  hallucinationCount: number;
  averageOverallScore: number;
  inputTokens: number;
  outputTokens: number;
  cacheReadInputTokens: number;
  cacheCreationInputTokens: number;
  totalCostUsd: number;
}) {
  await db
    .update(evalRun)
    .set({
      status: "completed",
      completedCases: args.completedCases,
      successCount: args.successCount,
      schemaFailureCount: args.schemaFailureCount,
      hallucinationCount: args.hallucinationCount,
      averageOverallScore: String(args.averageOverallScore),
      inputTokens: args.inputTokens,
      outputTokens: args.outputTokens,
      cacheReadInputTokens: args.cacheReadInputTokens,
      cacheCreationInputTokens: args.cacheCreationInputTokens,
      totalCostUsd: String(args.totalCostUsd),
      finishedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(evalRun.id, args.runId));
}

export async function markRunFailed(runId: string) {
  await db
    .update(evalRun)
    .set({
      status: "failed",
      finishedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(evalRun.id, runId));
}