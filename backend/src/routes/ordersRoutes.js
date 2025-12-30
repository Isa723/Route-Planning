import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import {
    createOrder,
    getMyOrders,
    getOrdersSummary,
    deleteMyOrder,
} from "../controllers/ordersController.js";

const router = Router();

// user
router.post("/", requireAuth, createOrder);
router.get("/my", requireAuth, getMyOrders);
router.delete("/:id", requireAuth, deleteMyOrder);

// admin
router.get("/summary", requireAuth, requireRole("ADMIN"), getOrdersSummary);

export default router;
