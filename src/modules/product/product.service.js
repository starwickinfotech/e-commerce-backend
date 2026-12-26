
import fs from "node:fs/promises";
import path from "node:path";
import prisma from "../../config/database.js";

const PRODUCT_STATUSES = ["DRAFT", "ACTIVE", "INACTIVE", "ARCHIVED"];
const VARIANT_STATUSES = ["ACTIVE", "INACTIVE", "ARCHIVED"];

const parseId = (value, errorCode = "INVALID_PRODUCT_ID") => {
  try {
    if (!/^[1-9]\d*$/.test(String(value))) throw new Error();
    return BigInt(value);
  } catch {
    throw new Error(errorCode);
  }
};

const serialize = (value) => {
  if (typeof value === "bigint") return value.toString();

  if (Array.isArray(value)) {
    return value.map(serialize);
  }

  if (value && typeof value === "object") {
    if (typeof value.toJSON === "function") {
      return serialize(value.toJSON());
    }

    return Object.fromEntries(
      Object.entries(value).map(([key, val]) => [key, serialize(val)])
    );
  }

  return value;
};

const productInclude = {
  categories: {
    select: { id: true, name: true, slug: true },
  },
  brands: {
    select: { id: true, name: true, slug: true },
  },
  product_images: {
    orderBy: [{ sort_order: "asc" }, { id: "asc" }],
  },
  product_variants: {
    orderBy: [{ is_default: "desc" }, { id: "asc" }],
    include: { inventory: true },
  },
};

const validateProductData = async (data, currentId = null) => {
  if (data.name !== undefined) {
    if (typeof data.name !== "string" || !data.name.trim()) {
      throw new Error("PRODUCT_NAME_REQUIRED");
    }
    if (data.name.trim().length > 255) {
      throw new Error("PRODUCT_NAME_TOO_LONG");
    }
  }

  if (data.slug !== undefined) {
    if (
      typeof data.slug !== "string" ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(data.slug.trim())
    ) {
      throw new Error("INVALID_PRODUCT_SLUG");
    }
  }

  if (data.status !== undefined && !PRODUCT_STATUSES.includes(data.status)) {
    throw new Error("INVALID_PRODUCT_STATUS");
  }

  if (data.category_id !== undefined) {
    const categoryId = parseId(data.category_id, "INVALID_CATEGORY_ID");
    const category = await prisma.categories.findFirst({
      where: { id: categoryId, status: "ACTIVE" },
      select: { id: true },
    });
    if (!category) throw new Error("PRODUCT_CATEGORY_NOT_FOUND");
  }

  if (
    data.brand_id !== undefined &&
    data.brand_id !== null &&
    data.brand_id !== ""
  ) {
    const brandId = parseId(data.brand_id, "INVALID_BRAND_ID");
    const brand = await prisma.brands.findFirst({
      where: { id: brandId, status: "ACTIVE" },
      select: { id: true },
    });
    if (!brand) throw new Error("PRODUCT_BRAND_NOT_FOUND");
  }

  if (data.tax_rate !== undefined) {
    const taxRate = Number(data.tax_rate);
    if (!Number.isFinite(taxRate) || taxRate < 0 || taxRate > 100) {
      throw new Error("INVALID_TAX_RATE");
    }
  }

  if (
    data.is_featured !== undefined &&
    typeof data.is_featured !== "boolean"
  ) {
    throw new Error("INVALID_FEATURED_VALUE");
  }

  if (data.slug !== undefined) {
    const existing = await prisma.products.findFirst({
      where: {
        slug: data.slug.trim(),
        deleted_at: null,
        ...(currentId ? { id: { not: currentId } } : {}),
      },
      select: { id: true },
    });
    if (existing) throw new Error("PRODUCT_SLUG_EXISTS");
  }
};

