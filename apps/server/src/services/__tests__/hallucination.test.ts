import { expect, test } from "bun:test";
import type { ClinicalExtraction } from "@test-evals/shared";
import { detectHallucinations } from "../evaluate.service";

const baseExtraction: ClinicalExtraction = {
  chief_complaint: "headache",
  vitals: {
    bp: null,
    hr: null,
    temp_f: null,
    spo2: null,
  },
  medications: [],
  diagnoses: [],
  plan: [],
  follow_up: {
    interval_days: null,
    reason: null,
  },
};

test("detectHallucinations flags unsupported content", () => {
  const transcript = "Patient reports a mild headache for two days.";

  const extraction: ClinicalExtraction = {
    ...baseExtraction,
    plan: ["start insulin immediately"],
  };

  const result = detectHallucinations(transcript, extraction);

  expect(result.count).toBeGreaterThan(0);
});

test("detectHallucinations does not flag grounded content", () => {
  const transcript = "Patient reports a mild headache for two days.";

  const extraction: ClinicalExtraction = {
    ...baseExtraction,
  };

  const result = detectHallucinations(transcript, extraction);

  expect(result.count).toBe(0);
});