import { pgTable, text, serial, timestamp, integer, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { tendersTable } from "./tenders";

export const criteriaTable = pgTable("criteria", {
  id: serial("id").primaryKey(),
  tenderId: integer("tender_id")
    .notNull()
    .references(() => tendersTable.id, { onDelete: "cascade" }),
  category: text("category").notNull(), // technical | financial | compliance
  description: text("description").notNull(),
  extractedValue: text("extracted_value"),
  isMandatory: boolean("is_mandatory").notNull().default(true),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertCriterionSchema = createInsertSchema(criteriaTable).omit({
  id: true,
  createdAt: true,
});
export type InsertCriterion = z.infer<typeof insertCriterionSchema>;
export type Criterion = typeof criteriaTable.$inferSelect;