const normalizeVariant = (variant, index) => {
  if (!variant || typeof variant !== "object") {
    throw new Error("INVALID_VARIANT_DATA");
  }

  const sku = String(variant.sku || "").trim();
  if (!sku) throw new Error("VARIANT_SKU_REQUIRED");

  const price = Number(variant.price);
  if (!Number.isFinite(price) || price < 0) {
    throw new Error("INVALID_VARIANT_PRICE");
  }

  const salePrice =
    variant.sale_price === null ||
    variant.sale_price === undefined ||
    variant.sale_price === ""
      ? null
      : Number(variant.sale_price);

  if (
    salePrice !== null &&
    (!Number.isFinite(salePrice) || salePrice < 0)
  ) {
    throw new Error("INVALID_VARIANT_SALE_PRICE");
  }

  if (salePrice !== null && salePrice > price) {
    throw new Error("SALE_PRICE_CANNOT_EXCEED_REGULAR_PRICE");
  }

  const costPrice =
    variant.cost_price === null ||
    variant.cost_price === undefined ||
    variant.cost_price === ""
      ? null
      : Number(variant.cost_price);

  if (
    costPrice !== null &&
    (!Number.isFinite(costPrice) || costPrice < 0)
  ) {
    throw new Error("INVALID_VARIANT_COST_PRICE");
  }

  const weightGrams =
    variant.weight_grams === null ||
    variant.weight_grams === undefined ||
    variant.weight_grams === ""
      ? null
      : Number(variant.weight_grams);

  if (
    weightGrams !== null &&
    (!Number.isFinite(weightGrams) || weightGrams < 0)
  ) {
    throw new Error("INVALID_VARIANT_WEIGHT");
  }

  const openingStock = Number(variant.opening_stock ?? 0);
  const reorderLevel = Number(variant.reorder_level ?? 0);

  if (
    !Number.isInteger(openingStock) ||
    openingStock < 0 ||
    !Number.isInteger(reorderLevel) ||
    reorderLevel < 0
  ) {
    throw new Error("INVALID_VARIANT_STOCK");
  }

  const status = variant.status || "ACTIVE";
  if (!VARIANT_STATUSES.includes(status)) {
    throw new Error("INVALID_VARIANT_STATUS");
  }

  if (
    variant.is_default !== undefined &&
    typeof variant.is_default !== "boolean"
  ) {
    throw new Error("INVALID_DEFAULT_VARIANT_VALUE");
  }

  const isDefault =
    variant.is_default === undefined
      ? index === 0
      : variant.is_default;

  if (isDefault && status !== "ACTIVE") {
    throw new Error("DEFAULT_VARIANT_MUST_BE_ACTIVE");
  }

  return {
    sku,
    variant_name: String(variant.variant_name || "Default").trim(),
    option1_name: variant.option1_name || null,
    option1_value: variant.option1_value || null,
    option2_name: variant.option2_name || null,
    option2_value: variant.option2_value || null,
    option3_name: variant.option3_name || null,
    option3_value: variant.option3_value || null,
    barcode: variant.barcode || null,
    price,
    sale_price: salePrice,
    cost_price: costPrice,
    weight_grams: weightGrams,
    status,
    is_default: isDefault,
    inventory: {
      opening_stock: openingStock,
      available_stock: openingStock,
      reserved_stock: 0,
      reorder_level: reorderLevel,
    },
  };
};

const buildVariantCreateData = (variant) => {
  const { inventory, ...variantData } = variant;

  return {
    ...variantData,
    inventory: { create: inventory },
  };
};

