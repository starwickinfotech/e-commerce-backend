
import {
  loginUser,
  refreshUserSession,
  logoutUser,
  getCurrentUser,
  verifyCustomerFirebaseToken,
  registerCustomer,
  loginCustomerWithFirebase,
} from "./auth.service.js";

// Common error handler
const handleError = (res, error) => {
  const message = error.message || "Internal server error";

  const clientErrors = [
    "Invalid login credentials",
    "Your account is not active",
    "No role assigned to this account",
    "Invalid or expired refresh token",
    "Refresh token is required",
    "Refresh token already used or revoked",
    "Account is not active",
    "User not found or inactive",
  ];

  const status = clientErrors.includes(message) ? 401 : 500;

  return res.status(status).json({
    success: false,
    message: status === 500 ? "Something went wrong" : message,
  });
};

// ADMIN LOGIN - Email / Password
export const login = async (req, res) => {
  try {
    const { identifier, password } = req.body;

    if (
      typeof identifier !== "string" ||
      !identifier.trim() ||
      typeof password !== "string" ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message: "Identifier and password are required",
      });
    }

    const result = await loginUser({
      identifier: identifier.trim(),
      password,
    });

    return res.status(200).json({
      success: true,
      message: "Login successful",
      data: result,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// REFRESH TOKEN
export const refresh = async (req, res) => {
  try {
    const result = await refreshUserSession(req.body.refreshToken);

    return res.status(200).json({
      success: true,
      message: "Token refreshed successfully",
      data: result,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// LOGOUT
export const logout = async (req, res) => {
  try {
    const result = await logoutUser(req.body.refreshToken);

    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// CURRENT USER
export const me = async (req, res) => {
  try {
    const user = await getCurrentUser(req.user.id);

    return res.status(200).json({
      success: true,
      data: user,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// CUSTOMER - VERIFY FIREBASE OTP TOKEN
export const verifyCustomerOtp = async (req, res) => {
  try {
    const { firebaseToken } = req.body;

    if (!firebaseToken || typeof firebaseToken !== "string") {
      return res.status(400).json({
        success: false,
        message: "Firebase token is required",
      });
    }

    const result = await verifyCustomerFirebaseToken(firebaseToken);

    return res.status(200).json({
      success: true,
      message: result.message,
      data: result,
    });
  } catch (error) {
    console.error("Customer OTP verification error:", error);

    return res.status(401).json({
      success: false,
      message: error.message || "OTP verification failed",
    });
  }
};

// CUSTOMER - REGISTER
export const customerRegister = async (req, res) => {
  try {
    const { firebaseToken, name, email } = req.body;

    if (!firebaseToken || typeof firebaseToken !== "string") {
      return res.status(400).json({
        success: false,
        message: "Firebase token is required",
      });
    }

    if (!name || typeof name !== "string" || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: "Customer name is required",
      });
    }

    if (
      email !== undefined &&
      email !== null &&
      (typeof email !== "string" || !email.trim())
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid email address",
      });
    }

    const result = await registerCustomer({
      firebaseToken,
      name,
      email,
    });

    return res.status(201).json({
      success: true,
      message: "Customer registration successful",
      data: result,
    });
  } catch (error) {
    console.error("Customer registration error:", error);

    return res.status(400).json({
      success: false,
      message: error.message || "Customer registration failed",
    });
  }
};

// CUSTOMER - LOGIN WITH FIREBASE
export const customerLogin = async (req, res) => {
  try {
    const { firebaseToken } = req.body;

    if (!firebaseToken || typeof firebaseToken !== "string") {
      return res.status(400).json({
        success: false,
        message: "Firebase token is required",
      });
    }

    const result = await loginCustomerWithFirebase(firebaseToken);

    return res.status(200).json({
      success: true,
      message: result.message || "Customer login successful",
      data: result,
    });
  } catch (error) {
    console.error("Customer login error:", error);

    return res.status(401).json({
      success: false,
      message: error.message || "Customer login failed",
    });
  }
};
