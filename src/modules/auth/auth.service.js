
import prisma from "../../config/database.js";
import { firebaseAuth } from "../../config/firebase.js";
import { hashPassword } from "../../utils/password.js";
import crypto from "node:crypto";
import {
  comparePassword,
} from "../../utils/password.js";

import {
  generateAccessToken,
  generateRefreshToken,
  hashRefreshToken,
} from "../../utils/jwt.js";

const REFRESH_TOKEN_DAYS = 7;

const userRoleRelation = {
  user_roles_user_roles_user_idTousers: {
    include: {
      roles: {
        include: {
          role_permissions: {
            include: {
              permissions: true,
            },
          },
        },
      },
    },
  },
};

const buildUserResponse = (user) => {
  const assignments =
    user.user_roles_user_roles_user_idTousers || [];

  const roles = assignments.map((assignment) => ({
    code: assignment.roles.code,
    name: assignment.roles.name,
  }));

  const permissions = [
    ...new Set(
      assignments.flatMap((assignment) =>
        assignment.roles.role_permissions.map(
          (item) => item.permissions.code
        )
      )
    ),
  ];

  return {
    id: user.id.toString(),
    name: user.name,
    email: user.email,
    phone: user.phone,
    status: user.status,
    roles,
    permissions,
  };
};


const createSession = async (user, db = prisma) => {
  const accessToken = generateAccessToken(user);
  const refreshToken = generateRefreshToken();

  const expiresAt = new Date(
    Date.now() + REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000
  );

  await db.refresh_tokens.create({
    data: {
      user_id: user.id,
      token_hash: hashRefreshToken(refreshToken),
      expires_at: expiresAt,
    },
  });

  return {
    accessToken,
    refreshToken,
    tokenType: "Bearer",
    expiresIn: process.env.JWT_ACCESS_EXPIRES_IN || "15m",
    refreshTokenExpiresAt: expiresAt,
  };
};


export const loginUser = async ({ identifier, password }) => {
  const user = await prisma.users.findFirst({
    where: {
      OR: [
        { email: identifier },
        { phone: identifier },
      ],
      deleted_at: null,
    },
    include: userRoleRelation,
  });

  if (!user) {
    throw new Error("Invalid login credentials");
  }

  const isPasswordValid = await comparePassword(
    password,
    user.password_hash
  );

  if (!isPasswordValid) {
    throw new Error("Invalid login credentials");
  }

  if (user.status !== "ACTIVE") {
    throw new Error("Your account is not active");
  }

  if (!user.user_roles_user_roles_user_idTousers.length) {
    throw new Error("No role assigned to this account");
  }

  await prisma.users.update({
    where: { id: user.id },
    data: { last_login_at: new Date() },
  });

 const session = await createSession(user);

  return {
    user: buildUserResponse(user),
    ...session,
  };
};

export const refreshUserSession = async (refreshToken) => {
  if (!refreshToken || typeof refreshToken !== "string") {
    throw new Error("Refresh token is required");
  }

  const tokenHash = hashRefreshToken(refreshToken);

  const storedToken = await prisma.refresh_tokens.findUnique({
    where: { token_hash: tokenHash },
    include: {
      users: {
        include: userRoleRelation,
      },
    },
  });

  if (
    !storedToken ||
    storedToken.revoked_at ||
    storedToken.expires_at <= new Date()
  ) {
    throw new Error("Invalid or expired refresh token");
  }

  const user = storedToken.users;

  if (user.status !== "ACTIVE" || user.deleted_at) {
    throw new Error("Account is not active");
  }

  const newRefreshToken = generateRefreshToken();
  const newAccessToken = generateAccessToken(user);

  const expiresAt = new Date(
    Date.now() + REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000
  );

  await prisma.$transaction(async (tx) => {
    const revoked = await tx.refresh_tokens.updateMany({
      where: {
        id: storedToken.id,
        revoked_at: null,
        expires_at: { gt: new Date() },
      },
      data: {
        revoked_at: new Date(),
      },
    });

    if (revoked.count !== 1) {
      throw new Error("Refresh token already used or revoked");
    }

    await tx.refresh_tokens.create({
      data: {
        user_id: user.id,
        token_hash: hashRefreshToken(newRefreshToken),
        expires_at: expiresAt,
      },
    });
  });

  return {
    user: buildUserResponse(user),
    accessToken: newAccessToken,
    refreshToken: newRefreshToken,
    tokenType: "Bearer",
    expiresIn: process.env.JWT_ACCESS_EXPIRES_IN || "15m",
    refreshTokenExpiresAt: expiresAt,
  };
};

export const logoutUser = async (refreshToken) => {
  if (!refreshToken || typeof refreshToken !== "string") {
    throw new Error("Refresh token is required");
  }

  await prisma.refresh_tokens.updateMany({
    where: {
      token_hash: hashRefreshToken(refreshToken),
      revoked_at: null,
    },
    data: {
      revoked_at: new Date(),
    },
  });

  return { message: "Logged out successfully" };
};