export const createProduct = async (data, userId) => {
  await validateProductData(data);

  if (!data.category_id) throw new Error("PRODUCT_CATEGORY_REQUIRED");
  if (!data.name || !data.slug) throw new Error("PRODUCT_NAME_REQUIRED");

  if (!Array.isArray(data.variants) || data.variants.length === 0) {
    throw new Error("PRODUCT_VARIANT_REQUIRED");
  }

  const variants = data.variants.map(normalizeVariant);
  const skus = variants.map((item) => item.sku.toLowerCase());

  if (new Set(skus).size !== skus.length) {
    throw new Error("DUPLICATE_VARIANT_SKU");
  }

  if (variants.filter((item) => item.is_default).length !== 1) {
    throw new Error("ONE_DEFAULT_VARIANT_REQUIRED");
  }

  const defaultVariant = variants.find((item) => item.is_default);
  if (defaultVariant && defaultVariant.status !== "ACTIVE") {
    throw new Error("DEFAULT_VARIANT_MUST_BE_ACTIVE");
  }

  const barcodeValues = variants
    .map((item) => item.barcode)
    .filter(Boolean);

  if (new Set(barcodeValues).size !== barcodeValues.length) {
    throw new Error("DUPLICATE_VARIANT_BARCODE");
  }

  const product = await prisma.products.create({
    data: {
      category_id: parseId(data.category_id, "INVALID_CATEGORY_ID"),
      brand_id:
        data.brand_id === undefined ||
        data.brand_id === null ||
        data.brand_id === ""
          ? null
          : parseId(data.brand_id, "INVALID_BRAND_ID"),
      name: data.name.trim(),
      slug: data.slug.trim(),
      short_description: data.short_description || null,
      description: data.description || null,
      tax_code: data.tax_code || null,
      tax_rate: data.tax_rate === undefined ? 0 : Number(data.tax_rate),
      status: data.status || "DRAFT",
      is_featured: data.is_featured === true,
      created_by: userId ? parseId(userId, "INVALID_USER_ID") : null,
      product_variants: {
        create: variants.map(buildVariantCreateData),
      },
    },
    include: productInclude,
  });

  return serialize(product);
};

