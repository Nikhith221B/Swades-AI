import type { ClinicalExtraction } from "@test-evals/shared";
import { callExtractionModel } from "@test-evals/llm";
import { validateExtraction } from "./schema.service";

export type PromptStrategy = "zero_shot" | "few_shot" | "cot";

export type ExtractionAttempt = {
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
};

type ModelCaller = typeof callExtractionModel;

let modelCaller: ModelCaller = callExtractionModel;

export function setModelCallerForTests(fn: ModelCaller) {
  modelCaller = fn;
}

export function resetModelCallerForTests() {
  modelCaller = callExtractionModel;
}

export type ExtractResult = {
  success: boolean;
  extraction: ClinicalExtraction | null;
  attempts: ExtractionAttempt[];
};

export async function extractStructuredData(
  transcript: string,
  strategy: PromptStrategy,
  model = "claude-haiku-4-5-20251001",
): Promise<ExtractResult> {
  const attempts: ExtractionAttempt[] = [];
  let priorErrors: string[] = [];

  for (let attempt = 1; attempt <= 3; attempt++) {
    const modelResult = await modelCaller(
        transcript,
        strategy,
        priorErrors,
        model,
      );

    const parsed = modelResult.parsed;
    const validation = await validateExtraction(parsed);

    const validationErrors = validation.ok
      ? []
      : parsed == null
        ? ["Model did not return valid structured output."]
        : validation.errors;

    attempts.push({
      attempt,
      output: parsed,
      validationErrors,
      rawText: modelResult.rawText,
      usage: modelResult.usage,
    });

    if (validation.ok) {
      return {
        success: true,
        extraction: parsed as ClinicalExtraction,
        attempts,
      };
    }

    priorErrors = validationErrors;
  }

  return {
    success: false,
    extraction: null,
    attempts,
  };
}