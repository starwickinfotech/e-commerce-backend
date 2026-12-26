
import {
  createCategory,
  getAllCategories,
  getCategoryById,
  updateCategory,
  updateCategoryStatus,
  deleteCategory,
} from "./category.service.js";

const handleError = (res, error) => {
  console.error("Category API error:", error);

  const errors = {
    INVALID_CATEGORY_ID: [400, "Invalid category ID"],
    CATEGORY_NAME_REQUIRED: [400, "Category name is required"],
    CATEGORY_NAME_TOO_LONG: [400, "Category name is too long"],
    INVALID_CATEGORY_SLUG: [400, "Invalid category slug"],
    INVALID_CATEGORY_STATUS: [400, "Invalid category status"],
    INVALID_SORT_ORDER: [400, "Sort order must be a non-negative integer"],
    INVALID_PERMISSION_LIST: [400, "Invalid input"],
    PARENT_CATEGORY_NOT_FOUND: [404, "Parent category not found"],
    CATEGORY_NOT_FOUND: [404, "Category not found"],
    CATEGORY_CANNOT_BE_OWN_PARENT: [400, "Category cannot be its own parent"],
    CATEGORY_CIRCULAR_REFERENCE: [400, "Circular category hierarchy is not allowed"],
    CATEGORY_HAS_PRODUCTS: [409, "Cannot delete category with products"],
    CATEGORY_HAS_CHILDREN: [409, "Cannot delete category with subcategories"],
    NO_UPDATE_FIELDS: [400, "No update fields provided"],
  };

  if (error.code === "P2002") {
    return res.status(409).json({
      success: false,
      message: "Category slug already exists",
    });
  }

  const [status, message] = errors[error.message] || [
    500,
    "Internal server error",
  ];

  return res.status(status).json({
    success: false,
    message,
  });
};

export const createCategoryController = async (req, res) => {
  try {
    const data = await createCategory(req.body);

    return res.status(201).json({
      success: true,
      message: "Category created successfully",
      data,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export const getAllCategoriesController = async (req, res) => {
  try {
    const data = await getAllCategories(req.query);

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export const getCategoryByIdController = async (req, res) => {
  try {
    const data = await getCategoryById(req.params.id);

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export const updateCategoryController = async (req, res) => {
  try {
    const data = await updateCategory(
      req.params.id,
      req.body
    );

    return res.status(200).json({
      success: true,
      message: "Category updated successfully",
      data,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export const updateCategoryStatusController = async (req, res) => {
  try {
    const data = await updateCategoryStatus(
      req.params.id,
      req.body.status
    );

    return res.status(200).json({
      success: true,
      message: "Category status updated successfully",
      data,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export const deleteCategoryController = async (req, res) => {
  try {
    const data = await deleteCategory(req.params.id);

    return res.status(200).json({
      success: true,
      message: "Category deleted successfully",
      data,
    });
  } catch (error) {
    return handleError(res, error);
  }
};
