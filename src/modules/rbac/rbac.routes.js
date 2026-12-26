
import { Router } from "express";

import { authenticate } from "../../middlewares/auth.middleware.js";
import { requireRole } from "../../middlewares/role.middleware.js";

import {
  listRoles,
  listPermissions,
  rolePermissions,
  updateRolePermissions,
  createCustomRoleController,
  listCustomRoles,
  assignCustomRoleController,
  removeCustomRoleController,
} from "./rbac.controller.js";

const router = Router();

// All RBAC management APIs are restricted to Super Admin.
router.use(
  authenticate,
  requireRole("SUPER_ADMIN")
);

// Role and permission master APIs
router.get("/roles", listRoles);
router.get("/permissions", listPermissions);
router.get("/roles/:id/permissions", rolePermissions);
router.put("/roles/:id/permissions", updateRolePermissions);

// Custom role APIs
router.post("/roles/custom", createCustomRoleController);
router.get("/roles/custom", listCustomRoles);
router.post("/roles/assign", assignCustomRoleController);

router.delete(
  "/users/:userId/roles/:roleId",
  removeCustomRoleController
);

export default router;
