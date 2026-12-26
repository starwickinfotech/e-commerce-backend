
import { Router } from "express";

import { authenticate } from "../../middlewares/auth.middleware.js";

import {
  getCartController,
  addCartItemController,
  updateCartItemController,
  removeCartItemController,
  clearCartController,
} from "./cart.controller.js";

const router = Router();

// All cart APIs require customer authentication
router.use(authenticate);

// Get customer cart
router.get("/", getCartController);

// Add product to cart
router.post("/items", addCartItemController);

// Update cart item quantity
router.patch("/items/:id", updateCartItemController);

// Remove cart item
router.delete("/items/:id", removeCartItemController);

// Clear entire cart
router.delete("/", clearCartController);

export default router;
