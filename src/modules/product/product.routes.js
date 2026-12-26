
import express from "express";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { requirePermission } from "../../middlewares/permission.middleware.js";
import upload from "../../middlewares/product-upload.middleware.js";

import {
  createProductController,
  getAllProductsController,
  getProductByIdController,
  updateProductController,
  updateProductStatusController,
  deleteProductController,
  addProductImagesController,
  setPrimaryProductImageController,
  deleteProductImageController,
  updateProductImageOrderController,
  addProductVariantController,
  updateProductVariantController,
  updateVariantInventoryController,
  getVariantInventoryMovementsController,
} from "./product.controller.js";

import {
  getPublicProductsController,
} from "./product.controller.js";


const router = express.Router();

router.use(authenticate);

router.get("/", getPublicProductsController);

// Product CRUD
router.get("/", requirePermission("products.view"), getAllProductsController);
router.get("/:id", requirePermission("products.view"), getProductByIdController);
router.post("/", requirePermission("products.manage"), createProductController);
router.put("/:id", requirePermission("products.manage"), updateProductController);
router.patch("/:id/status", requirePermission("products.manage"), updateProductStatusController);
router.delete("/:id", requirePermission("products.manage"), deleteProductController);

// Product images
router.post(
  "/:id/images",
  requirePermission("products.manage"),
  upload.array("images", 10),
  addProductImagesController
);

router.patch(
  "/:id/images/order",
  requirePermission("products.manage"),
  updateProductImageOrderController
);

router.patch(
  "/:id/images/:imageId/primary",
  requirePermission("products.manage"),
  setPrimaryProductImageController
);

router.delete(
  "/:id/images/:imageId",
  requirePermission("products.manage"),
  deleteProductImageController
);

// Product variants
router.post(
  "/:id/variants",
  requirePermission("products.manage"),
  addProductVariantController
);

router.put(
  "/:id/variants/:variantId",
  requirePermission("products.manage"),
  updateProductVariantController
);

router.patch(
  "/:id/variants/:variantId/inventory",
  requirePermission("inventory.manage"),
  updateVariantInventoryController
);

router.get(
  "/:id/variants/:variantId/inventory/movements",
  requirePermission("inventory.view"),
  getVariantInventoryMovementsController
);



export default router;
