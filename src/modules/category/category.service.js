
import prisma from "../../config/database.js";

const categorySelect = {
  id: true,
  parent_id: true,
  name: true,
  slug: true,
  description: true,
  image_url: true,
  sort_order: true,
  status: true,
  created_at: true,
  updated_at: true,
};

const formatCategory = (category) => ({
  ...category,
  id: category.id.toString(),
  parent_id: category.parent_id?.toString() ?? null,
});

const validateId = (value) => {
  if (!/^[1-9]\d*$/.test(String(value))) {
    throw new Error("INVALID_CATEGORY_ID");
  }

  return BigInt(value);
};

const normalizeSlug = (slug) =>
  slug
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const validateCategoryInput = ({
  name,
  slug,
  status,
  sort_order,
}) => {
  if (typeof name !== "string" || !name.trim()) {
    throw new Error("CATEGORY_NAME_REQUIRED");
  }

  if (name.trim().length > 150) {
    throw new Error("CATEGORY_NAME_TOO_LONG");
  }

  if (
    slug !== undefined &&
    (typeof slug !== "string" || !slug.trim())
  ) {
    throw new Error("INVALID_CATEGORY_SLUG");
  }

  if (
    status !== undefined &&
    !["ACTIVE", "INACTIVE"].includes(status)
  ) {
    throw new Error("INVALID_CATEGORY_STATUS");
  }

  if (
    sort_order !== undefined &&
    (!Number.isInteger(sort_order) || sort_order < 0)
  ) {
    throw new Error("INVALID_SORT_ORDER");
  }
};

const checkParent = async (tx, parentId, currentId = null) => {
  if (parentId === undefined || parentId === null) {
    return null;
  }

  const id = validateId(parentId);

  if (currentId && id === currentId) {
    throw new Error("CATEGORY_CANNOT_BE_OWN_PARENT");
  }

  const parent = await tx.categories.findUnique({
    where: { id },
    select: { id: true },
  });

  if (!parent) {
    throw new Error("PARENT_CATEGORY_NOT_FOUND");
  }

  // Prevent assigning a descendant as the parent.
  if (currentId) {
    let nextParentId = id;

    while (nextParentId !== null) {
      if (nextParentId === currentId) {
        throw new Error("CATEGORY_CIRCULAR_REFERENCE");
      }

      const ancestor = await tx.categories.findUnique({
        where: { id: nextParentId },
        select: { parent_id: true },
      });

      nextParentId = ancestor?.parent_id ?? null;
    }
  }

  return id;
};

export const createCategory = async (payload) => {
  validateCategoryInput(payload);

  const {
    name,
    slug,
    parent_id,
    description,
    image_url,
    sort_order = 0,
    status = "ACTIVE",
  } = payload;

  const normalizedName = name.trim();
  const normalizedSlug = normalizeSlug(
    slug || normalizedName
  );

  if (!normalizedSlug || normalizedSlug.length > 180) {
    throw new Error("INVALID_CATEGORY_SLUG");
  }

  return prisma.$transaction(async (tx) => {
    const parentId = await checkParent(tx, parent_id);

    const category = await tx.categories.create({
      data: {
        name: normalizedName,
        slug: normalizedSlug,
        parent_id: parentId,
        description: description?.trim() || null,
        image_url: image_url?.trim() || null,
        sort_order,
        status,
      },
      select: categorySelect,
    });

    return formatCategory(category);
  });
};

export const getAllCategories = async ({
  page = 1,
  limit = 20,
  search = "",
  status,
  parent_id,
} = {}) => {
  const currentPage = Math.max(1, Number(page) || 1);
  const pageSize = Math.min(
    100,
    Math.max(1, Number(limit) || 20)
  );

  if (
    status !== undefined &&
    !["ACTIVE", "INACTIVE"].includes(status)
  ) {
    throw new Error("INVALID_CATEGORY_STATUS");
  }

  const where = {};

  if (status) where.status = status;

  if (search.trim()) {
    where.OR = [
      { name: { contains: search.trim() } },
      { slug: { contains: search.trim() } },
    ];
  }

  if (parent_id === "null") {
    where.parent_id = null;
  } else if (parent_id !== undefined) {
    where.parent_id = validateId(parent_id);
  }

  const [categories, total] = await prisma.$transaction([
    prisma.categories.findMany({
      where,
      select: categorySelect,
      orderBy: [
        { sort_order: "asc" },
        { name: "asc" },
      ],
      skip: (currentPage - 1) * pageSize,
      take: pageSize,
    }),
    prisma.categories.count({ where }),
  ]);

  return {
    categories: categories.map(formatCategory),
    pagination: {
      page: currentPage,
      limit: pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    },
  };
};

