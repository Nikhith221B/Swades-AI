import { createHash } from "node:crypto";
import { buildSystemPrompt, type PromptStrategy } from "./prompts";
import { extractionToolSchema } from "./tool-schema";

export function buildPromptFingerprint(args: {
  strategy: PromptStrategy;
  model: string;
}): string {
  const payload = JSON.stringify({
    strategy: args.strategy,
    model: args.model,
    systemPrompt: buildSystemPrompt(args.strategy),
    toolSchema: extractionToolSchema,
  });

  return createHash("sha256").update(payload).digest("hex");
}