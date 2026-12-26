
import { Router } from "express";

import { authenticate } from "../../middlewares/auth.middleware.js";
import { requireRole } from "../../middlewares/role.middleware.js";

import {
  createAdminController,
  listAdminsController,
  getAdminController,
  updateAdminStatusController,
} from "./admin.controller.js";

const router = Router();

// All Admin Management APIs require Super Admin authentication.
router.use(authenticate, requireRole("SUPER_ADMIN"));

router.post("/", createAdminController);
router.get("/", listAdminsController);
router.get("/:id", getAdminController);
router.patch("/:id/status", updateAdminStatusController);

export default router;
