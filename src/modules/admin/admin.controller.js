
import {
  createAdmin,
  getAdmins,
  getAdminById,
  updateAdminStatus,
} from "./admin.service.js";

const sendError = (res, error) => {
  console.error("Admin API error:", error.message);

  const errors = {
    ADMIN_ROLE_NOT_FOUND: [400, "ADMIN role not found in database"],
    EMAIL_OR_PHONE_REQUIRED: [400, "Email or phone is required"],
    PASSWORD_TOO_SHORT: [400, "Password must contain at least 12 characters"],
    USER_ALREADY_EXISTS: [409, "Email or phone is already registered"],
    ADMIN_NOT_FOUND: [404, "Admin not found"],
    INVALID_ADMIN_STATUS: [400, "Status must be ACTIVE or BLOCKED"],
  };

  const result = errors[error.message];

  return res.status(result?.[0] || 500).json({
    success: false,
    message: result?.[1] || "Something went wrong",
  });
};

const parseId = (value) => {
  if (!/^[1-9]\d*$/.test(value)) {
    throw new Error("ADMIN_NOT_FOUND");
  }

  return BigInt(value);
};

export const createAdminController = async (req, res) => {
  try {
    const { name, email, phone, password } = req.body;

    if (typeof name !== "string" || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: "Admin name is required",
      });
    }

    const admin = await createAdmin(
      { name, email, phone, password },
      req.user.id
    );

    return res.status(201).json({
      success: true,
      message: "Admin created successfully",
      data: admin,
    });
  } catch (error) {
    return sendError(res, error);
  }
};

export const listAdminsController = async (req, res) => {
  try {
    const page = Number(req.query.page || 1);
    const limit = Number(req.query.limit || 20);

    if (
      !Number.isInteger(page) ||
      !Number.isInteger(limit) ||
      page < 1 ||
      limit < 1 ||
      limit > 100
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid pagination. Limit must be between 1 and 100",
      });
    }

    const result = await getAdmins({ page, limit });

    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    return sendError(res, error);
  }
};

export const getAdminController = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    const admin = await getAdminById(id);

    return res.status(200).json({
      success: true,
      data: admin,
    });
  } catch (error) {
    return sendError(res, error);
  }
};

export const updateAdminStatusController = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    const admin = await updateAdminStatus(id, req.body.status);

    return res.status(200).json({
      success: true,
      message: "Admin status updated successfully",
      data: admin,
    });
  } catch (error) {
    return sendError(res, error);
  }
};
