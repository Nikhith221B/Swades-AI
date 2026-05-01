import { db, evalRun, evalRunCase } from "@test-evals/db";
import { and, eq, inArray } from "drizzle-orm";
import { Hono } from "hono";

type CaseRow = typeof evalRunCase.$inferSelect;
type RunRow = typeof evalRun.$inferSelect;

type FieldAggregate = {
  runA: number;
  runB: number;
  delta: number;
  winner: "runA" | "runB" | "tie";
};

function toNumber(value: unknown): number {
  if (value == null) return 0;
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function winner(runA: number, runB: number): "runA" | "runB" | "tie" {
  if (runB > runA) return "runB";
  if (runA > runB) return "runA";
  return "tie";
}

function avg(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}

function buildFieldAggregate(runA: number, runB: number): FieldAggregate {
  return {
    runA,
    runB,
    delta: runB - runA,
    winner: winner(runA, runB),
  };
}

function aggregateCases(cases: CaseRow[]) {
  return {
    overall: avg(cases.map((c) => toNumber(c.overallScore))),
    chiefComplaint: avg(cases.map((c) => toNumber(c.chiefComplaintScore))),
    vitals: avg(cases.map((c) => toNumber(c.vitalsScore))),
    medications: avg(cases.map((c) => toNumber(c.medicationF1))),
    diagnoses: avg(cases.map((c) => toNumber(c.diagnosisF1))),
    plan: avg(cases.map((c) => toNumber(c.planF1))),
    followUp: avg(cases.map((c) => toNumber(c.followUpScore))),
    hallucinations: avg(cases.map((c) => toNumber(c.hallucinationCount))),
  };
}

function safeLabel(run: RunRow): string {
  return `${run.strategy} | ${run.model}`;
}

export const compareRouter = new Hono();

compareRouter.get("/", async (c) => {
  const runAId = c.req.query("runA");
  const runBId = c.req.query("runB");

  if (!runAId || !runBId) {
    return c.json({ error: "runA and runB are required" }, 400);
  }

  const runs = await db
    .select()
    .from(evalRun)
    .where(inArray(evalRun.id, [runAId, runBId]));

  const runA = runs.find((r) => r.id === runAId);
  const runB = runs.find((r) => r.id === runBId);

  if (!runA || !runB) {
    return c.json({ error: "One or both runs not found" }, 404);
  }

  const runACases = await db
    .select()
    .from(evalRunCase)
    .where(eq(evalRunCase.runId, runAId));

  const runBCases = await db
    .select()
    .from(evalRunCase)
    .where(eq(evalRunCase.runId, runBId));

  const runACaseMap = new Map(runACases.map((c) => [c.transcriptId, c]));
  const runBCaseMap = new Map(runBCases.map((c) => [c.transcriptId, c]));

  const sharedTranscriptIds = [...runACaseMap.keys()].filter((id) => runBCaseMap.has(id));

  const sharedA = sharedTranscriptIds.map((id) => runACaseMap.get(id)!);
  const sharedB = sharedTranscriptIds.map((id) => runBCaseMap.get(id)!);

  const aggA = aggregateCases(sharedA);
  const aggB = aggregateCases(sharedB);

  const perField = {
    overall: buildFieldAggregate(aggA.overall, aggB.overall),
    chiefComplaint: buildFieldAggregate(aggA.chiefComplaint, aggB.chiefComplaint),
    vitals: buildFieldAggregate(aggA.vitals, aggB.vitals),
    medications: buildFieldAggregate(aggA.medications, aggB.medications),
    diagnoses: buildFieldAggregate(aggA.diagnoses, aggB.diagnoses),
    plan: buildFieldAggregate(aggA.plan, aggB.plan),
    followUp: buildFieldAggregate(aggA.followUp, aggB.followUp),
    hallucinations: {
      runA: aggA.hallucinations,
      runB: aggB.hallucinations,
      delta: aggB.hallucinations - aggA.hallucinations,
      winner:
        aggB.hallucinations < aggA.hallucinations
          ? "runB"
          : aggA.hallucinations < aggB.hallucinations
            ? "runA"
            : "tie",
    },
  };

  const perCase = sharedTranscriptIds
    .map((id) => {
      const a = runACaseMap.get(id)!;
      const b = runBCaseMap.get(id)!;

      const aOverall = toNumber(a.overallScore);
      const bOverall = toNumber(b.overallScore);
      const delta = bOverall - aOverall;

      return {
        transcriptId: id,
        runAOverall: aOverall,
        runBOverall: bOverall,
        delta,
        winner: winner(aOverall, bOverall),
        runAHallucinations: a.hallucinationCount,
        runBHallucinations: b.hallucinationCount,
      };
    })
    .sort((x, y) => Math.abs(y.delta) - Math.abs(x.delta));

  return c.json({
    runA: {
      id: runA.id,
      label: safeLabel(runA),
      strategy: runA.strategy,
      model: runA.model,
    },
    runB: {
      id: runB.id,
      label: safeLabel(runB),
      strategy: runB.strategy,
      model: runB.model,
    },
    sharedCaseCount: sharedTranscriptIds.length,
    perField,
    perCase,
  });
});