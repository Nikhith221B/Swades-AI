import { db, evalCaseCache } from "@test-evals/db";
import { and, eq } from "drizzle-orm";
import type { ClinicalExtraction } from "@test-evals/shared";
import { makeId } from "../lib/id";

type AttemptUsage = {
  input_tokens: number;
  output_tokens: number;
  cache_read_input_tokens: number;
  cache_creation_input_tokens: number;
};

export type CachedAttempt = {
  attempt: number;
  output: unknown;
  validationErrors: string[];
  rawText?: string;
  usage?: AttemptUsage;
};

export type CachedCaseResult = {
  success: boolean;
  extraction: ClinicalExtraction | null;
  attempts: CachedAttempt[];
};

export async function getCachedCaseResult(args: {
  strategy: string;
  model: string;
  promptHash: string;
  transcriptId: string;
}): Promise<CachedCaseResult | null> {
  const rows = await db
    .select()
    .from(evalCaseCache)
    .where(
      and(
        eq(evalCaseCache.strategy, args.strategy),
        eq(evalCaseCache.model, args.model),
        eq(evalCaseCache.promptHash, args.promptHash),
        eq(evalCaseCache.transcriptId, args.transcriptId),
      ),
    )
    .limit(1);

  const row = rows[0];
  if (!row) return null;

  return {
    success: row.success === "true",
    extraction: (row.extraction as ClinicalExtraction | null) ?? null,
    attempts: (row.attempts as CachedAttempt[] | null) ?? [],
  };
}

export async function saveCachedCaseResult(args: {
  strategy: string;
  model: string;
  promptHash: string;
  transcriptId: string;
  success: boolean;
  extraction: ClinicalExtraction | null;
  attempts: CachedAttempt[];
}) {
  const inputTokens = args.attempts.reduce(
    (sum, a) => sum + (a.usage?.input_tokens ?? 0),
    0,
  );

  const outputTokens = args.attempts.reduce(
    (sum, a) => sum + (a.usage?.output_tokens ?? 0),
    0,
  );

  const cacheReadInputTokens = args.attempts.reduce(
    (sum, a) => sum + (a.usage?.cache_read_input_tokens ?? 0),
    0,
  );

  const cacheCreationInputTokens = args.attempts.reduce(
    (sum, a) => sum + (a.usage?.cache_creation_input_tokens ?? 0),
    0,
  );

  await db
    .insert(evalCaseCache)
    .values({
      id: makeId("cache"),
      strategy: args.strategy,
      model: args.model,
      promptHash: args.promptHash,
      transcriptId: args.transcriptId,
      success: args.success ? "true" : "false",
      extraction: args.extraction,
      attempts: args.attempts,
      inputTokens,
      outputTokens,
      cacheReadInputTokens,
      cacheCreationInputTokens,
    })
    .onConflictDoUpdate({
      target: [
        evalCaseCache.strategy,
        evalCaseCache.model,
        evalCaseCache.promptHash,
        evalCaseCache.transcriptId,
      ],
      set: {
        success: args.success ? "true" : "false",
        extraction: args.extraction,
        attempts: args.attempts,
        inputTokens,
        outputTokens,
        cacheReadInputTokens,
        cacheCreationInputTokens,
        updatedAt: new Date(),
      },
    });
}