import { Router, type IRouter } from "express";
import { eq, count, desc } from "drizzle-orm";
import { db, tendersTable, biddersTable, evaluationsTable } from "@workspace/db";

const router: IRouter = Router();

// GET /dashboard/stats
router.get("/dashboard/stats", async (_req, res): Promise<void> => {
  const [totalTendersRow] = await db.select({ value: count() }).from(tendersTable);
  const [activeTendersRow] = await db.select({ value: count() }).from(tendersTable).where(eq(tendersTable.status, "processing"));
  const [totalBiddersRow] = await db.select({ value: count() }).from(biddersTable);
  const [eligibleRow] = await db.select({ value: count() }).from(biddersTable).where(eq(biddersTable.status, "eligible"));
  const [notEligibleRow] = await db.select({ value: count() }).from(biddersTable).where(eq(biddersTable.status, "not_eligible"));
  const [needsReviewRow] = await db.select({ value: count() }).from(biddersTable).where(eq(biddersTable.status, "needs_review"));

  const evaluated = (eligibleRow?.value ?? 0) + (notEligibleRow?.value ?? 0) + (needsReviewRow?.value ?? 0);

  res.json({
    totalTenders: totalTendersRow?.value ?? 0,
    activeTenders: activeTendersRow?.value ?? 0,
    completedEvaluations: evaluated,
    totalBidders: totalBiddersRow?.value ?? 0,
    eligibleCount: eligibleRow?.value ?? 0,
    notEligibleCount: notEligibleRow?.value ?? 0,
    needsReviewCount: needsReviewRow?.value ?? 0,
  });
});

// GET /dashboard/recent-tenders
router.get("/dashboard/recent-tenders", async (_req, res): Promise<void> => {
  const tenders = await db
    .select()
    .from(tendersTable)
    .orderBy(desc(tendersTable.createdAt))
    .limit(8);
  res.json(tenders);
});

// GET /dashboard/evaluation-summary
router.get("/dashboard/evaluation-summary", async (_req, res): Promise<void> => {
  const [eligibleRow] = await db.select({ value: count() }).from(biddersTable).where(eq(biddersTable.status, "eligible"));
  const [notEligibleRow] = await db.select({ value: count() }).from(biddersTable).where(eq(biddersTable.status, "not_eligible"));
  const [needsReviewRow] = await db.select({ value: count() }).from(biddersTable).where(eq(biddersTable.status, "needs_review"));

  const byOutcome = [
    { outcome: "eligible", count: Number(eligibleRow?.value ?? 0) },
    { outcome: "not_eligible", count: Number(notEligibleRow?.value ?? 0) },
    { outcome: "needs_review", count: Number(needsReviewRow?.value ?? 0) },
  ];

  // Category breakdown from evaluations
  const allEvals = await db.select().from(evaluationsTable);
  const categoryMap: Record<string, { eligibleCount: number; notEligibleCount: number; needsReviewCount: number }> = {};

  for (const ev of allEvals) {
    const cat = ev.criterionCategory || "unknown";
    if (!categoryMap[cat]) categoryMap[cat] = { eligibleCount: 0, notEligibleCount: 0, needsReviewCount: 0 };
    if (ev.outcome === "eligible") categoryMap[cat].eligibleCount++;
    else if (ev.outcome === "not_eligible") categoryMap[cat].notEligibleCount++;
    else categoryMap[cat].needsReviewCount++;
  }

  const byCategory = Object.entries(categoryMap).map(([category, counts]) => ({ category, ...counts }));

  res.json({ byOutcome, byCategory });
});

export default router;
