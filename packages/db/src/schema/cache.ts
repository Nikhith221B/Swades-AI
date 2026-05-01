import {
    integer,
    jsonb,
    pgTable,
    text,
    timestamp,
    uniqueIndex,
  } from "drizzle-orm/pg-core";
  
  export const evalCaseCache = pgTable(
    "eval_case_cache",
    {
      id: text("id").primaryKey(),
  
      strategy: text("strategy").notNull(),
      model: text("model").notNull(),
      promptHash: text("prompt_hash").notNull(),
      transcriptId: text("transcript_id").notNull(),
  
      success: text("success").notNull(), // "true" | "false"
      extraction: jsonb("extraction"),
      attempts: jsonb("attempts"),
  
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
      uniqueIndex("eval_case_cache_unique").on(
        table.strategy,
        table.model,
        table.promptHash,
        table.transcriptId,
      ),
    ],
  );