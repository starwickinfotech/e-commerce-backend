
import { Router } from "express";

import { authenticate } from "../../middlewares/auth.middleware.js";
import { requirePermission } from "../../middlewares/permission.middleware.js";

import {
  createBrandController,
  getAllBrandsController,
  getBrandByIdController,
  updateBrandController,
  updateBrandStatusController,
  deleteBrandController,
} from "./brand.controller.js";

const router = Router();

router.use(authenticate);

router.get(
  "/",
  requirePermission("brands.view"),
  getAllBrandsController
);

router.get(
  "/:id",
  requirePermission("brands.view"),
  getBrandByIdController
);

router.post(
  "/",
  requirePermission("brands.manage"),
  createBrandController
);

router.put(
  "/:id",
  requirePermission("brands.manage"),
  updateBrandController
);

router.patch(
  "/:id/status",
  requirePermission("brands.manage"),
  updateBrandStatusController
);

router.delete(
  "/:id",
  requirePermission("brands.manage"),
  deleteBrandController
);

export default router;
