
import prisma from "../config/database.js";

export const requireRole = (...allowedRoles) => {
  return async (req, res, next) => {
    try {
      if (!req.user?.id) {
        return res.status(401).json({
          success: false,
          message: "Authentication required",
        });
      }

      const userId = BigInt(req.user.id);

      const assignments = await prisma.user_roles.findMany({
        where: {
          user_id: userId,
          users_user_roles_user_idTousers: {
            status: "ACTIVE",
            deleted_at: null,
          },
        },
        include: {
          roles: true,
        },
      });

      const roleCodes = assignments.map(
        (item) => item.roles.code
      );

      const hasAccess = allowedRoles.some(
        (role) => roleCodes.includes(role)
      );

      if (!hasAccess) {
        return res.status(403).json({
          success: false,
          message: "You are not authorized to access this resource",
        });
      }

      req.user.roles = roleCodes;
      next();
    } catch (error) {
      console.error("Role middleware error:", error.message);

      return res.status(500).json({
        success: false,
        message: "Unable to verify user role",
      });
    }
  };
};