export const getAllProducts = async (query = {}) => {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || 10));
  const skip = (page - 1) * limit;

  const where = {
    deleted_at: null,
    ...(query.status ? { status: query.status } : {}),
    ...(query.category_id
      ? { category_id: parseId(query.category_id, "INVALID_CATEGORY_ID") }
      : {}),
    ...(query.brand_id
      ? { brand_id: parseId(query.brand_id, "INVALID_BRAND_ID") }
      : {}),
    ...(query.search
      ? {
          OR: [
            { name: { contains: String(query.search) } },
            { slug: { contains: String(query.search) } },
            {
              product_variants: {
                some: { sku: { contains: String(query.search) } },
              },
            },
          ],
        }
      : {}),
  };

  const [total, products] = await prisma.$transaction([
    prisma.products.count({ where }),
    prisma.products.findMany({
      where,
      include: productInclude,
      orderBy: { created_at: "desc" },
      skip,
      take: limit,
    }),
  ]);

  return serialize({
    items: products,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
};

export const getProductById = async (id) => {
  const productId = parseId(id);

  const product = await prisma.products.findFirst({
    where: { id: productId, deleted_at: null },
    include: productInclude,
  });

  if (!product) throw new Error("PRODUCT_NOT_FOUND");
  return serialize(product);
};

export const updateProduct = async (id, data, userId) => {
  const productId = parseId(id);

  const existing = await prisma.products.findFirst({
    where: { id: productId, deleted_at: null },
    select: { id: true },
  });

  if (!existing) throw new Error("PRODUCT_NOT_FOUND");

  await validateProductData(data, productId);

  const updateData = {};

  const allowedFields = [
    "name",
    "slug",
    "short_description",
    "description",
    "tax_code",
    "tax_rate",
    "status",
    "is_featured",
  ];

  for (const field of allowedFields) {
    if (data[field] !== undefined) updateData[field] = data[field];
  }

  if (data.category_id !== undefined) {
    updateData.category_id = parseId(data.category_id, "INVALID_CATEGORY_ID");
  }

  if (data.brand_id !== undefined) {
    updateData.brand_id =
      data.brand_id === null || data.brand_id === ""
        ? null
        : parseId(data.brand_id, "INVALID_BRAND_ID");
  }

  if (updateData.name !== undefined) updateData.name = updateData.name.trim();
  if (updateData.slug !== undefined) updateData.slug = updateData.slug.trim();

  if (userId) updateData.updated_by = parseId(userId, "INVALID_USER_ID");

  if (Object.keys(updateData).length === 0) {
    throw new Error("NO_UPDATE_FIELDS");
  }

  const product = await prisma.products.update({
    where: { id: productId },
    data: updateData,
    include: productInclude,
  });

  return serialize(product);
};

export const updateProductStatus = async (id, status) => {
  const productId = parseId(id);

  if (!PRODUCT_STATUSES.includes(status)) {
    throw new Error("INVALID_PRODUCT_STATUS");
  }

  const existing = await prisma.products.findFirst({
    where: { id: productId, deleted_at: null },
    select: { id: true },
  });

  if (!existing) throw new Error("PRODUCT_NOT_FOUND");

  const product = await prisma.products.update({
    where: { id: productId },
    data: { status },
    include: productInclude,
  });

  return serialize(product);
};

export const deleteProduct = async (id) => {
  const productId = parseId(id);

  const existing = await prisma.products.findFirst({
    where: { id: productId, deleted_at: null },
    select: { id: true },
  });

  if (!existing) throw new Error("PRODUCT_NOT_FOUND");

  await prisma.products.update({
    where: { id: productId },
    data: { deleted_at: new Date(), status: "ARCHIVED" },
  });

  return { id: String(productId), deleted: true };
};

export const addProductImages = async (id, files, body = {}) => {
  const productId = parseId(id);

  const product = await prisma.products.findFirst({
    where: { id: productId, deleted_at: null },
    select: { id: true },
  });

  if (!product) throw new Error("PRODUCT_NOT_FOUND");
  if (!files?.length) throw new Error("PRODUCT_IMAGES_REQUIRED");

  const existingCount = await prisma.product_images.count({
    where: { product_id: productId },
  });

  const sortStart = Number.isInteger(Number(body.sort_order))
    ? Number(body.sort_order)
    : existingCount;

  const makePrimary = body.make_primary === "true" || existingCount === 0;

  const images = await prisma.$transaction(async (tx) => {
    if (makePrimary) {
      await tx.product_images.updateMany({
        where: { product_id: productId },
        data: { is_primary: false },
      });
    }

    const created = [];

    for (let i = 0; i < files.length; i += 1) {
      const file = files[i];

      const image = await tx.product_images.create({
        data: {
          product_id: productId,
          storage_key: file.filename,
          image_url: `/uploads/products/${file.filename}`,
          alt_text: body.alt_text || null,
          sort_order: sortStart + i,
          is_primary: makePrimary && i === 0,
        },
      });

      created.push(image);
    }

    return created;
  });

  return serialize(images);
};

export const setPrimaryProductImage = async (productId, imageId) => {
  const pId = parseId(productId);
  const iId = parseId(imageId, "INVALID_PRODUCT_IMAGE_ID");

  const image = await prisma.product_images.findFirst({
    where: { id: iId, product_id: pId },
    select: { id: true },
  });

  if (!image) throw new Error("PRODUCT_IMAGE_NOT_FOUND");

  await prisma.$transaction([
    prisma.product_images.updateMany({
      where: { product_id: pId },
      data: { is_primary: false },
    }),
    prisma.product_images.update({
      where: { id: iId },
      data: { is_primary: true },
    }),
  ]);

  return { id: String(iId), is_primary: true };
};

export const deleteProductImage = async (productId, imageId) => {
  const pId = parseId(productId);
  const iId = parseId(imageId, "INVALID_PRODUCT_IMAGE_ID");

  const image = await prisma.product_images.findFirst({
    where: { id: iId, product_id: pId },
  });

  if (!image) throw new Error("PRODUCT_IMAGE_NOT_FOUND");

  await prisma.product_images.delete({ where: { id: iId } });

  if (image.storage_key) {
    const filePath = path.resolve("uploads", "products", image.storage_key);
    await fs.unlink(filePath).catch(() => {});
  }

  if (image.is_primary) {
    const nextImage = await prisma.product_images.findFirst({
      where: { product_id: pId },
      orderBy: [{ sort_order: "asc" }, { id: "asc" }],
    });

    if (nextImage) {
      await prisma.product_images.update({
        where: { id: nextImage.id },
        data: { is_primary: true },
      });
    }
  }

  return { id: String(iId), deleted: true };
};

export const updateProductImageOrder = async (productId, imageOrders) => {
  const pId = parseId(productId);

  if (!Array.isArray(imageOrders) || imageOrders.length === 0) {
    throw new Error("INVALID_IMAGE_ORDER");
  }

  await prisma.$transaction(async (tx) => {
    for (const item of imageOrders) {
      const imageId = parseId(item.id, "INVALID_PRODUCT_IMAGE_ID");
      const sortOrder = Number(item.sort_order);

      if (!Number.isInteger(sortOrder) || sortOrder < 0) {
        throw new Error("INVALID_IMAGE_ORDER");
      }

      const result = await tx.product_images.updateMany({
        where: { id: imageId, product_id: pId },
        data: { sort_order: sortOrder },
      });

      if (result.count !== 1) throw new Error("PRODUCT_IMAGE_NOT_FOUND");
    }
  });

  return { updated: imageOrders.length };
};

export const addProductVariant = async (productId, data) => {
  const pId = parseId(productId);

  const product = await prisma.products.findFirst({
    where: {
      id: pId,
      deleted_at: null,
    },
    select: {
      id: true,
    },
  });

  if (!product) {
    throw new Error("PRODUCT_NOT_FOUND");
  }

  const price = Number(data.price);

  if (!Number.isFinite(price) || price < 0) {
    throw new Error("INVALID_VARIANT_PRICE");
  }

  const salePrice =
    data.sale_price === null ||
    data.sale_price === undefined ||
    data.sale_price === ""
      ? null
      : Number(data.sale_price);

  if (
    salePrice !== null &&
    (!Number.isFinite(salePrice) || salePrice < 0)
  ) {
    throw new Error("INVALID_VARIANT_SALE_PRICE");
  }

  if (salePrice !== null && salePrice > price) {
    throw new Error("SALE_PRICE_CANNOT_EXCEED_REGULAR_PRICE");
  }

  const normalizedData = {
    ...data,
    price,
    sale_price: salePrice,
  };

  const variant = normalizeVariant(normalizedData, 1);
  const { inventory, ...variantData } = variant;

  const created = await prisma.product_variants.create({
    data: {
      product_id: pId,
      ...variantData,
      inventory: {
        create: inventory,
      },
    },
    include: {
      inventory: true,
    },
  });

  return serialize(created);
};

export const updateProductVariant = async (productId, variantId, data) => {
  const pId = parseId(productId);
  const vId = parseId(variantId, "INVALID_VARIANT_ID");

  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("INVALID_VARIANT_DATA");
  }

  return prisma.$transaction(async (tx) => {
    // Lock all variants belonging to this product.
    // This serializes simultaneous default variant changes.
    await tx.$queryRaw`
      SELECT id
      FROM product_variants
      WHERE product_id = ${pId}
      FOR UPDATE
    `;

    const existing = await tx.product_variants.findFirst({
      where: {
        id: vId,
        product_id: pId,
      },
      include: {
        inventory: true,
      },
    });

    if (!existing) {
      throw new Error("PRODUCT_VARIANT_NOT_FOUND");
    }

    const updateData = {};

    const stringFields = [
      "sku",
      "variant_name",
      "option1_name",
      "option1_value",
      "option2_name",
      "option2_value",
      "option3_name",
      "option3_value",
      "barcode",
    ];

    for (const field of stringFields) {
      if (data[field] !== undefined) {
        const value =
          data[field] === null || data[field] === ""
            ? null
            : String(data[field]).trim();

        if (field === "sku" && !value) {
          throw new Error("VARIANT_SKU_REQUIRED");
        }

        updateData[field] = value;
      }
    }

    if (data.variant_name !== undefined && !updateData.variant_name) {
      updateData.variant_name = "Default";
    }

    if (data.price !== undefined) {
      const price = Number(data.price);

      if (!Number.isFinite(price) || price < 0) {
        throw new Error("INVALID_VARIANT_PRICE");
      }

      updateData.price = price;
    }

    for (const field of ["sale_price", "cost_price", "weight_grams"]) {
      if (data[field] !== undefined) {
        const value =
          data[field] === null || data[field] === ""
            ? null
            : Number(data[field]);

        if (value !== null && (!Number.isFinite(value) || value < 0)) {
          if (field === "sale_price") {
            throw new Error("INVALID_VARIANT_SALE_PRICE");
          }

          if (field === "cost_price") {
            throw new Error("INVALID_VARIANT_COST_PRICE");
          }

          throw new Error("INVALID_VARIANT_WEIGHT");
        }

        updateData[field] = value;
      }
    }

    const effectivePrice =
      updateData.price !== undefined
        ? updateData.price
        : Number(existing.price);

    const effectiveSalePrice =
      updateData.sale_price !== undefined
        ? updateData.sale_price
        : existing.sale_price === null
          ? null
          : Number(existing.sale_price);

    if (
      effectiveSalePrice !== null &&
      effectiveSalePrice > effectivePrice
    ) {
      throw new Error("SALE_PRICE_CANNOT_EXCEED_REGULAR_PRICE");
    }

    if (data.status !== undefined) {
      if (!VARIANT_STATUSES.includes(data.status)) {
        throw new Error("INVALID_VARIANT_STATUS");
      }

      updateData.status = data.status;
    }

    if (
      data.is_default !== undefined &&
      typeof data.is_default !== "boolean"
    ) {
      throw new Error("INVALID_DEFAULT_VARIANT_VALUE");
    }

    const effectiveStatus = updateData.status || existing.status;
    const currentlyDefault = existing.is_default === true;
    const makingDefault = data.is_default === true;

    if (
      currentlyDefault &&
      effectiveStatus !== "ACTIVE" &&
      !makingDefault
    ) {
      if (effectiveStatus === "ARCHIVED") {
        throw new Error("DEFAULT_VARIANT_CANNOT_BE_ARCHIVED");
      }

      throw new Error("DEFAULT_VARIANT_CANNOT_BE_DISABLED");
    }

    if (makingDefault && effectiveStatus !== "ACTIVE") {
      throw new Error("DEFAULT_VARIANT_MUST_BE_ACTIVE");
    }

    if (
      effectiveStatus === "ARCHIVED" &&
      Number(existing.inventory?.reserved_stock || 0) > 0
    ) {
      throw new Error("VARIANT_HAS_RESERVED_STOCK");
    }

    if (data.is_default === false && currentlyDefault) {
      throw new Error("ONE_DEFAULT_VARIANT_REQUIRED");
    }

    if (makingDefault) {
      await tx.product_variants.updateMany({
        where: {
          product_id: pId,
          id: { not: vId },
          is_default: true,
        },
        data: {
          is_default: false,
        },
      });

      updateData.is_default = true;
    }

    if (Object.keys(updateData).length === 0) {
      throw new Error("NO_UPDATE_FIELDS");
    }

    const updated = await tx.product_variants.update({
      where: { id: vId },
      data: updateData,
      include: { inventory: true },
    });

    return serialize(updated);
  });
};

