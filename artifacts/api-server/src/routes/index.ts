import { Router, type IRouter } from "express";
import healthRouter from "./health";
import dashboardRouter from "./dashboard";
import tendersRouter from "./tenders";
import criteriaRouter from "./criteria";
import biddersRouter from "./bidders";
import reportsRouter from "./reports";

const router: IRouter = Router();

router.use(healthRouter);
router.use(dashboardRouter);
router.use(tendersRouter);
router.use(criteriaRouter);
router.use(biddersRouter);
router.use(reportsRouter);

export default router;
