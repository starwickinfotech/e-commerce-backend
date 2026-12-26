
import {
  getAllRoles,
  getAllPermissions,
  getRolePermissions,
  replaceRolePermissions,
  createCustomRole,
  getCustomRoles,
  assignCustomRoleToAdmin,
  removeCustomRoleFromAdmin,
} from "./rbac.service.js";

const handleError = (res, error) => {
  const errors = {
    INVALID_ID: [400, "Invalid ID"],
    ROLE_NOT_FOUND: [404, "Role not found"],
    INVALID_ROLE_CODE: [400, "Invalid role code"],
    ROLE_NAME_REQUIRED: [400, "Role name is required"],
    INVALID_PERMISSION_LIST: [400, "Permission codes must be an array"],
    SUPER_ADMIN_PROTECTED: [403, "Super Admin permissions cannot be modified"],
    UNKNOWN_PERMISSION: [400, "One or more permission codes are invalid"],
    ADMIN_NOT_FOUND: [404, "Active Admin not found"],
    CUSTOM_ROLE_NOT_FOUND: [404, "Custom role not found"],
    ROLE_ASSIGNMENT_NOT_FOUND: [404, "Role assignment not found"],
  };

  if (error.code === "P2002") {
    return res.status(409).json({
      success: false,
      message: "Role code already exists",
    });
  }

  const result = errors[error.message];

  if (!result) {
    console.error("RBAC Controller Error:", error);
  }

  return res.status(result?.[0] || 500).json({
    success: false,
    message: result?.[1] || "Something went wrong",
  });
};

// ==========================================
// 1. LIST ROLES
// ==========================================

export const listRoles = async (req, res) => {
  try {
    const data = await getAllRoles();

    return res.status(200).json({
      success: true,
      total: data.length,
      data,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// ==========================================
// 2. LIST PERMISSIONS
// ==========================================

export const listPermissions = async (req, res) => {
  try {
    const data = await getAllPermissions();

    return res.status(200).json({
      success: true,
      total: data.length,
      data,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// ==========================================
// 3. GET ROLE PERMISSIONS
// ==========================================

export const rolePermissions = async (req, res) => {
  try {
    const data = await getRolePermissions(req.params.id);

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// ==========================================
// 4. UPDATE ROLE PERMISSIONS
// ==========================================

// export const updateRolePermissions = async (req, res) => {
//   try {
//     const { permissions } = req.body;

//     const data = await replaceRolePermissions(
//       req.params.id,
//       permissions
//     );

//     return res.status(200).json({
//       success: true,
//       message: "Role permissions updated successfully",
//       data,
//     });
//   } catch (error) {
//     return handleError(res, error);
//   }
// };

export const updateRolePermissions = async (req, res) => {
  try {
    const { permissions } = req.body;

    console.log("========== RBAC DEBUG ==========");
    console.log("ROLE ID:", req.params.id);
    console.log("REQUEST BODY:", JSON.stringify(req.body));
    console.log("PERMISSIONS COUNT:", permissions?.length);
    console.log("================================");

    const data = await replaceRolePermissions(
      req.params.id,
      permissions
    );

    console.log("UPDATED PERMISSIONS:", data.permissions);
    console.log("UPDATED COUNT:", data.permissions.length);

    return res.status(200).json({
      success: true,
      message: "Role permissions updated successfully",
      data,
    });
  } catch (error) {
    console.error("RBAC UPDATE ERROR:", error);
    return handleError(res, error);
  }
};

// ==========================================
// 5. CREATE CUSTOM ROLE
// ==========================================

export const createCustomRoleController = async (req, res) => {
  try {
    const data = await createCustomRole(req.body);

    return res.status(201).json({
      success: true,
      message: "Custom role created successfully",
      data,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// ==========================================
// 6. LIST CUSTOM ROLES
// ==========================================

export const listCustomRoles = async (req, res) => {
  try {
    const data = await getCustomRoles();

    return res.status(200).json({
      success: true,
      total: data.length,
      data,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// ==========================================
// 7. ASSIGN CUSTOM ROLE
// ==========================================

export const assignCustomRoleController = async (req, res) => {
  try {
    const { userId, roleId } = req.body;

    if (
      !/^[1-9]\d*$/.test(String(userId)) ||
      !/^[1-9]\d*$/.test(String(roleId))
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid userId and roleId are required",
      });
    }

    const data = await assignCustomRoleToAdmin(
      userId,
      roleId,
      req.user.id
    );

    return res.status(200).json({
      success: true,
      message: "Custom role assigned successfully",
      data,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// ==========================================
// 8. REMOVE CUSTOM ROLE
// ==========================================

export const removeCustomRoleController = async (req, res) => {
  try {
    const data = await removeCustomRoleFromAdmin(
      req.params.userId,
      req.params.roleId
    );

    return res.status(200).json({
      success: true,
      ...data,
    });
  } catch (error) {
    return handleError(res, error);
  }
};
