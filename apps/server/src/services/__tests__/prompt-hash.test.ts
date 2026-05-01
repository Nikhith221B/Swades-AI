import { expect, test } from "bun:test";
import { buildPromptFingerprint } from "@test-evals/llm";

test("prompt hash is stable for same inputs", () => {
  const a = buildPromptFingerprint({
    strategy: "zero_shot",
    model: "claude-haiku-4-5-20251001",
  });

  const b = buildPromptFingerprint({
    strategy: "zero_shot",
    model: "claude-haiku-4-5-20251001",
  });

  expect(a).toBe(b);
});

test("prompt hash changes when strategy changes", () => {
  const a = buildPromptFingerprint({
    strategy: "zero_shot",
    model: "claude-haiku-4-5-20251001",
  });

  const b = buildPromptFingerprint({
    strategy: "few_shot",
    model: "claude-haiku-4-5-20251001",
  });

  expect(a).not.toBe(b);
});