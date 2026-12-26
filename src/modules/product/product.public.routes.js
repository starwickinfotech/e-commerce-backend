
import express from "express";

import {
  getPublicProductsController,
} from "./product.controller.js";

const router = express.Router();

router.get("/", getPublicProductsController);

export default router;