export const getCategoryById = async (categoryId) => {
  const id = validateId(categoryId);

  const category = await prisma.categories.findUnique({
    where: { id },
    select: {
      ...categorySelect,
      categories: {
        select: {
          id: true,
          name: true,
          slug: true,
          status: true,
        },
      },
      other_categories: {
        select: {
          id: true,
          name: true,
          slug: true,
          status: true,
        },
        orderBy: { sort_order: "asc" },
      },
      _count: {
        select: { products: true },
      },
    },
  });

  if (!category) {
    throw new Error("CATEGORY_NOT_FOUND");
  }

  return {
    ...formatCategory(category),
    parent: category.categories
      ? {
          ...category.categories,
          id: category.categories.id.toString(),
        }
      : null,
    children: category.other_categories.map((item) => ({
      ...item,
      id: item.id.toString(),
    })),
    product_count: category._count.products,
    categories: undefined,
    other_categories: undefined,
    _count: undefined,
  };
};

export const updateCategory = async (categoryId, payload) => {
  const id = validateId(categoryId);

  if (Object.keys(payload).length === 0) {
    throw new Error("NO_UPDATE_FIELDS");
  }

  if (payload.name !== undefined) {
    if (
      typeof payload.name !== "string" ||
      !payload.name.trim()
    ) {
      throw new Error("CATEGORY_NAME_REQUIRED");
    }

    if (payload.name.trim().length > 150) {
      throw new Error("CATEGORY_NAME_TOO_LONG");
    }
  }

  if (payload.slug !== undefined) {
    if (
      typeof payload.slug !== "string" ||
      !normalizeSlug(payload.slug)
    ) {
      throw new Error("INVALID_CATEGORY_SLUG");
    }
  }

  if (
    payload.status !== undefined &&
    !["ACTIVE", "INACTIVE"].includes(payload.status)
  ) {
    throw new Error("INVALID_CATEGORY_STATUS");
  }

  if (
    payload.sort_order !== undefined &&
    (!Number.isInteger(payload.sort_order) ||
      payload.sort_order < 0)
  ) {
    throw new Error("INVALID_SORT_ORDER");
  }

  return prisma.$transaction(async (tx) => {
    const existing = await tx.categories.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!existing) {
      throw new Error("CATEGORY_NOT_FOUND");
    }

    let parentId;

    if (Object.hasOwn(payload, "parent_id")) {
      parentId = await checkParent(
        tx,
        payload.parent_id,
        id
      );
    }

    const data = {};

    if (payload.name !== undefined) {
      data.name = payload.name.trim();
    }

    if (payload.slug !== undefined) {
      data.slug = normalizeSlug(payload.slug);
    } else if (payload.name !== undefined) {
      // Keep the existing slug when the name changes.
      // Slug changes are explicit to avoid breaking URLs.
    }

    if (Object.hasOwn(payload, "parent_id")) {
      data.parent_id = parentId;
    }

    if (payload.description !== undefined) {
      data.description = payload.description?.trim() || null;
    }

    if (payload.image_url !== undefined) {
      data.image_url = payload.image_url?.trim() || null;
    }

    if (payload.sort_order !== undefined) {
      data.sort_order = payload.sort_order;
    }

    if (payload.status !== undefined) {
      data.status = payload.status;
    }

    const updated = await tx.categories.update({
      where: { id },
      data,
      select: categorySelect,
    });

    return formatCategory(updated);
  });
};

export const updateCategoryStatus = async (
  categoryId,
  status
) => {
  const id = validateId(categoryId);

  if (!["ACTIVE", "INACTIVE"].includes(status)) {
    throw new Error("INVALID_CATEGORY_STATUS");
  }

  const existing = await prisma.categories.findUnique({
    where: { id },
    select: { id: true },
  });

  if (!existing) {
    throw new Error("CATEGORY_NOT_FOUND");
  }

  const updated = await prisma.categories.update({
    where: { id },
    data: { status },
    select: categorySelect,
  });

  return formatCategory(updated);
};

export const deleteCategory = async (categoryId) => {
  const id = validateId(categoryId);

  return prisma.$transaction(async (tx) => {
    const category = await tx.categories.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            products: true,
            other_categories: true,
          },
        },
      },
    });

    if (!category) {
      throw new Error("CATEGORY_NOT_FOUND");
    }

    if (category._count.products > 0) {
      throw new Error("CATEGORY_HAS_PRODUCTS");
    }

    if (category._count.other_categories > 0) {
      throw new Error("CATEGORY_HAS_CHILDREN");
    }

    await tx.categories.delete({
      where: { id },
    });

    return { id: id.toString() };
  });
};
