
import prisma from "../../config/database.js";

const brandSelect = {
  id: true,
  name: true,
  slug: true,
  description: true,
  logo_url: true,
  status: true,
  created_at: true,
  updated_at: true,
};

const formatBrand = (brand) => ({
  ...brand,
  id: brand.id.toString(),
});

const validateId = (value) => {
  if (!/^[1-9]\d*$/.test(String(value))) {
    throw new Error("INVALID_BRAND_ID");
  }

  return BigInt(value);
};

const normalizeSlug = (value) =>
  value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const validateStatus = (status) => {
  if (!["ACTIVE", "INACTIVE"].includes(status)) {
    throw new Error("INVALID_BRAND_STATUS");
  }
};

export const createBrand = async (payload) => {
  const {
    name,
    slug,
    description,
    logo_url,
    status = "ACTIVE",
  } = payload;

  if (typeof name !== "string" || !name.trim()) {
    throw new Error("BRAND_NAME_REQUIRED");
  }

  if (name.trim().length > 150) {
    throw new Error("BRAND_NAME_TOO_LONG");
  }

  if (slug !== undefined && typeof slug !== "string") {
    throw new Error("INVALID_BRAND_SLUG");
  }

  validateStatus(status);

  const normalizedSlug = normalizeSlug(slug || name);

  if (!normalizedSlug || normalizedSlug.length > 180) {
    throw new Error("INVALID_BRAND_SLUG");
  }

  const brand = await prisma.brands.create({
    data: {
      name: name.trim(),
      slug: normalizedSlug,
      description: description?.trim() || null,
      logo_url: logo_url?.trim() || null,
      status,
    },
    select: brandSelect,
  });

  return formatBrand(brand);
};

export const getAllBrands = async ({
  page = 1,
  limit = 20,
  search = "",
  status,
} = {}) => {
  const currentPage = Math.max(1, Number(page) || 1);
  const pageSize = Math.min(
    100,
    Math.max(1, Number(limit) || 20)
  );

  if (status !== undefined) {
    validateStatus(status);
  }

  const where = {};

  if (status) {
    where.status = status;
  }

  if (search.trim()) {
    where.OR = [
      { name: { contains: search.trim() } },
      { slug: { contains: search.trim() } },
    ];
  }

  const [brands, total] = await prisma.$transaction([
    prisma.brands.findMany({
      where,
      select: brandSelect,
      orderBy: { name: "asc" },
      skip: (currentPage - 1) * pageSize,
      take: pageSize,
    }),
    prisma.brands.count({ where }),
  ]);

  return {
    brands: brands.map(formatBrand),
    pagination: {
      page: currentPage,
      limit: pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    },
  };
};

export const getBrandById = async (brandId) => {
  const id = validateId(brandId);

  const brand = await prisma.brands.findUnique({
    where: { id },
    select: {
      ...brandSelect,
      _count: {
        select: { products: true },
      },
    },
  });

  if (!brand) {
    throw new Error("BRAND_NOT_FOUND");
  }

  return {
    ...formatBrand(brand),
    product_count: brand._count.products,
  };
};

export const updateBrand = async (brandId, payload) => {
  const id = validateId(brandId);

  if (Object.keys(payload).length === 0) {
    throw new Error("NO_UPDATE_FIELDS");
  }

  const existing = await prisma.brands.findUnique({
    where: { id },
    select: { id: true },
  });

  if (!existing) {
    throw new Error("BRAND_NOT_FOUND");
  }

  const data = {};

  if (payload.name !== undefined) {
    if (
      typeof payload.name !== "string" ||
      !payload.name.trim()
    ) {
      throw new Error("BRAND_NAME_REQUIRED");
    }

    if (payload.name.trim().length > 150) {
      throw new Error("BRAND_NAME_TOO_LONG");
    }

    data.name = payload.name.trim();
  }

  if (payload.slug !== undefined) {
    if (typeof payload.slug !== "string") {
      throw new Error("INVALID_BRAND_SLUG");
    }

    const normalizedSlug = normalizeSlug(payload.slug);

    if (!normalizedSlug || normalizedSlug.length > 180) {
      throw new Error("INVALID_BRAND_SLUG");
    }

    data.slug = normalizedSlug;
  }

  if (payload.description !== undefined) {
    data.description = payload.description?.trim() || null;
  }

  if (payload.logo_url !== undefined) {
    data.logo_url = payload.logo_url?.trim() || null;
  }

  if (payload.status !== undefined) {
    validateStatus(payload.status);
    data.status = payload.status;
  }

  const brand = await prisma.brands.update({
    where: { id },
    data,
    select: brandSelect,
  });

  return formatBrand(brand);
};

export const updateBrandStatus = async (brandId, status) => {
  const id = validateId(brandId);

  validateStatus(status);

  const existing = await prisma.brands.findUnique({
    where: { id },
    select: { id: true },
  });

  if (!existing) {
    throw new Error("BRAND_NOT_FOUND");
  }

  const brand = await prisma.brands.update({
    where: { id },
    data: { status },
    select: brandSelect,
  });

  return formatBrand(brand);
};

export const deleteBrand = async (brandId) => {
  const id = validateId(brandId);

  return prisma.$transaction(async (tx) => {
    const brand = await tx.brands.findUnique({
      where: { id },
      include: {
        _count: {
          select: { products: true },
        },
      },
    });

    if (!brand) {
      throw new Error("BRAND_NOT_FOUND");
    }

    if (brand._count.products > 0) {
      throw new Error("BRAND_HAS_PRODUCTS");
    }

    await tx.brands.delete({
      where: { id },
    });

    return { id: id.toString() };
  });
};
