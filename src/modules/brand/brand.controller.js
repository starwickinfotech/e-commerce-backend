
import {
  createBrand,
  getAllBrands,
  getBrandById,
  updateBrand,
  updateBrandStatus,
  deleteBrand,
} from "./brand.service.js";

const handleError = (res, error) => {
  console.error("Brand API error:", error);

  const errors = {
    INVALID_BRAND_ID: [400, "Invalid brand ID"],
    BRAND_NAME_REQUIRED: [400, "Brand name is required"],
    BRAND_NAME_TOO_LONG: [400, "Brand name is too long"],
    INVALID_BRAND_SLUG: [400, "Invalid brand slug"],
    INVALID_BRAND_STATUS: [400, "Invalid brand status"],
    BRAND_NOT_FOUND: [404, "Brand not found"],
    BRAND_HAS_PRODUCTS: [409, "Cannot delete brand with products"],
    NO_UPDATE_FIELDS: [400, "No update fields provided"],
  };

  if (error.code === "P2002") {
    return res.status(409).json({
      success: false,
      message: "Brand slug already exists",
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

export const createBrandController = async (req, res) => {
  try {
    const data = await createBrand(req.body);

    return res.status(201).json({
      success: true,
      message: "Brand created successfully",
      data,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export const getAllBrandsController = async (req, res) => {
  try {
    const data = await getAllBrands(req.query);

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export const getBrandByIdController = async (req, res) => {
  try {
    const data = await getBrandById(req.params.id);

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export const updateBrandController = async (req, res) => {
  try {
    const data = await updateBrand(
      req.params.id,
      req.body
    );

    return res.status(200).json({
      success: true,
      message: "Brand updated successfully",
      data,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export const updateBrandStatusController = async (req, res) => {
  try {
    const data = await updateBrandStatus(
      req.params.id,
      req.body.status
    );

    return res.status(200).json({
      success: true,
      message: "Brand status updated successfully",
      data,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export const deleteBrandController = async (req, res) => {
  try {
    const data = await deleteBrand(req.params.id);

    return res.status(200).json({
      success: true,
      message: "Brand deleted successfully",
      data,
    });
  } catch (error) {
    return handleError(res, error);
  }
};
