import { Router, type IRouter } from "express";
import { eq, count, desc } from "drizzle-orm";
import { db, tendersTable, criteriaTable, biddersTable } from "@workspace/db";
import {
  CreateTenderBody,
  GetTenderParams,
  DeleteTenderParams,
  ProcessTenderParams,
  ListTendersQueryParams,
} from "@workspace/api-zod";
import { extractCriteriaFromText } from "../lib/ai-evaluator";

const router: IRouter = Router();

// GET /tenders
router.get("/tenders", async (req, res): Promise<void> => {
  const query = ListTendersQueryParams.safeParse(req.query);
  const statusFilter = query.success ? query.data.status : undefined;

  const rows = await db.query.tendersTable.findMany({
    orderBy: [desc(tendersTable.createdAt)],
    where: statusFilter ? eq(tendersTable.status, statusFilter) : undefined,
  });

  // Enrich with live counts
  const enriched = await Promise.all(
    rows.map(async (t) => {
      const [cCount] = await db
        .select({ value: count() })
        .from(criteriaTable)
        .where(eq(criteriaTable.tenderId, t.id));
      const [bCount] = await db
        .select({ value: count() })
        .from(biddersTable)
        .where(eq(biddersTable.tenderId, t.id));
      return {
        ...t,
        criteriaCount: cCount?.value ?? 0,
        bidderCount: bCount?.value ?? 0,
      };
    })
  );

  res.json(enriched);
});

// POST /tenders
router.post("/tenders", async (req, res): Promise<void> => {
  const parsed = CreateTenderBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [tender] = await db.insert(tendersTable).values(parsed.data).returning();
  res.status(201).json({ ...tender, criteriaCount: 0, bidderCount: 0 });
});

// GET /tenders/:id
router.get("/tenders/:id", async (req, res): Promise<void> => {
  const params = GetTenderParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  const [tender] = await db.select().from(tendersTable).where(eq(tendersTable.id, params.data.id));
  if (!tender) { res.status(404).json({ error: "Tender not found" }); return; }

  const [cCount] = await db.select({ value: count() }).from(criteriaTable).where(eq(criteriaTable.tenderId, tender.id));
  const [bCount] = await db.select({ value: count() }).from(biddersTable).where(eq(biddersTable.tenderId, tender.id));

  res.json({ ...tender, criteriaCount: cCount?.value ?? 0, bidderCount: bCount?.value ?? 0 });
});

// DELETE /tenders/:id
router.delete("/tenders/:id", async (req, res): Promise<void> => {
  const params = DeleteTenderParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  const [deleted] = await db.delete(tendersTable).where(eq(tendersTable.id, params.data.id)).returning();
  if (!deleted) { res.status(404).json({ error: "Tender not found" }); return; }

  res.sendStatus(204);
});

// POST /tenders/:id/process — AI criteria extraction
router.post("/tenders/:id/process", async (req, res): Promise<void> => {
  const params = ProcessTenderParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  const [tender] = await db.select().from(tendersTable).where(eq(tendersTable.id, params.data.id));
  if (!tender) { res.status(404).json({ error: "Tender not found" }); return; }

  // Mark as processing
  await db.update(tendersTable).set({ status: "processing" }).where(eq(tendersTable.id, tender.id));

  // Run extraction (async, non-blocking response)
  setImmediate(async () => {
    try {
      const documentText = tender.documentText || tender.description || "";
      const extracted = extractCriteriaFromText(documentText);

      if (extracted.length > 0) {
        // Delete old criteria
        await db.delete(criteriaTable).where(eq(criteriaTable.tenderId, tender.id));
        // Insert new
        await db.insert(criteriaTable).values(
          extracted.map((c) => ({
            tenderId: tender.id,
            category: c.category,
            description: c.description,
            extractedValue: c.extractedValue,
            isMandatory: c.isMandatory,
          }))
        );
      }

      await db
        .update(tendersTable)
        .set({ status: "completed", criteriaCount: extracted.length })
        .where(eq(tendersTable.id, tender.id));
    } catch (err) {
      await db.update(tendersTable).set({ status: "failed" }).where(eq(tendersTable.id, tender.id));
    }
  });

  const [updated] = await db.select().from(tendersTable).where(eq(tendersTable.id, tender.id));
  const [cCount] = await db.select({ value: count() }).from(criteriaTable).where(eq(criteriaTable.tenderId, tender.id));
  const [bCount] = await db.select({ value: count() }).from(biddersTable).where(eq(biddersTable.tenderId, tender.id));
  res.json({ ...updated, criteriaCount: cCount?.value ?? 0, bidderCount: bCount?.value ?? 0 });
});

export default router;
