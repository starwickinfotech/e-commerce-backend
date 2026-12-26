
import {
    createProduct,
    getAllProducts,
    getProductById,
    updateProduct,
    updateProductStatus,
    deleteProduct,
    getPublicProducts,
    addProductImages,
    setPrimaryProductImage,
    deleteProductImage,
    updateProductImageOrder,
    addProductVariant,
    updateProductVariant,
    updateVariantInventory,
    getVariantInventoryMovements
} from "./product.service.js";

const handleError = (res, error) => {
    console.error("Product API error:", error);

    const errors = {
        INVALID_PRODUCT_ID: [400, "Invalid product ID"],
        INVALID_CATEGORY_ID: [400, "Invalid category ID"],
        INVALID_BRAND_ID: [400, "Invalid brand ID"],
        INVALID_USER_ID: [400, "Invalid user ID"],
        INVALID_PRODUCT_IMAGE_ID: [400, "Invalid product image ID"],
        INVALID_VARIANT_ID: [400, "Invalid variant ID"],

        PRODUCT_NAME_REQUIRED: [400, "Product name is required"],
        PRODUCT_NAME_TOO_LONG: [400, "Product name is too long"],
        INVALID_PRODUCT_SLUG: [400, "Invalid product slug"],
        PRODUCT_SLUG_EXISTS: [409, "Product slug already exists"],
        INVALID_PRODUCT_STATUS: [400, "Invalid product status"],
        INVALID_TAX_RATE: [400, "Tax rate must be between 0 and 100"],
        INVALID_FEATURED_VALUE: [400, "Invalid featured value"],

        PRODUCT_CATEGORY_REQUIRED: [400, "Product category is required"],
        PRODUCT_CATEGORY_NOT_FOUND: [404, "Active category not found"],
        PRODUCT_BRAND_NOT_FOUND: [404, "Active brand not found"],
        PRODUCT_NOT_FOUND: [404, "Product not found"],

        PRODUCT_VARIANT_REQUIRED: [400, "At least one product variant is required"],
        INVALID_VARIANT_DATA: [400, "Invalid variant data"],
        VARIANT_SKU_REQUIRED: [400, "Variant SKU is required"],
        INVALID_VARIANT_PRICE: [400, "Invalid variant price"],
        INVALID_VARIANT_SALE_PRICE: [400, "Invalid variant sale price"],
        INVALID_VARIANT_COST_PRICE: [400, "Invalid variant cost price"],
        INVALID_VARIANT_STOCK: [400, "Stock and reorder level must be non-negative integers"],
        INVALID_VARIANT_STATUS: [400, "Invalid variant status"],
        DUPLICATE_VARIANT_SKU: [409, "Duplicate SKU in product variants"],
        DUPLICATE_VARIANT_BARCODE: [409, "Duplicate barcode in product variants"],
        ONE_DEFAULT_VARIANT_REQUIRED: [400, "Exactly one default variant is required"],
        PRODUCT_VARIANT_NOT_FOUND: [404, "Product variant not found"],
        INVALID_DEFAULT_VARIANT_VALUE: [400, "Invalid default variant value"],

        SALE_PRICE_CANNOT_EXCEED_REGULAR_PRICE: [
            400,
            "Sale price cannot exceed regular price",
        ],
        INVALID_VARIANT_WEIGHT: [
            400,
            "Variant weight must be a non-negative number",
        ],
        DEFAULT_VARIANT_MUST_BE_ACTIVE: [
            400,
            "Default variant must be active",
        ],
        DEFAULT_VARIANT_CANNOT_BE_DISABLED: [
            400,
            "Default variant cannot be disabled",
        ],
        DEFAULT_VARIANT_CANNOT_BE_ARCHIVED: [
            400,
            "Default variant cannot be archived. Set another variant as default first",
        ],
        VARIANT_HAS_RESERVED_STOCK: [
            409,
            "Variant cannot be archived while reserved stock exists",
        ],

        PRODUCT_IMAGES_REQUIRED: [400, "Please select at least one product image"],
        INVALID_IMAGE_ORDER: [400, "Invalid product image order"],
        PRODUCT_IMAGE_NOT_FOUND: [404, "Product image not found"],
        INVALID_PRODUCT_IMAGE_TYPE: [400, "Only JPG, PNG, WEBP and GIF images are allowed"],

        INVENTORY_NOT_FOUND: [404, "Inventory record not found"],
        INVALID_STOCK_VALUE: [400, "Stock values must be non-negative integers"],
        NO_UPDATE_FIELDS: [400, "No update fields provided"],

        INVALID_ADJUSTMENT_DIRECTION: [
            400,
            "Direction must be IN or OUT",
        ],
        INVALID_ADJUSTMENT_QUANTITY: [
            400,
            "Adjustment quantity must be greater than zero with maximum 3 decimal places",
        ],
        ADJUSTMENT_REASON_REQUIRED: [
            400,
            "Adjustment reason is required and must not exceed 500 characters",
        ],
        INVALID_IDEMPOTENCY_KEY: [
            400,
            "Idempotency key cannot exceed 100 characters",
        ],
        IDEMPOTENCY_KEY_ALREADY_USED: [
            409,
            "This idempotency key was already used for another variant",
        ],
        INSUFFICIENT_AVAILABLE_STOCK: [
            409,
            "Insufficient available stock for this adjustment",
        ],
        INVALID_MOVEMENT_TYPE: [
            400,
            "Invalid inventory movement type",
        ],
    };

    if (error.code === "P2002") {
        const target = error.meta?.target || [];
        const targetText = Array.isArray(target)
            ? target.join(" ")
            : String(target);

        let message = "A product field already exists";

        if (targetText.includes("slug")) {
            message = "Product slug already exists";
        } else if (targetText.includes("sku")) {
            message = "SKU already exists";
        } else if (targetText.includes("barcode")) {
            message = "Barcode already exists";
        }

        return res.status(409).json({
            success: false,
            message,
        });
    }

    if (error.code === "P2003") {
        return res.status(400).json({
            success: false,
            message: "Invalid related record",
        });
    }

    if (error.code === "P2025") {
        return res.status(404).json({
            success: false,
            message: "Requested record not found",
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

export const createProductController = async (req, res) => {
    try {
        const data = await createProduct(req.body, req.user?.id);

        return res.status(201).json({
            success: true,
            message: "Product created successfully",
            data,
        });
    } catch (error) {
        return handleError(res, error);
    }
};

export const getAllProductsController = async (req, res) => {
    try {
        const data = await getAllProducts(req.query);

        return res.status(200).json({
            success: true,
            data,
        });
    } catch (error) {
        return handleError(res, error);
    }
};

export const getProductByIdController = async (req, res) => {
    try {
        const data = await getProductById(req.params.id);

        return res.status(200).json({
            success: true,
            data,
        });
    } catch (error) {
        return handleError(res, error);
    }
};

export const updateProductController = async (req, res) => {
    try {
        const data = await updateProduct(
            req.params.id,
            req.body,
            req.user?.id
        );

        return res.status(200).json({
            success: true,
            message: "Product updated successfully",
            data,
        });
    } catch (error) {
        return handleError(res, error);
    }
};

export const updateProductStatusController = async (req, res) => {
    try {
        const data = await updateProductStatus(
            req.params.id,
            req.body.status
        );

        return res.status(200).json({
            success: true,
            message: "Product status updated successfully",
            data,
        });
    } catch (error) {
        return handleError(res, error);
    }
};

export const deleteProductController = async (req, res) => {
    try {
        const data = await deleteProduct(req.params.id);

        return res.status(200).json({
            success: true,
            message: "Product archived successfully",
            data,
        });
    } catch (error) {
        return handleError(res, error);
    }
};

export const addProductImagesController = async (req, res) => {
    try {
        const data = await addProductImages(
            req.params.id,
            req.files,
            req.body
        );

        return res.status(201).json({
            success: true,
            message: "Product images uploaded successfully",
            data,
        });
    } catch (error) {
        return handleError(res, error);
    }
};

export const setPrimaryProductImageController = async (req, res) => {
    try {
        const data = await setPrimaryProductImage(
            req.params.id,
            req.params.imageId
        );

        return res.status(200).json({
            success: true,
            message: "Primary product image updated successfully",
            data,
        });
    } catch (error) {
        return handleError(res, error);
    }
};

export const deleteProductImageController = async (req, res) => {
    try {
        const data = await deleteProductImage(
            req.params.id,
            req.params.imageId
        );

        return res.status(200).json({
            success: true,
            message: "Product image deleted successfully",
            data,
        });
    } catch (error) {
        return handleError(res, error);
    }
};

export const updateProductImageOrderController = async (req, res) => {
    try {
        const data = await updateProductImageOrder(
            req.params.id,
            req.body?.images
        );

        return res.status(200).json({
            success: true,
            message: "Product image order updated successfully",
            data,
        });
    } catch (error) {
        return handleError(res, error);
    }
};

export const addProductVariantController = async (req, res) => {
    try {
        const data = await addProductVariant(req.params.id, req.body);

        return res.status(201).json({
            success: true,
            message: "Product variant added successfully",
            data,
        });
    } catch (error) {
        return handleError(res, error);
    }
};

export const updateProductVariantController = async (req, res) => {
    try {
        const data = await updateProductVariant(
            req.params.id,
            req.params.variantId,
            req.body
        );

        return res.status(200).json({
            success: true,
            message: "Product variant updated successfully",
            data,
        });
    } catch (error) {
        return handleError(res, error);
    }
};

export const updateVariantInventoryController = async (req, res) => {
    try {
        const data = await updateVariantInventory(
            req.params.id,
            req.params.variantId,
            req.body || {},
            req.user?.id
        );

        return res.status(200).json({
            success: true,
            message: data.duplicate
                ? "Inventory adjustment was already processed"
                : "Inventory adjusted successfully",
            data,
        });
    } catch (error) {
        return handleError(res, error);
    }
};

export const getVariantInventoryMovementsController = async (
    req,
    res
) => {
    try {
        const data = await getVariantInventoryMovements(
            req.params.id,
            req.params.variantId,
            req.query
        );

        return res.status(200).json({
            success: true,
            data,
        });
    } catch (error) {
        return handleError(res, error);
    }
};


export const getPublicProductsController = async (req, res) => {
    try {
        const data = await getPublicProducts(req.query);

        return res.status(200).json({
            success: true,
            data,
        });
    } catch (error) {
        return handleError(res, error);
    }
};

