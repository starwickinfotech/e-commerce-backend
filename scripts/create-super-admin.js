
import "dotenv/config";
import prisma from "../src/config/database.js";
import { hashPassword } from "../src/utils/password.js";

const createSuperAdmin = async () => {
  const name = process.env.ADMIN_NAME?.trim();
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const phone = process.env.ADMIN_PHONE?.trim();
  const password = process.env.ADMIN_PASSWORD;

  if (!name || !email || !phone || !password) {
    throw new Error(
      "ADMIN_NAME, ADMIN_EMAIL, ADMIN_PHONE and ADMIN_PASSWORD are required"
    );
  }

  if (password.length < 12) {
    throw new Error("Super Admin password must be at least 12 characters");
  }

  await prisma.$connect();

  await prisma.$transaction(async (tx) => {
    const superAdminRole = await tx.roles.findUnique({
      where: { code: "SUPER_ADMIN" },
    });

    if (!superAdminRole) {
      throw new Error(
        "SUPER_ADMIN role not found. Check your database seed data."
      );
    }


const existingAdmin = await tx.user_roles.findFirst({
  where: {
    role_id: superAdminRole.id,
    users_user_roles_user_idTousers: {
      deleted_at: null,
    },
  },
});


    if (existingAdmin) {
      throw new Error(
        "A Super Admin already exists. Setup stopped."
      );
    }

    const existingUser = await tx.users.findFirst({
      where: {
        OR: [{ email }, { phone }],
      },
    });

    if (existingUser) {
      throw new Error(
        "Email or phone number is already registered."
      );
    }

    const passwordHash = await hashPassword(password);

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
        role_id: superAdminRole.id,
      },
    });

    console.log("\n✅ Super Admin created successfully");
    console.log("User ID:", user.id.toString());
    console.log("Name:", user.name);
    console.log("Email:", user.email);
    console.log("Role: SUPER_ADMIN");
  });
};

try {
  await createSuperAdmin();
} catch (error) {
  console.error("\n❌ Setup failed:", error.message);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
