import { expect, test } from "bun:test";
import { computePRF1 } from "../evaluate.service";

test("computePRF1 returns correct values for simple case", () => {
  const result = computePRF1(2, 1, 1);

  expect(result.precision).toBeCloseTo(2 / 3, 5);
  expect(result.recall).toBeCloseTo(2 / 3, 5);
  expect(result.f1).toBeCloseTo(2 / 3, 5);
});