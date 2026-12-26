
import { getCurrentUser } from "../modules/auth/auth.service.js";

export const requirePermission = (permissionCode) => {
  if (
    typeof permissionCode !== "string" ||
    !permissionCode.trim()
  ) {
    throw new Error("INVALID_PERMISSION_CODE");
  }

  return async (req, res, next) => {
    try {
      if (!req.user?.id) {
        return res.status(401).json({
          success: false,
          message: "Authentication required",
        });
      }

      const user = await getCurrentUser(req.user.id);

      if (!user || user.status !== "ACTIVE") {
        return res.status(403).json({
          success: false,
          message: "User account is not active",
        });
      }

      const isSuperAdmin = user.roles?.some(
        (role) => role.code === "SUPER_ADMIN"
      );

      const hasPermission =
        user.permissions?.includes(permissionCode);

      if (!isSuperAdmin && !hasPermission) {
        return res.status(403).json({
          success: false,
          message: "You do not have permission to perform this action",
        });
      }

      req.user.permissions = user.permissions;
      req.user.roles = user.roles;

      return next();
    } catch (error) {
      console.error("Permission middleware error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to verify user permissions",
      });
    }
  };
};
