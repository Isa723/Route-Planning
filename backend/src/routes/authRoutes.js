import { Router } from "express";
import { login, me, register, deleteMe } from "../controllers/authController.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

router.post("/register", register);
router.post("/login", login);
router.get("/me", requireAuth, me);
router.delete("/me", requireAuth, deleteMe);

export default router;
