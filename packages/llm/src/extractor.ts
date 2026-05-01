import { env } from "@test-evals/env/server";
import { createAnthropicClient } from "./client";
import { buildSystemPrompt, type PromptStrategy } from "./prompts";
import { extractionToolSchema } from "./tool-schema";
import { withRetry } from "../../../apps/server/src/lib/retry";

export type LlmUsage = {
  input_tokens: number;
  output_tokens: number;
  cache_read_input_tokens: number;
  cache_creation_input_tokens: number;
};

export type LlmAttemptResult = {
  rawText: string;
  parsed: unknown | null;
  usage: LlmUsage;
};

export async function callExtractionModel(
  transcript: string,
  strategy: PromptStrategy,
  validationErrors?: string[],
  model = "claude-haiku-4-5-20251001",
): Promise<LlmAttemptResult> {
  const client = createAnthropicClient(env.ANTHROPIC_API_KEY);

  const errorFeedback =
    validationErrors && validationErrors.length > 0
      ? `

Your previous tool submission failed schema validation.

Fix these errors exactly:
- ${validationErrors.join("\n- ")}

Return the corrected result only through the tool.
`
      : "";

      const response = await withRetry(() =>
        client.messages.create({
          model,
          max_tokens: 1200,
          system: [
            {
              type: "text",
              text: buildSystemPrompt(strategy),
              cache_control: { type: "ephemeral" },
            },
            ...(errorFeedback
              ? [
                  {
                    type: "text" as const,
                    text: errorFeedback,
                  },
                ]
              : []),
          ],
          messages: [
            {
              role: "user",
              content: [
                {
                  type: "text",
                  text: `Extract structured clinical data from this transcript and submit it with the tool.
    
    Transcript:
    """${transcript}"""`,
                },
              ],
            },
          ],
          tools: [
            {
              name: "submit_extraction",
              description: "Submit the structured clinical extraction.",
              input_schema: extractionToolSchema,
            },
          ],
          tool_choice: {
            type: "tool",
            name: "submit_extraction",
          },
        }),
      );

  let parsed: unknown | null = null;
  const rawParts: string[] = [];

  for (const block of response.content ?? []) {
    if (block.type === "tool_use" && block.name === "submit_extraction") {
      parsed = block.input;
      rawParts.push(JSON.stringify(block.input, null, 2));
    } else if (block.type === "text") {
      rawParts.push(block.text);
    }
  }

  return {
    rawText: rawParts.join("\n").trim(),
    parsed,
    usage: {
      input_tokens: response.usage.input_tokens ?? 0,
      output_tokens: response.usage.output_tokens ?? 0,
      cache_read_input_tokens: response.usage.cache_read_input_tokens ?? 0,
      cache_creation_input_tokens: response.usage.cache_creation_input_tokens ?? 0,
    },
  };
}