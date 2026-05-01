import { expect, test } from "bun:test";
import type { Medication } from "@test-evals/shared";
import { medicationMatch, normalizeDose, normalizeFrequency } from "../evaluate.service";

test("normalizeDose treats 10 mg and 10mg as equal", () => {
  expect(normalizeDose("10 mg")).toBe(normalizeDose("10mg"));
});

test("normalizeFrequency treats BID and twice daily as equal", () => {
  expect(normalizeFrequency("BID")).toBe(normalizeFrequency("twice daily"));
});

test("medicationMatch matches fuzzy-equivalent medication fields", () => {
  const predicted: Medication = {
    name: "metformin",
    dose: "10mg",
    frequency: "BID",
    route: null,
  };

  const gold: Medication = {
    name: "Metformin",
    dose: "10 mg",
    frequency: "twice daily",
    route: null,
  };

  expect(medicationMatch(predicted, gold)).toBe(true);
});