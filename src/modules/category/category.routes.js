
import { Router } from "express";

import { authenticate } from "../../middlewares/auth.middleware.js";
import { requirePermission } from "../../middlewares/permission.middleware.js";

import {
  createCategoryController,
  getAllCategoriesController,
  getCategoryByIdController,
  updateCategoryController,
  updateCategoryStatusController,
  deleteCategoryController,
} from "./category.controller.js";

const router = Router();

router.use(authenticate);

// View permissions
router.get(
  "/",
  requirePermission("categories.view"),
  getAllCategoriesController
);

router.get(
  "/:id",
  requirePermission("categories.view"),
  getCategoryByIdController
);

// Manage permissions
router.post(
  "/",
  requirePermission("categories.manage"),
  createCategoryController
);

router.put(
  "/:id",
  requirePermission("categories.manage"),
  updateCategoryController
);

router.patch(
  "/:id/status",
  requirePermission("categories.manage"),
  updateCategoryStatusController
);

router.delete(
  "/:id",
  requirePermission("categories.manage"),
  deleteCategoryController
);

export default router;
