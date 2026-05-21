import { Router, type IRouter } from "express";
import { eq, count } from "drizzle-orm";
import { db, biddersTable, criteriaTable, evaluationsTable, tendersTable } from "@workspace/db";
import {
  ListBiddersParams,
  CreateBidderParams,
  CreateBidderBody,
  GetBidderParams,
  DeleteBidderParams,
  EvaluateBidderParams,
  EvaluateAllBiddersParams,
  GetBidderEvaluationsParams,
} from "@workspace/api-zod";
import { evaluateBidderAgainstCriterion } from "../lib/ai-evaluator";

const router: IRouter = Router();

// GET /tenders/:id/bidders
router.get("/tenders/:id/bidders", async (req, res): Promise<void> => {
  const params = ListBiddersParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  const bidders = await db.select().from(biddersTable).where(eq(biddersTable.tenderId, params.data.id));
  res.json(bidders);
});

// POST /tenders/:id/bidders
router.post("/tenders/:id/bidders", async (req, res): Promise<void> => {
  const params = CreateBidderParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  const parsed = CreateBidderBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const [bidder] = await db.insert(biddersTable).values({
    ...parsed.data,
    tenderId: params.data.id,
  }).returning();

  // Update tender bidder count
  const [bCount] = await db.select({ value: count() }).from(biddersTable).where(eq(biddersTable.tenderId, params.data.id));
  await db.update(tendersTable).set({ bidderCount: bCount?.value ?? 0 }).where(eq(tendersTable.id, params.data.id));

  res.status(201).json(bidder);
});

// GET /bidders/:id
router.get("/bidders/:id", async (req, res): Promise<void> => {
  const params = GetBidderParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  const [bidder] = await db.select().from(biddersTable).where(eq(biddersTable.id, params.data.id));
  if (!bidder) { res.status(404).json({ error: "Bidder not found" }); return; }

  res.json(bidder);
});

// DELETE /bidders/:id
router.delete("/bidders/:id", async (req, res): Promise<void> => {
  const params = DeleteBidderParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  const [deleted] = await db.delete(biddersTable).where(eq(biddersTable.id, params.data.id)).returning();
  if (!deleted) { res.status(404).json({ error: "Bidder not found" }); return; }

  res.sendStatus(204);
});

// POST /bidders/:id/evaluate — AI evaluation of a single bidder
router.post("/bidders/:id/evaluate", async (req, res): Promise<void> => {
  const params = EvaluateBidderParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  const [bidder] = await db.select().from(biddersTable).where(eq(biddersTable.id, params.data.id));
  if (!bidder) { res.status(404).json({ error: "Bidder not found" }); return; }

  // Mark as processing immediately
  await db.update(biddersTable).set({ status: "processing" }).where(eq(biddersTable.id, bidder.id));

  // Run evaluation asynchronously
  setImmediate(async () => {
    await runBidderEvaluation(bidder.id, bidder.tenderId, bidder.documentText || "");
  });

  const [updated] = await db.select().from(biddersTable).where(eq(biddersTable.id, bidder.id));
  res.json(updated);
});

// POST /tenders/:id/evaluate-all
router.post("/tenders/:id/evaluate-all", async (req, res): Promise<void> => {
  const params = EvaluateAllBiddersParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  const [tender] = await db.select().from(tendersTable).where(eq(tendersTable.id, params.data.id));
  if (!tender) { res.status(404).json({ error: "Tender not found" }); return; }

  const pendingBidders = await db
    .select()
    .from(biddersTable)
    .where(eq(biddersTable.tenderId, params.data.id));

  const toEvaluate = pendingBidders.filter(b => b.status === "pending");

  // Mark all as processing
  await Promise.all(
    toEvaluate.map((b) =>
      db.update(biddersTable).set({ status: "processing" }).where(eq(biddersTable.id, b.id))
    )
  );

  // Run all evaluations asynchronously
  setImmediate(async () => {
    for (const bidder of toEvaluate) {
      await runBidderEvaluation(bidder.id, bidder.tenderId, bidder.documentText || "");
    }
    // Update tender status to completed
    await db.update(tendersTable).set({ status: "completed" }).where(eq(tendersTable.id, params.data.id));
  });

  const [updated] = await db.select().from(tendersTable).where(eq(tendersTable.id, params.data.id));
  const [cCount] = await db.select({ value: count() }).from(criteriaTable).where(eq(criteriaTable.tenderId, params.data.id));
  const [bCount] = await db.select({ value: count() }).from(biddersTable).where(eq(biddersTable.tenderId, params.data.id));

  res.json({ ...updated, criteriaCount: cCount?.value ?? 0, bidderCount: bCount?.value ?? 0 });
});

