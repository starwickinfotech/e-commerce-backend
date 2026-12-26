
import {
  getCart,
  addCartItem,
  updateCartItem,
  removeCartItem,
  clearCart,
} from "./cart.service.js";

const handleError = (res, error) => {
  const message = error.message || "Something went wrong";

  const statusCode =
    message === "Cart item not found" ? 404 :
    message === "Product variant is unavailable" ? 404 :
    message.includes("available in stock") ? 400 :
    500;

  return res.status(statusCode).json({
    success: false,
    message,
  });
};

export const getCartController = async (req, res) => {
  try {
    const cart = await getCart(req.user.id);

    return res.status(200).json({
      success: true,
      message: "Cart fetched successfully",
      data: cart,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export const addCartItemController = async (req, res) => {
  try {
    const { product_variant_id, quantity = 1 } = req.body;

    if (
      !product_variant_id ||
      !Number.isInteger(Number(quantity)) ||
      Number(quantity) <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid product_variant_id and quantity are required",
      });
    }

    const cart = await addCartItem(
      req.user.id,
      product_variant_id,
      Number(quantity)
    );

    return res.status(201).json({
      success: true,
      message: "Product added to cart successfully",
      data: cart,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export const updateCartItemController = async (req, res) => {
  try {
    const { quantity } = req.body;

    if (
      !Number.isInteger(Number(quantity)) ||
      Number(quantity) <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid quantity is required",
      });
    }

    const cart = await updateCartItem(
      req.user.id,
      req.params.id,
      Number(quantity)
    );

    return res.status(200).json({
      success: true,
      message: "Cart quantity updated successfully",
      data: cart,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export const removeCartItemController = async (req, res) => {
  try {
    const cart = await removeCartItem(
      req.user.id,
      req.params.id
    );

    return res.status(200).json({
      success: true,
      message: "Cart item removed successfully",
      data: cart,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export const clearCartController = async (req, res) => {
  try {
    const cart = await clearCart(req.user.id);

    return res.status(200).json({
      success: true,
      message: "Cart cleared successfully",
      data: cart,
    });
  } catch (error) {
    return handleError(res, error);
  }
};
