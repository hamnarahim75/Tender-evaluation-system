import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, tendersTable, criteriaTable, biddersTable, evaluationsTable } from "@workspace/db";
import { GetTenderReportParams } from "@workspace/api-zod";

const router: IRouter = Router();

// GET /tenders/:id/report
router.get("/tenders/:id/report", async (req, res): Promise<void> => {
  const params = GetTenderReportParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  const [tender] = await db.select().from(tendersTable).where(eq(tendersTable.id, params.data.id));
  if (!tender) { res.status(404).json({ error: "Tender not found" }); return; }

  const criteria = await db.select().from(criteriaTable).where(eq(criteriaTable.tenderId, params.data.id));
  const bidders = await db.select().from(biddersTable).where(eq(biddersTable.tenderId, params.data.id));

  const biddersWithEvaluations = await Promise.all(
    bidders.map(async (bidder) => {
      const evaluations = await db
        .select()
        .from(evaluationsTable)
        .where(eq(evaluationsTable.bidderId, bidder.id));
      return { bidder, evaluations };
    })
  );

  res.json({
    tender: { ...tender, criteriaCount: criteria.length, bidderCount: bidders.length },
    criteria,
    bidders: biddersWithEvaluations,
  });
});

export default router;