export const getCurrentUser = async (userId) => {
  const user = await prisma.users.findFirst({
    where: {
      id: BigInt(userId),
      deleted_at: null,
      status: "ACTIVE",
    },
    include: userRoleRelation,
  });

  if (!user) {
    throw new Error("User not found or inactive");
  }

  return buildUserResponse(user);
};



export const verifyCustomerFirebaseToken = async (firebaseToken) => {
  if (!firebaseToken || typeof firebaseToken !== "string") {
    throw new Error("Firebase token is required");
  }

  const decodedToken = await firebaseAuth.verifyIdToken(firebaseToken);

  const phone = decodedToken.phone_number;

  if (!phone) {
    throw new Error("Verified mobile number not found");
  }

  const user = await prisma.users.findFirst({
    where: {
      phone,
      deleted_at: null,
    },
  });

  if (user) {
    if (user.status !== "ACTIVE") {
      throw new Error("Your account is not active");
    }

    const roleAssignment =
      await prisma.user_roles.findFirst({
        where: {
          user_id: user.id,
          roles: {
            code: "CUSTOMER",
          },
        },
      });

    if (!roleAssignment) {
      throw new Error("This mobile number is not registered as a customer");
    }

    return {
      isRegistered: true,
      message: "Customer verified successfully",
      phone,
    };
  }

  return {
    isRegistered: false,
    message: "Customer registration required",
    phone,
  };
};



export const registerCustomer = async ({ firebaseToken, name, email }) => {
  if (!firebaseToken || typeof firebaseToken !== "string") {
    throw new Error("Firebase token is required");
  }

  if (!name || typeof name !== "string" || !name.trim()) {
    throw new Error("Customer name is required");
  }

  const decodedToken = await firebaseAuth.verifyIdToken(firebaseToken);
  const phone = decodedToken.phone_number;

  if (!phone) {
    throw new Error("Verified mobile number not found");
  }

  const existingUser = await prisma.users.findFirst({
    where: {
      OR: [
        { phone },
        ...(email ? [{ email: email.trim().toLowerCase() }] : []),
      ],
      deleted_at: null,
    },
  });

  if (existingUser) {
    if (existingUser.phone !== phone) {
      throw new Error("Email already registered");
    }

    throw new Error("Customer already registered. Please login.");
  }

  const customerRole = await prisma.roles.findUnique({
    where: { code: "CUSTOMER" },
  });

  if (!customerRole) {
    throw new Error("Customer role not found");
  }

  const randomPassword = crypto.randomBytes(32).toString("hex");
  const passwordHash = await hashPassword(randomPassword);

  const result = await prisma.$transaction(async (tx) => {
    const user = await tx.users.create({
      data: {
        name: name.trim(),
        email: email ? email.trim().toLowerCase() : null,
        phone,
        password_hash: passwordHash,
        phone_verified_at: new Date(),
        status: "ACTIVE",
      },
    });

    await tx.user_roles.create({
      data: {
        user_id: user.id,
        role_id: customerRole.id,
      },
    });

    await tx.customer_profiles.create({
      data: {
        user_id: user.id,
      },
    });

    const session = await createSession(user, tx);

    return { user, session };
  });

  const userWithRoles = await prisma.users.findUnique({
    where: { id: result.user.id },
    include: userRoleRelation,
  });

  return {
    user: buildUserResponse(userWithRoles),
    ...result.session,
  };
};



export const loginCustomerWithFirebase = async (firebaseToken) => {
  if (!firebaseToken || typeof firebaseToken !== "string") {
    throw new Error("Firebase token is required");
  }

  const decodedToken = await firebaseAuth.verifyIdToken(firebaseToken);
  const phone = decodedToken.phone_number;

  if (!phone) {
    throw new Error("Verified mobile number not found");
  }

  const user = await prisma.users.findFirst({
    where: {
      phone,
      deleted_at: null,
    },
    include: userRoleRelation,
  });

  if (!user) {
    return {
      isRegistered: false,
      phone,
      message: "Customer registration required",
    };
  }

  if (user.status !== "ACTIVE") {
    throw new Error("Your account is not active");
  }

  const isCustomer = user.user_roles_user_roles_user_idTousers.some(
    (assignment) => assignment.roles.code === "CUSTOMER"
  );

  if (!isCustomer) {
    throw new Error("This account is not registered as a customer");
  }

  await prisma.users.update({
    where: { id: user.id },
    data: {
      phone_verified_at: user.phone_verified_at || new Date(),
      last_login_at: new Date(),
    },
  });

  const session = await createSession(user);

  return {
    isRegistered: true,
    user: buildUserResponse(user),
    ...session,
  };
};

