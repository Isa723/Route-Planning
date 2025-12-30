import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import {
  createPlan,
  getMyRoute,
  getPlanRoutesAdmin,
  getPlanDetailsAdmin,
  listPlansAdmin,
  getMyRouteByDate,
  getPlansOverviewAdmin,
  getUnservedSummaryAdmin,
  deletePlan,
} from "../controllers/plansController.js";

const router = Router();

router.post("/", requireAuth, requireRole("ADMIN"), createPlan);
router.get("/by-date/my-route", requireAuth, getMyRouteByDate);
router.get("/:id/routes", requireAuth, requireRole("ADMIN"), getPlanRoutesAdmin);
router.get("/:id/my-route", requireAuth, getMyRoute);
router.get("/:id/details", requireAuth, requireRole("ADMIN"), getPlanDetailsAdmin);
router.get("/", requireAuth, requireRole("ADMIN"), listPlansAdmin);
router.get("/overview", requireAuth, requireRole("ADMIN"), getPlansOverviewAdmin);
router.get("/:id/unserved-summary", requireAuth, requireRole("ADMIN"), getUnservedSummaryAdmin);
router.delete("/:id", requireAuth, requireRole("ADMIN"), deletePlan);

export default router;
