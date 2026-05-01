import { afterEach, expect, test } from "bun:test";
import {
  extractStructuredData,
  resetModelCallerForTests,
  setModelCallerForTests,
} from "../extract.service";

afterEach(() => {
  resetModelCallerForTests();
});

test("extractStructuredData retries after invalid output and succeeds", async () => {
  let callCount = 0;

  setModelCallerForTests(async () => {
    callCount++;

    if (callCount === 1) {
      return {
        rawText: "bad",
        parsed: { chief_complaint: "" }, // invalid
        usage: {
          input_tokens: 1,
          output_tokens: 1,
          cache_read_input_tokens: 0,
          cache_creation_input_tokens: 0,
        },
      };
    }

    return {
      rawText: "good",
      parsed: {
        chief_complaint: "headache",
        vitals: { bp: null, hr: null, temp_f: null, spo2: null },
        medications: [],
        diagnoses: [],
        plan: [],
        follow_up: { interval_days: null, reason: null },
      },
      usage: {
        input_tokens: 1,
        output_tokens: 1,
        cache_read_input_tokens: 0,
        cache_creation_input_tokens: 0,
      },
    };
  });

  const result = await extractStructuredData(
    "Patient has headache",
    "zero_shot",
    "claude-haiku-4-5-20251001",
  );

  expect(result.success).toBe(true);
  expect(result.attempts.length).toBe(2);
});