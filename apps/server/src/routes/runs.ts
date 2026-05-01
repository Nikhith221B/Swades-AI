import { db, evalAttempt, evalRun, evalRunCase } from "@test-evals/db";
import { desc, eq, asc } from "drizzle-orm";
import { Hono } from "hono";
import { resumeRun } from "../services/resume-run.service";

export const runsRouter = new Hono();

runsRouter.get("/", async (c) => {
  const runs = await db.select().from(evalRun).orderBy(desc(evalRun.createdAt));

  return c.json({
    runs,
  });
});

runsRouter.get("/:id", async (c) => {
  const id = c.req.param("id");

  const runRows = await db.select().from(evalRun).where(eq(evalRun.id, id)).limit(1);

  const run = runRows[0];

  if (!run) {
    return c.json({ error: "Run not found" }, 404);
  }

  const cases = await db
    .select()
    .from(evalRunCase)
    .where(eq(evalRunCase.runId, id))
    .orderBy(asc(evalRunCase.transcriptId));

  const attempts = await db
    .select()
    .from(evalAttempt)
    .where(eq(evalAttempt.runId, id))
    .orderBy(asc(evalAttempt.transcriptId), asc(evalAttempt.attemptNumber));

  return c.json({
    run,
    cases,
    attempts,
  });
});

runsRouter.post("/:id/resume", async (c) => {
  const id = c.req.param("id");

  try {
    const result = await resumeRun({ runId: id });
    return c.json({
      ok: true,
      ...result,
    });
  } catch (error) {
    return c.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "Unknown error",
      },
      400,
    );
  }
});