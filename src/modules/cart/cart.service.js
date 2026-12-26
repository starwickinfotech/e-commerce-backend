
// import prisma from "../../config/prisma.js";
import prisma from "../../config/database.js";

const cartInclude = {
  cart_items: {
    include: {
      product_variants: {
        include: {
          products: {
            include: {
              brands: true,
              categories: true,
              product_images: {
                orderBy: { sort_order: "asc" },
              },
            },
          },
          inventory: true,
        },
      },
    },
    orderBy: {
      created_at: "asc",
    },
  },
};

const getCartOrCreate = async (userId, tx = prisma) => {
  const id = BigInt(userId);

  let cart = await tx.carts.findFirst({
    where: { user_id: id },
    orderBy: { updated_at: "desc" },
  });

  if (!cart) {
    cart = await tx.carts.create({
      data: {
        user_id: id,
        currency: "INR",
      },
    });
  }

  return cart;
};

const validateVariant = async (variantId, tx = prisma) => {
  const variant = await tx.product_variants.findFirst({
    where: {
      id: BigInt(variantId),
      status: "ACTIVE",
      products: {
        status: "ACTIVE",
        deleted_at: null,
      },
    },
    include: {
      inventory: true,
      products: true,
    },
  });

  if (!variant) {
    throw new Error("Product variant is unavailable");
  }

  return variant;
};

export const getCart = async (userId) => {
  const cart = await getCartOrCreate(userId);

  const result = await prisma.carts.findUnique({
    where: { id: cart.id },
    include: cartInclude,
  });

  return result;
};

export const addCartItem = async (
  userId,
  productVariantId,
  quantity
) => {
  return prisma.$transaction(async (tx) => {
    const variant = await validateVariant(
      productVariantId,
      tx
    );

    const cart = await getCartOrCreate(userId, tx);

    const existingItem = await tx.cart_items.findUnique({
      where: {
        cart_id_product_variant_id: {
          cart_id: cart.id,
          product_variant_id: BigInt(productVariantId),
        },
      },
    });

    const newQuantity =
      Number(existingItem?.quantity || 0) + quantity;

    const availableStock = Number(
      variant.inventory?.available_stock || 0
    );

    if (newQuantity > availableStock) {
      throw new Error(
        `Only ${availableStock} items available in stock`
      );
    }

    if (existingItem) {
      await tx.cart_items.update({
        where: { id: existingItem.id },
        data: { quantity: newQuantity },
      });
    } else {
      await tx.cart_items.create({
        data: {
          cart_id: cart.id,
          product_variant_id: BigInt(productVariantId),
          quantity: newQuantity,
        },
      });
    }

    await tx.carts.update({
      where: { id: cart.id },
      data: { updated_at: new Date() },
    });

    return tx.carts.findUnique({
      where: { id: cart.id },
      include: cartInclude,
    });
  });
};

export const updateCartItem = async (
  userId,
  itemId,
  quantity
) => {
  return prisma.$transaction(async (tx) => {
    const cart = await getCartOrCreate(userId, tx);

    const item = await tx.cart_items.findFirst({
      where: {
        id: BigInt(itemId),
        cart_id: cart.id,
      },
    });

    if (!item) {
      throw new Error("Cart item not found");
    }

    const variant = await validateVariant(
      item.product_variant_id,
      tx
    );

    const availableStock = Number(
      variant.inventory?.available_stock || 0
    );

    if (quantity > availableStock) {
      throw new Error(
        `Only ${availableStock} items available in stock`
      );
    }

    await tx.cart_items.update({
      where: { id: item.id },
      data: { quantity },
    });

    await tx.carts.update({
      where: { id: cart.id },
      data: { updated_at: new Date() },
    });

    return tx.carts.findUnique({
      where: { id: cart.id },
      include: cartInclude,
    });
  });
};

export const removeCartItem = async (userId, itemId) => {
  const cart = await getCartOrCreate(userId);

  const item = await prisma.cart_items.findFirst({
    where: {
      id: BigInt(itemId),
      cart_id: cart.id,
    },
  });

  if (!item) {
    throw new Error("Cart item not found");
  }

  await prisma.cart_items.delete({
    where: { id: item.id },
  });

  return getCart(userId);
};

export const clearCart = async (userId) => {
  const cart = await getCartOrCreate(userId);

  await prisma.cart_items.deleteMany({
    where: { cart_id: cart.id },
  });

  return getCart(userId);
};
