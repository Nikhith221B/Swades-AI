import { expect, test } from "bun:test";
import { withRetry } from "../../lib/retry";

test("withRetry retries on 429 and then succeeds", async () => {
  let calls = 0;

  const result = await withRetry(async () => {
    calls++;

    if (calls === 1) {
      const error: any = new Error("rate limited");
      error.status = 429;
      throw error;
    }

    return "ok";
  }, { retries: 2, baseDelayMs: 1 });

  expect(result).toBe("ok");
  expect(calls).toBe(2);
});