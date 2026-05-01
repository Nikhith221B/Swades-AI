import { buildPromptFingerprint } from "@test-evals/llm";
import type { ClinicalExtraction } from "@test-evals/shared";
import pLimit from "p-limit";

import { estimateHaikuCostUsd } from "../lib/cost";
import { getCachedCaseResult, saveCachedCaseResult } from "./case-cache.service";
import { loadDataset } from "./dataset.service";
import { extractStructuredData, type PromptStrategy } from "./extract.service";
import { evaluateCase, type CaseEvaluation } from "./evaluate.service";

export type RunCaseResult = {
  id: string;
  success: boolean;
  extraction: ClinicalExtraction | null;
  gold: ClinicalExtraction | null;
  evaluation: CaseEvaluation | null;
  attempts: number;
  schemaInvalid: boolean;
  attemptDetails: Array<{
    attempt: number;
    output: unknown;
    validationErrors: string[];
    rawText?: string;
    usage?: {
      input_tokens: number;
      output_tokens: number;
      cache_read_input_tokens: number;
      cache_creation_input_tokens: number;
    };
  }>;
};

export type RunSummary = {
  strategy: PromptStrategy;
  totalCases: number;
  completedCases: number;
  successCount: number;
  schemaFailureCount: number;
  hallucinationCount: number;
  averageOverallScore: number;
  tokenUsage: {
    inputTokens: number;
    outputTokens: number;
    cacheReadInputTokens: number;
    cacheCreationInputTokens: number;
    estimatedCostUsd: number;
  };
  cases: RunCaseResult[];
};

async function processEvalCase(args: {
  evalCase: Awaited<ReturnType<typeof loadDataset>>[number];
  strategy: PromptStrategy;
  model: string;
  promptHash: string;
  force: boolean;
}): Promise<RunCaseResult> {
  const { evalCase, strategy, model, promptHash, force } = args;

  let extractResult:
    | {
        success: boolean;
        extraction: ClinicalExtraction | null;
        attempts: Array<{
          attempt: number;
          output: unknown;
          validationErrors: string[];
          rawText?: string;
          usage?: {
            input_tokens: number;
            output_tokens: number;
            cache_read_input_tokens: number;
            cache_creation_input_tokens: number;
          };
        }>;
      }
    | undefined;

  if (!force) {
    const cached = await getCachedCaseResult({
      strategy,
      model,
      promptHash,
      transcriptId: evalCase.id,
    });

    if (cached) {
      console.log(`Cache hit for transcript ${evalCase.id}`);
      extractResult = {
        success: cached.success,
        extraction: cached.extraction,
        attempts: cached.attempts,
      };
    }
  }

  if (!extractResult) {
    console.log(`Cache miss for transcript ${evalCase.id}`);

    extractResult = await extractStructuredData(
      evalCase.transcript,
      strategy,
      model,
    );

    await saveCachedCaseResult({
      strategy,
      model,
      promptHash,
      transcriptId: evalCase.id,
      success: extractResult.success,
      extraction: extractResult.extraction,
      attempts: extractResult.attempts,
    });
  }

  const schemaInvalid = !extractResult.success || !extractResult.extraction;

  const evaluation =
    extractResult.extraction != null
      ? evaluateCase(
          evalCase.transcript,
          extractResult.extraction,
          evalCase.gold as ClinicalExtraction,
        )
      : null;

  return {
    id: evalCase.id,
    success: extractResult.success,
    extraction: extractResult.extraction,
    gold: evalCase.gold as ClinicalExtraction,
    evaluation,
    attempts: extractResult.attempts.length,
    schemaInvalid,
    attemptDetails: extractResult.attempts,
  };
}

export async function runEvaluation(
  strategy: PromptStrategy,
  limit = 3,
  options?: {
    model?: string;
    force?: boolean;
    casesOverride?: Awaited<ReturnType<typeof loadDataset>>;
  },
): Promise<RunSummary> {
  const dataset = options?.casesOverride ?? (await loadDataset());
  const selectedCases = dataset.slice(0, limit);

  const model = options?.model ?? "claude-haiku-4-5-20251001";
  const force = options?.force ?? false;

  const promptHash = buildPromptFingerprint({
    strategy,
    model,
  });

  const limitConcurrency = pLimit(5);

  const results = await Promise.all(
    selectedCases.map((evalCase) =>
      limitConcurrency(() =>
        processEvalCase({
          evalCase,
          strategy,
          model,
          promptHash,
          force,
        }),
      ),
    ),
  );

  const completedCases = results.length;
  const successCount = results.filter((r) => r.success).length;
  const schemaFailureCount = results.filter((r) => r.schemaInvalid).length;

  const scoredCases = results.filter((r) => r.evaluation != null);

  const averageOverallScore =
    scoredCases.length === 0
      ? 0
      : scoredCases.reduce((sum, r) => sum + (r.evaluation?.overallScore ?? 0), 0) /
        scoredCases.length;

  const hallucinationCount = scoredCases.reduce(
    (sum, r) => sum + (r.evaluation?.hallucinationCount ?? 0),
    0,
  );

  const inputTokens = results.reduce(
    (sum, r) =>
      sum +
      r.attemptDetails.reduce(
        (inner, a) => inner + (a.usage?.input_tokens ?? 0),
        0,
      ),
    0,
  );

  const outputTokens = results.reduce(
    (sum, r) =>
      sum +
      r.attemptDetails.reduce(
        (inner, a) => inner + (a.usage?.output_tokens ?? 0),
        0,
      ),
    0,
  );

  const cacheReadInputTokens = results.reduce(
    (sum, r) =>
      sum +
      r.attemptDetails.reduce(
        (inner, a) => inner + (a.usage?.cache_read_input_tokens ?? 0),
        0,
      ),
    0,
  );

  const cacheCreationInputTokens = results.reduce(
    (sum, r) =>
      sum +
      r.attemptDetails.reduce(
        (inner, a) => inner + (a.usage?.cache_creation_input_tokens ?? 0),
        0,
      ),
    0,
  );

  const estimatedCostUsd = estimateHaikuCostUsd({
    inputTokens,
    outputTokens,
  });

  return {
    strategy,
    totalCases: selectedCases.length,
    completedCases,
    successCount,
    schemaFailureCount,
    hallucinationCount,
    averageOverallScore,
    tokenUsage: {
      inputTokens,
      outputTokens,
      cacheReadInputTokens,
      cacheCreationInputTokens,
      estimatedCostUsd,
    },
    cases: results,
  };
}