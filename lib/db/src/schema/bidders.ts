import { pgTable, text, serial, timestamp, integer, doublePrecision } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { tendersTable } from "./tenders";

export const biddersTable = pgTable("bidders", {
  id: serial("id").primaryKey(),
  tenderId: integer("tender_id")
    .notNull()
    .references(() => tendersTable.id, { onDelete: "cascade" }),
  companyName: text("company_name").notNull(),
  contactEmail: text("contact_email"),
  documentUrl: text("document_url"),
  documentText: text("document_text"),
  status: text("status").notNull().default("pending"), // pending | processing | eligible | not_eligible | needs_review
  overallScore: doublePrecision("overall_score"),
  summary: text("summary"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertBidderSchema = createInsertSchema(biddersTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertBidder = z.infer<typeof insertBidderSchema>;
export type Bidder = typeof biddersTable.$inferSelect;
