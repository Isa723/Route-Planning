import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { getStations, addStation, deleteStation } from "../controllers/stationsController.js";

const router = Router();

// everyone
router.get("/", getStations);

// admin only
router.post("/", requireAuth, requireRole("ADMIN"), addStation);
router.delete("/:id", requireAuth, requireRole("ADMIN"), deleteStation);

export default router;
