
import { PrismaClient } from "../../generated/prisma/index.js";

const prisma = new PrismaClient();

export const connectDatabase = async () => {
  try {
    await prisma.$connect();
    console.log("✅ MySQL Database Connected Successfully");
  } catch (error) {
    console.error("❌ Database Connection Failed:", error.message);
    throw error;
  }
};

export default prisma;

