
import prisma from "../../config/database.js";

// Common role response formatter
const formatRole = (role) => ({
  id: role.id.toString(),
  code: role.code,
  name: role.name,
  description: role.description,
  is_system: role.is_system,
  permissions: role.role_permissions.map(
    (item) => item.permissions.code
  ),
});

const roleInclude = {
  role_permissions: {
    include: {
      permissions: true,
    },
  },
};

// Validate numeric database IDs
const validateId = (id) => {
  if (!/^[1-9]\d*$/.test(String(id))) {
    throw new Error("INVALID_ID");
  }

  return BigInt(id);
};

// ==========================================
// 1. GET ALL ROLES
// ==========================================

export const getAllRoles = async () => {
  const roles = await prisma.roles.findMany({
    include: roleInclude,
    orderBy: {
      id: "asc",
    },
  });

  return roles.map(formatRole);
};

// ==========================================
// 2. GET ALL PERMISSIONS
// ==========================================

export const getAllPermissions = async () => {
  const permissions = await prisma.permissions.findMany({
    orderBy: {
      code: "asc",
    },
  });

  return permissions.map((permission) => ({
    id: permission.id.toString(),
    code: permission.code,
    description: permission.description,
  }));
};

// ==========================================
// 3. GET ROLE PERMISSIONS
// ==========================================

export const getRolePermissions = async (roleId) => {
  const id = validateId(roleId);

  const role = await prisma.roles.findUnique({
    where: {
      id,
    },
    include: roleInclude,
  });

  if (!role) {
    throw new Error("ROLE_NOT_FOUND");
  }

  return formatRole(role);
};

// ==========================================
// 4. REPLACE ROLE PERMISSIONS
// ==========================================

export const replaceRolePermissions = async (
  roleId,
  permissionCodes
) => {
  const id = validateId(roleId);

  if (
    !Array.isArray(permissionCodes) ||
    permissionCodes.some(
      (code) => typeof code !== "string" || !code.trim()
    )
  ) {
    throw new Error("INVALID_PERMISSION_LIST");
  }

  const normalizedCodes = [
    ...new Set(permissionCodes.map((code) => code.trim())),
  ];

  return prisma.$transaction(async (tx) => {
    const role = await tx.roles.findUnique({
      where: {
        id,
      },
    });

    if (!role) {
      throw new Error("ROLE_NOT_FOUND");
    }

    // Super Admin permissions are protected.
    if (role.code === "SUPER_ADMIN") {
      throw new Error("SUPER_ADMIN_PROTECTED");
    }

    const permissions = await tx.permissions.findMany({
      where: {
        code: {
          in: normalizedCodes,
        },
      },
    });

    if (permissions.length !== normalizedCodes.length) {
      throw new Error("UNKNOWN_PERMISSION");
    }

    // Replace existing role permissions.
    await tx.role_permissions.deleteMany({
      where: {
        role_id: role.id,
      },
    });

    if (permissions.length > 0) {
      await tx.role_permissions.createMany({
        data: permissions.map((permission) => ({
          role_id: role.id,
          permission_id: permission.id,
        })),
      });
    }

    const updatedRole = await tx.roles.findUnique({
      where: {
        id: role.id,
      },
      include: roleInclude,
    });

    return formatRole(updatedRole);
  });
};

// ==========================================
// 5. CREATE CUSTOM ROLE
// ==========================================

export const createCustomRole = async ({
  code,
  name,
  description,
}) => {
  if (
    typeof code !== "string" ||
    !/^[A-Z][A-Z0-9_]{2,49}$/.test(code.trim().toUpperCase())
  ) {
    throw new Error("INVALID_ROLE_CODE");
  }

  if (typeof name !== "string" || !name.trim()) {
    throw new Error("ROLE_NAME_REQUIRED");
  }

  const normalizedCode = code.trim().toUpperCase();

  const role = await prisma.roles.create({
    data: {
      code: normalizedCode,
      name: name.trim(),
      description:
        typeof description === "string"
          ? description.trim() || null
          : null,
      is_system: false,
    },
    include: roleInclude,
  });

  return formatRole(role);
};

// ==========================================
// 6. GET CUSTOM ROLES
// ==========================================

export const getCustomRoles = async () => {
  const roles = await prisma.roles.findMany({
    where: {
      is_system: false,
    },
    include: roleInclude,
    orderBy: {
      created_at: "desc",
    },
  });

  return roles.map(formatRole);
};

// ==========================================
// 7. ASSIGN CUSTOM ROLE TO ADMIN
// ==========================================

export const assignCustomRoleToAdmin = async (
  userId,
  roleId,
  assignedBy
) => {
  const userDbId = validateId(userId);
  const roleDbId = validateId(roleId);
  const assignedById = validateId(assignedBy);

  return prisma.$transaction(async (tx) => {
    const user = await tx.users.findFirst({
      where: {
        id: userDbId,
        status: "ACTIVE",
        deleted_at: null,

        user_roles_user_roles_user_idTousers: {
          some: {
            roles: {
              code: "ADMIN",
            },
          },
        },
      },
    });

    if (!user) {
      throw new Error("ADMIN_NOT_FOUND");
    }

    const role = await tx.roles.findUnique({
      where: {
        id: roleDbId,
      },
    });

    if (
      !role ||
      role.is_system ||
      ["ADMIN", "SUPER_ADMIN", "CUSTOMER"].includes(role.code)
    ) {
      throw new Error("CUSTOM_ROLE_NOT_FOUND");
    }

    const result = await tx.user_roles.upsert({
      where: {
        user_id_role_id: {
          user_id: user.id,
          role_id: role.id,
        },
      },

      create: {
        user_id: user.id,
        role_id: role.id,
        assigned_by: assignedById,
      },

      update: {
        assigned_by: assignedById,
        assigned_at: new Date(),
      },
    });

    return {
      userId: user.id.toString(),
      userName: user.name,
      roleId: role.id.toString(),
      roleCode: role.code,
      roleName: role.name,
      assignedAt: result.assigned_at,
    };
  });
};

// ==========================================
// 8. REMOVE CUSTOM ROLE FROM ADMIN
// ==========================================

export const removeCustomRoleFromAdmin = async (
  userId,
  roleId
) => {
  const userDbId = validateId(userId);
  const roleDbId = validateId(roleId);

  return prisma.$transaction(async (tx) => {
    const user = await tx.users.findFirst({
      where: {
        id: userDbId,
        deleted_at: null,

        user_roles_user_roles_user_idTousers: {
          some: {
            roles: {
              code: "ADMIN",
            },
          },
        },
      },
    });

    if (!user) {
      throw new Error("ADMIN_NOT_FOUND");
    }

    const role = await tx.roles.findUnique({
      where: {
        id: roleDbId,
      },
    });

    if (!role || role.is_system) {
      throw new Error("CUSTOM_ROLE_NOT_FOUND");
    }

    const result = await tx.user_roles.deleteMany({
      where: {
        user_id: user.id,
        role_id: role.id,
      },
    });

    if (result.count === 0) {
      throw new Error("ROLE_ASSIGNMENT_NOT_FOUND");
    }

    return {
      userId: user.id.toString(),
      userName: user.name,
      roleId: role.id.toString(),
      roleCode: role.code,
      message: "Custom role removed successfully",
    };
  });
};
