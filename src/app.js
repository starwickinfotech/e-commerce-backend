
import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";

import authRoutes from "./modules/auth/auth.routes.js";
import adminRoutes from "./modules/admin/admin.routes.js";
import rbacRoutes from "./modules/rbac/rbac.routes.js";
import categoryRoutes from "./modules/category/category.routes.js";
import brandRoutes from "./modules/brand/brand.routes.js";
import cartRoutes from "./modules/cart/cart.routes.js";

import productRoutes from "./modules/product/product.routes.js";
import publicProductRoutes from "./modules/product/product.public.routes.js";

const app = express();

const isProduction = process.env.NODE_ENV === "production";

// Trust reverse proxy in production
if (isProduction) {
  app.set("trust proxy", 1);
}

// Disable Express signature
app.disable("x-powered-by");

// Prisma BigInt JSON serialization support
app.set("json replacer", (key, value) => {
  return typeof value === "bigint"
    ? value.toString()
    : value;
});

// Security headers
app.use(
  helmet({
    crossOriginResourcePolicy: {
      policy: "cross-origin",
    },
  })
);

// CORS Configuration

const defaultDevelopmentOrigins = [
  "http://localhost:3000",
  "http://localhost:3001",
  "http://localhost:5173",
  "http://127.0.0.1:3000",
  "http://127.0.0.1:3001",
  "http://127.0.0.1:5173",
];

const environmentOrigins = (
  process.env.CORS_ORIGIN || ""
)
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const allowedOrigins = isProduction
  ? environmentOrigins
  : [
      ...new Set([
        ...defaultDevelopmentOrigins,
        ...environmentOrigins,
      ]),
    ];

console.log("Allowed CORS Origins:", allowedOrigins);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests without an origin (Postman, server-to-server)
      if (!origin) {
        return callback(null, true);
      }

      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      console.warn("Blocked CORS Origin:", origin);

      return callback(
        new Error("Origin not allowed by CORS")
      );
    },

    methods: [
      "GET",
      "POST",
      "PUT",
      "PATCH",
      "DELETE",
      "OPTIONS",
    ],

    allowedHeaders: [
      "Content-Type",
      "Authorization",
    ],

    credentials: false,
    maxAge: 86400,
  })
);

// Request body parsing
app.use(
  express.json({
    limit: "1mb",
    strict: true,
  })
);

app.use(
  express.urlencoded({
    extended: true,
    limit: "1mb",
  })
);

// HTTP request logging
app.use(
  morgan(isProduction ? "combined" : "dev")
);

// Product image static access
app.use(
  "/uploads",
  express.static("uploads", {
    maxAge: isProduction ? "7d" : 0,
    etag: true,
    lastModified: true,
    index: false,
    dotfiles: "deny",
  })
);

// Health check
app.get("/api/v1/health", (req, res) => {
  return res.status(200).json({
    success: true,
    message: "E-Commerce API is running successfully",
    version: "1.0.0",
    timestamp: new Date().toISOString(),
  });
});

// Authentication APIs
app.use("/api/v1/auth", authRoutes);

// Admin APIs
app.use("/api/v1/admins", adminRoutes);

// RBAC APIs
app.use("/api/v1/rbac", rbacRoutes);

// Category APIs
app.use("/api/v1/categories", categoryRoutes);

// Brand APIs
app.use("/api/v1/brands", brandRoutes);

// Customer Cart APIs
app.use("/api/v1/cart", cartRoutes);

// Protected Admin Product APIs
app.use("/api/v1/products", productRoutes);

// Public Customer Product APIs
app.use("/api/v1/public/products", publicProductRoutes);

// 404 handler
app.use((req, res) => {
  return res.status(404).json({
    success: false,
    message: "API endpoint not found",
  });
});

// Central error handler
app.use((error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  if (error.message === "Origin not allowed by CORS") {
    return res.status(403).json({
      success: false,
      message: "Origin not allowed",
    });
  }

  console.error("API Error:", error);

  const statusCode =
    Number.isInteger(error.status) &&
    error.status >= 400 &&
    error.status < 600
      ? error.status
      : 500;

  return res.status(statusCode).json({
    success: false,
    message: isProduction
      ? "Internal server error"
      : error.message || "Internal server error",
  });
});

export default app;
