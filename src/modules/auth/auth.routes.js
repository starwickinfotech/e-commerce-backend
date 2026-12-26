
import { Router } from "express";

import {
  login,
  refresh,
  logout,
  me,
  verifyCustomerOtp,
  customerRegister,
  customerLogin,
} from "./auth.controller.js";

import { authenticate } from "../../middlewares/auth.middleware.js";

const router = Router();

// Admin authentication
router.post("/login", login);
router.post("/refresh", refresh);
router.post("/logout", logout);
router.get("/me", authenticate, me);

// Customer Firebase OTP authentication
router.post("/customer/verify-otp", verifyCustomerOtp);
router.post("/customer/register", customerRegister);
router.post("/customer/login", customerLogin);

export default router;
