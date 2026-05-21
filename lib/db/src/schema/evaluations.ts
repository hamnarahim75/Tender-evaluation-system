import { pgTable, text, serial, timestamp, integer, doublePrecision } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { biddersTable } from "./bidders";
import { criteriaTable } from "./criteria";

export const evaluationsTable = pgTable("evaluations", {
  id: serial("id").primaryKey(),
  bidderId: integer("bidder_id")
    .notNull()
    .references(() => biddersTable.id, { onDelete: "cascade" }),
  criterionId: integer("criterion_id")
    .notNull()
    .references(() => criteriaTable.id, { onDelete: "cascade" }),
  criterionDescription: text("criterion_description"),
  criterionCategory: text("criterion_category"),
  outcome: text("outcome").notNull(), // eligible | not_eligible | needs_review
  extractedValue: text("extracted_value"),
  expectedValue: text("expected_value"),
  reasoning: text("reasoning"),
  confidenceScore: doublePrecision("confidence_score"),
  sourceDocument: text("source_document"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertEvaluationSchema = createInsertSchema(evaluationsTable).omit({
  id: true,
  createdAt: true,
});
export type InsertEvaluation = z.infer<typeof insertEvaluationSchema>;
export type Evaluation = typeof evaluationsTable.$inferSelect;
