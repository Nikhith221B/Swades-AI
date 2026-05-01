import { relations } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const evalRun = pgTable("eval_run", {
  id: text("id").primaryKey(),

  strategy: text("strategy").notNull(),
  model: text("model").notNull(),
  promptHash: text("prompt_hash").notNull(),

  status: text("status").notNull(), // queued | running | completed | failed

  totalCases: integer("total_cases").notNull().default(0),
  completedCases: integer("completed_cases").notNull().default(0),
  successCount: integer("success_count").notNull().default(0),
  schemaFailureCount: integer("schema_failure_count").notNull().default(0),
  hallucinationCount: integer("hallucination_count").notNull().default(0),

  averageOverallScore: numeric("average_overall_score", {
    precision: 10,
    scale: 6,
  })
    .notNull()
    .default("0"),

  inputTokens: integer("input_tokens").notNull().default(0),
  outputTokens: integer("output_tokens").notNull().default(0),
  cacheReadInputTokens: integer("cache_read_input_tokens").notNull().default(0),
  cacheCreationInputTokens: integer("cache_creation_input_tokens").notNull().default(0),

  totalCostUsd: numeric("total_cost_usd", {
    precision: 12,
    scale: 6,
  })
    .notNull()
    .default("0"),

  startedAt: timestamp("started_at"),
  finishedAt: timestamp("finished_at"),

  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at")
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
});

export const evalRunCase = pgTable(
  "eval_run_case",
  {
    id: text("id").primaryKey(),
    runId: text("run_id")
      .notNull()
      .references(() => evalRun.id, { onDelete: "cascade" }),

    transcriptId: text("transcript_id").notNull(),

    success: boolean("success").notNull().default(false),
    schemaInvalid: boolean("schema_invalid").notNull().default(false),

    extraction: jsonb("extraction"),
    gold: jsonb("gold"),
    evaluation: jsonb("evaluation"),

    attemptCount: integer("attempt_count").notNull().default(0),

    chiefComplaintScore: numeric("chief_complaint_score", {
      precision: 10,
      scale: 6,
    }),
    vitalsScore: numeric("vitals_score", {
      precision: 10,
      scale: 6,
    }),
    medicationF1: numeric("medication_f1", {
      precision: 10,
      scale: 6,
    }),
    diagnosisF1: numeric("diagnosis_f1", {
      precision: 10,
      scale: 6,
    }),
    planF1: numeric("plan_f1", {
      precision: 10,
      scale: 6,
    }),
    followUpScore: numeric("follow_up_score", {
      precision: 10,
      scale: 6,
    }),
    overallScore: numeric("overall_score", {
      precision: 10,
      scale: 6,
    }),

    hallucinationCount: integer("hallucination_count").notNull().default(0),

    inputTokens: integer("input_tokens").notNull().default(0),
    outputTokens: integer("output_tokens").notNull().default(0),
    cacheReadInputTokens: integer("cache_read_input_tokens").notNull().default(0),
    cacheCreationInputTokens: integer("cache_creation_input_tokens").notNull().default(0),

    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("eval_run_case_run_id_idx").on(table.runId),
    index("eval_run_case_transcript_id_idx").on(table.transcriptId),
    uniqueIndex("eval_run_case_run_transcript_unique").on(table.runId, table.transcriptId),
  ],
);

export const evalAttempt = pgTable(
  "eval_attempt",
  {
    id: text("id").primaryKey(),

    runId: text("run_id")
      .notNull()
      .references(() => evalRun.id, { onDelete: "cascade" }),

    runCaseId: text("run_case_id")
      .notNull()
      .references(() => evalRunCase.id, { onDelete: "cascade" }),

    transcriptId: text("transcript_id").notNull(),
    attemptNumber: integer("attempt_number").notNull(),

    rawText: text("raw_text"),
    output: jsonb("output"),
    validationErrors: jsonb("validation_errors").notNull().default([]),

    inputTokens: integer("input_tokens").notNull().default(0),
    outputTokens: integer("output_tokens").notNull().default(0),
    cacheReadInputTokens: integer("cache_read_input_tokens").notNull().default(0),
    cacheCreationInputTokens: integer("cache_creation_input_tokens").notNull().default(0),

    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("eval_attempt_run_id_idx").on(table.runId),
    index("eval_attempt_run_case_id_idx").on(table.runCaseId),
    uniqueIndex("eval_attempt_case_attempt_unique").on(table.runCaseId, table.attemptNumber),
  ],
);

export const evalRunRelations = relations(evalRun, ({ many }) => ({
  cases: many(evalRunCase),
  attempts: many(evalAttempt),
}));

export const evalRunCaseRelations = relations(evalRunCase, ({ one, many }) => ({
  run: one(evalRun, {
    fields: [evalRunCase.runId],
    references: [evalRun.id],
  }),
  attempts: many(evalAttempt),
}));

export const evalAttemptRelations = relations(evalAttempt, ({ one }) => ({
  run: one(evalRun, {
    fields: [evalAttempt.runId],
    references: [evalRun.id],
  }),
  runCase: one(evalRunCase, {
    fields: [evalAttempt.runCaseId],
    references: [evalRunCase.id],
  }),
}));