export const updateVariantInventory = async (
  productId,
  variantId,
  data,
  actorId
) => {
  const pId = parseId(productId);
  const vId = parseId(variantId, "INVALID_VARIANT_ID");

  const direction = data.direction;
  const adjustmentQuantity = Number(data.adjustment_quantity ?? 0);
  const reason = String(data.reason || "").trim();
  const idempotencyKey = data.idempotency_key
    ? String(data.idempotency_key).trim()
    : null;

  if (!["IN", "OUT"].includes(direction)) {
    throw new Error("INVALID_ADJUSTMENT_DIRECTION");
  }

  if (
    !Number.isFinite(adjustmentQuantity) ||
    adjustmentQuantity <= 0 ||
    Math.round(adjustmentQuantity * 1000) !==
      adjustmentQuantity * 1000
  ) {
    throw new Error("INVALID_ADJUSTMENT_QUANTITY");
  }

  if (!reason || reason.length > 500) {
    throw new Error("ADJUSTMENT_REASON_REQUIRED");
  }

  if (idempotencyKey && idempotencyKey.length > 100) {
    throw new Error("INVALID_IDEMPOTENCY_KEY");
  }

  const reorderLevel =
    data.reorder_level === undefined
      ? undefined
      : Number(data.reorder_level);

  if (
    reorderLevel !== undefined &&
    (!Number.isFinite(reorderLevel) ||
      reorderLevel < 0 ||
      Math.round(reorderLevel * 1000) !== reorderLevel * 1000)
  ) {
    throw new Error("INVALID_STOCK_VALUE");
  }

  const actor = actorId
    ? parseId(actorId, "INVALID_USER_ID")
    : null;

  return prisma.$transaction(async (tx) => {
    if (idempotencyKey) {
      const previousMovement = await tx.inventory_movements.findUnique({
        where: { idempotency_key: idempotencyKey },
      });

      if (previousMovement) {
        if (previousMovement.product_variant_id !== vId) {
          throw new Error("IDEMPOTENCY_KEY_ALREADY_USED");
        }

        return {
          duplicate: true,
          movement: serialize(previousMovement),
          inventory: serialize(
            await tx.inventory.findUnique({
              where: { product_variant_id: vId },
            })
          ),
        };
      }
    }

    const variant = await tx.product_variants.findFirst({
      where: {
        id: vId,
        product_id: pId,
      },
      select: { id: true },
    });

    if (!variant) {
      throw new Error("PRODUCT_VARIANT_NOT_FOUND");
    }

    // Lock inventory row to prevent concurrent stock adjustments.
    const lockedRows = await tx.$queryRaw`
      SELECT id, product_variant_id, opening_stock,
             available_stock, reserved_stock, reorder_level
      FROM inventory
      WHERE product_variant_id = ${vId}
      FOR UPDATE
    `;

    const current = lockedRows[0];

    if (!current) {
      throw new Error("INVENTORY_NOT_FOUND");
    }

    const currentAvailable = Number(current.available_stock);

    const availableDelta =
      direction === "IN"
        ? adjustmentQuantity
        : -adjustmentQuantity;

    const newAvailable = currentAvailable + availableDelta;

    if (newAvailable < 0) {
      throw new Error("INSUFFICIENT_AVAILABLE_STOCK");
    }

    const movementType =
      direction === "IN" ? "ADJUSTMENT_IN" : "ADJUSTMENT_OUT";

    const updatedInventory = await tx.inventory.update({
      where: { product_variant_id: vId },
      data: {
        available_stock: newAvailable,
        ...(reorderLevel !== undefined
          ? { reorder_level: reorderLevel }
          : {}),
      },
    });

    const movement = await tx.inventory_movements.create({
      data: {
        product_variant_id: vId,
        movement_type: movementType,
        quantity: adjustmentQuantity,
        available_delta: availableDelta,
        reserved_delta: 0,
        reference_type: "MANUAL",
        reason,
        actor_id: actor,
        idempotency_key: idempotencyKey,
      },
    });

    return {
      duplicate: false,
      movement: serialize(movement),
      inventory: serialize(updatedInventory),
    };
  });
};

