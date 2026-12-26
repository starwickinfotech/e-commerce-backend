
import prisma from "../../config/database.js";
import { hashPassword } from "../../utils/password.js";

const adminInclude = {
  user_roles_user_roles_user_idTousers: {
    include: {
      roles: true,
    },
  },
};

const formatAdmin = (user) => ({
  id: user.id.toString(),
  name: user.name,
  email: user.email,
  phone: user.phone,
  status: user.status,
  created_at: user.created_at,
  roles: user.user_roles_user_roles_user_idTousers.map(
    (item) => item.roles.code
  ),
});

const getAdminRole = async (tx) => {
  const role = await tx.roles.findUnique({
    where: { code: "ADMIN" },
  });

  if (!role) {
    throw new Error("ADMIN_ROLE_NOT_FOUND");
  }

  return role;
};

export const createAdmin = async (data, assignedBy) => {
  const name = data.name.trim();
  const email = data.email?.trim().toLowerCase() || null;
  const phone = data.phone?.trim() || null;

  if (!email && !phone) {
    throw new Error("EMAIL_OR_PHONE_REQUIRED");
  }

  if (typeof data.password !== "string" || data.password.length < 12) {
    throw new Error("PASSWORD_TOO_SHORT");
  }

  const passwordHash = await hashPassword(data.password);

  const result = await prisma.$transaction(async (tx) => {
    const role = await getAdminRole(tx);

    const conditions = [];
    if (email) conditions.push({ email });
    if (phone) conditions.push({ phone });

    const existing = await tx.users.findFirst({
      where: { OR: conditions },
    });

    if (existing) {
      throw new Error("USER_ALREADY_EXISTS");
    }

    const user = await tx.users.create({
      data: {
        name,
        email,
        phone,
        password_hash: passwordHash,
        status: "ACTIVE",
      },
    });

    await tx.user_roles.create({
      data: {
        user_id: user.id,
        role_id: role.id,
        assigned_by: BigInt(assignedBy),
      },
    });

    return tx.users.findUnique({
      where: { id: user.id },
      include: adminInclude,
    });
  });

  return formatAdmin(result);
};

export const getAdmins = async ({ page = 1, limit = 20 }) => {
  const skip = (page - 1) * limit;

  const where = {
    deleted_at: null,
    user_roles_user_roles_user_idTousers: {
      some: {
        roles: { code: "ADMIN" },
      },
    },
  };

  const [admins, total] = await prisma.$transaction([
    prisma.users.findMany({
      where,
      include: adminInclude,
      orderBy: { created_at: "desc" },
      skip,
      take: limit,
    }),
    prisma.users.count({ where }),
  ]);

  return {
    data: admins.map(formatAdmin),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
};

export const getAdminById = async (id) => {
  const admin = await prisma.users.findFirst({
    where: {
      id: BigInt(id),
      deleted_at: null,
      user_roles_user_roles_user_idTousers: {
        some: {
          roles: { code: "ADMIN" },
        },
      },
    },
    include: adminInclude,
  });

  if (!admin) {
    throw new Error("ADMIN_NOT_FOUND");
  }

  return formatAdmin(admin);
};

export const updateAdminStatus = async (id, status) => {
  if (!["ACTIVE", "BLOCKED"].includes(status)) {
    throw new Error("INVALID_ADMIN_STATUS");
  }

  const admin = await prisma.users.findFirst({
    where: {
      id: BigInt(id),
      deleted_at: null,
      user_roles_user_roles_user_idTousers: {
        some: {
          roles: { code: "ADMIN" },
        },
      },
    },
  });

  if (!admin) {
    throw new Error("ADMIN_NOT_FOUND");
  }

  const updated = await prisma.users.update({
    where: { id: admin.id },
    data: { status },
    include: adminInclude,
  });

  return formatAdmin(updated);
};