// GET /bidders/:id/evaluations
router.get("/bidders/:id/evaluations", async (req, res): Promise<void> => {
  const params = GetBidderEvaluationsParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  const rows = await db.select().from(evaluationsTable).where(eq(evaluationsTable.bidderId, params.data.id));
  res.json(rows);
});

// ─── Core evaluation logic ───────────────────────────────────────────────────

async function runBidderEvaluation(bidderId: number, tenderId: number, documentText: string): Promise<void> {
  try {
    const criteria = await db.select().from(criteriaTable).where(eq(criteriaTable.tenderId, tenderId));
    if (criteria.length === 0) {
      await db.update(biddersTable).set({
        status: "needs_review",
        summary: "No criteria available for this tender. Please process the tender document first.",
      }).where(eq(biddersTable.id, bidderId));
      return;
    }

    // Delete old evaluations
    await db.delete(evaluationsTable).where(eq(evaluationsTable.bidderId, bidderId));

    const results = [];
    for (const criterion of criteria) {
      const result = evaluateBidderAgainstCriterion(
        criterion.description,
        criterion.category,
        criterion.extractedValue,
        documentText
      );
      results.push({ criterion, result });
    }

    // Insert evaluations
    await db.insert(evaluationsTable).values(
      results.map(({ criterion, result }) => ({
        bidderId,
        criterionId: criterion.id,
        criterionDescription: criterion.description,
        criterionCategory: criterion.category,
        outcome: result.outcome,
        extractedValue: result.extractedValue,
        expectedValue: result.expectedValue ?? criterion.extractedValue,
        reasoning: result.reasoning,
        confidenceScore: result.confidenceScore,
        sourceDocument: result.sourceDocument,
      }))
    );

    // Determine overall status
    const mandatoryCriteria = criteria.filter((c) => c.isMandatory);
    const mandatoryResults = results.filter(({ criterion }) => criterion.isMandatory);

    const anyMandatoryNotEligible = mandatoryResults.some(({ result }) => result.outcome === "not_eligible");
    const anyNeedsReview = results.some(({ result }) => result.outcome === "needs_review");
    const mandatoryReview = mandatoryResults.some(({ result }) => result.outcome === "needs_review");

    let overallStatus: "eligible" | "not_eligible" | "needs_review";
    if (anyMandatoryNotEligible) {
      overallStatus = "not_eligible";
    } else if (anyNeedsReview || mandatoryReview) {
      overallStatus = "needs_review";
    } else {
      overallStatus = "eligible";
    }

    // Score: percentage of criteria met
    const eligibleCount = results.filter(({ result }) => result.outcome === "eligible").length;
    const overallScore = (eligibleCount / results.length) * 100;

    const avgConfidence = results.reduce((s, r) => s + r.result.confidenceScore, 0) / results.length;

    // Summary
    const failedMandatory = mandatoryResults
      .filter(({ result }) => result.outcome === "not_eligible")
      .map(({ criterion }) => criterion.description.substring(0, 80));
    const reviewItems = results
      .filter(({ result }) => result.outcome === "needs_review")
      .map(({ criterion }) => criterion.description.substring(0, 60));

    let summary = "";
    if (overallStatus === "eligible") {
      summary = `Bidder meets all ${criteria.length} eligibility criteria with a score of ${Math.round(overallScore)}%.`;
    } else if (overallStatus === "not_eligible") {
      summary = `Bidder fails ${failedMandatory.length} mandatory criteria. Failed: ${failedMandatory.join("; ")}.`;
    } else {
      summary = `${reviewItems.length} criterion/criteria require manual review: ${reviewItems.join("; ")}.`;
    }

    await db.update(biddersTable).set({
      status: overallStatus,
      overallScore: Math.round(overallScore * 10) / 10,
      summary,
    }).where(eq(biddersTable.id, bidderId));

  } catch (err) {
    await db.update(biddersTable).set({
      status: "needs_review",
      summary: "Evaluation encountered an error. Manual review required.",
    }).where(eq(biddersTable.id, bidderId));
  }
}

export default router;