export const getVariantInventoryMovements = async (
  productId,
  variantId,
  query = {}
) => {
  const pId = parseId(productId);
  const vId = parseId(variantId, "INVALID_VARIANT_ID");

  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(
    100,
    Math.max(1, Number.parseInt(query.limit, 10) || 20)
  );
  const skip = (page - 1) * limit;

  const variant = await prisma.product_variants.findFirst({
    where: {
      id: vId,
      product_id: pId,
    },
    select: { id: true },
  });

  if (!variant) {
    throw new Error("PRODUCT_VARIANT_NOT_FOUND");
  }

  const where = { product_variant_id: vId };

  if (query.movement_type) {
    const allowedTypes = [
      "OPENING",
      "IN",
      "OUT",
      "RESERVE",
      "RELEASE",
      "ADJUSTMENT_IN",
      "ADJUSTMENT_OUT",
      "RETURN_IN",
    ];

    if (!allowedTypes.includes(query.movement_type)) {
      throw new Error("INVALID_MOVEMENT_TYPE");
    }

    where.movement_type = query.movement_type;
  }

  const [total, movements] = await prisma.$transaction([
    prisma.inventory_movements.count({ where }),
    prisma.inventory_movements.findMany({
      where,
      include: {
        users: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
      orderBy: [
        { created_at: "desc" },
        { id: "desc" },
      ],
      skip,
      take: limit,
    }),
  ]);

  return serialize({
    items: movements,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
};


export const getPublicProducts = async (query = {}) => {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(
    100,
    Math.max(1, Number.parseInt(query.limit, 10) || 12)
  );

  const skip = (page - 1) * limit;

  const where = {
    status: "ACTIVE",
    deleted_at: null,

    ...(query.category_id
      ? {
          category_id: parseId(
            query.category_id,
            "INVALID_CATEGORY_ID"
          ),
        }
      : {}),

    ...(query.brand_id
      ? {
          brand_id: parseId(
            query.brand_id,
            "INVALID_BRAND_ID"
          ),
        }
      : {}),

    ...(query.featured === "true"
      ? { is_featured: true }
      : {}),

    ...(query.search
      ? {
          OR: [
            {
              name: {
                contains: String(query.search),
              },
            },
            {
              slug: {
                contains: String(query.search),
              },
            },
          ],
        }
      : {}),
  };

  const [total, products] = await prisma.$transaction([
    prisma.products.count({ where }),

    prisma.products.findMany({
      where,

      select: {
        id: true,
        name: true,
        slug: true,
        short_description: true,
        description: true,
        is_featured: true,

        categories: {
          select: {
            id: true,
            name: true,
            slug: true,
          },
        },

        brands: {
          select: {
            id: true,
            name: true,
            slug: true,
          },
        },

        product_images: {
          orderBy: [
            { sort_order: "asc" },
            { id: "asc" },
          ],
          select: {
            id: true,
            image_url: true,
            alt_text: true,
            sort_order: true,
            is_primary: true,
          },
        },

        product_variants: {
          where: {
            status: "ACTIVE",
          },

          orderBy: [
            { is_default: "desc" },
            { id: "asc" },
          ],

          select: {
            id: true,
            variant_name: true,
            option1_name: true,
            option1_value: true,
            option2_name: true,
            option2_value: true,
            option3_name: true,
            option3_value: true,
            price: true,
            sale_price: true,
            weight_grams: true,
            is_default: true,

            inventory: {
              select: {
                available_stock: true,
              },
            },
          },
        },
      },

      orderBy: {
        created_at: "desc",
      },

      skip,
      take: limit,
    }),
  ]);

  return serialize({
    items: products,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
};

