import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, criteriaTable, tendersTable } from "@workspace/db";
import {
  ListTenderCriteriaParams,
  UpdateCriterionParams,
  UpdateCriterionBody,
} from "@workspace/api-zod";

const router: IRouter = Router();

// GET /tenders/:id/criteria
router.get("/tenders/:id/criteria", async (req, res): Promise<void> => {
  const params = ListTenderCriteriaParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  const rows = await db.select().from(criteriaTable).where(eq(criteriaTable.tenderId, params.data.id));
  res.json(rows);
});

// PATCH /criteria/:id
router.patch("/criteria/:id", async (req, res): Promise<void> => {
  const params = UpdateCriterionParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  const parsed = UpdateCriterionBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const [updated] = await db
    .update(criteriaTable)
    .set(parsed.data)
    .where(eq(criteriaTable.id, params.data.id))
    .returning();

  if (!updated) { res.status(404).json({ error: "Criterion not found" }); return; }

  res.json(updated);
});

export default router;
