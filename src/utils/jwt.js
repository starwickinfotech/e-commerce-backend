
import jwt from "jsonwebtoken";
import crypto from "node:crypto";

const getAccessSecret = () => {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is not configured");
  }

  return process.env.JWT_SECRET;
};

export const generateAccessToken = (user) => {
  return jwt.sign(
    {
      sub: user.id.toString(),
      type: "access",
    },
    getAccessSecret(),
    {
      expiresIn: process.env.JWT_ACCESS_EXPIRES_IN || "15m",
      issuer: "ecommerce-platform",
      audience: "ecommerce-api",
    }
  );
};

export const verifyAccessToken = (token) => {
  return jwt.verify(token, getAccessSecret(), {
    issuer: "ecommerce-platform",
    audience: "ecommerce-api",
  });
};

export const generateRefreshToken = () => {
  return crypto.randomBytes(48).toString("hex");
};

export const hashRefreshToken = (token) => {
  return crypto.createHash("sha256").update(token).digest("hex");
};
