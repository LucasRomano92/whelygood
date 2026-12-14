
"use client";

import { useState } from "react";
import Link from "next/link";

type Bike = {
  _id: string;
  name: string;
  price: number;
  image: string;
  stock: number;
};

type CartItem = Bike & {
  quantity: number;
};

export default function ShopBikeActions({ bike }: { bike: Bike }) {
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const [message, setMessage] = useState("");

  const stock = Math.max(0, bike.stock ?? 0);

  function addToCart() {
    setMessage("");
    setAdded(false);

    try {
      const cart: CartItem[] = JSON.parse(
        localStorage.getItem("shopCart") || "[]"
      );

      const existing = cart.find(
        (item) => item._id === bike._id
      );

      const currentQuantity = existing?.quantity || 0;

      if (currentQuantity + quantity > stock) {
        setMessage("Not enough stock available.");
        return;
      }

      if (existing) {
        existing.quantity += quantity;
        existing.stock = stock;
        existing.price = bike.price;
      } else {
        cart.push({
          ...bike,
          quantity,
        });
      }

      localStorage.setItem("shopCart", JSON.stringify(cart));

      window.dispatchEvent(new Event("shopCartUpdated"));

      setAdded(true);
      setMessage("Successfully added to your cart!");
    } catch {
      setMessage("Unable to update your cart. Please try again.");
    }
  }

  return (
    <div className="mt-8 space-y-5">

      <p
        className={`text-sm font-medium ${
          stock > 0 ? "text-green-400" : "text-red-400"
        }`}
      >
        {stock > 0 ? `${stock} available` : "Out of stock"}
      </p>

      <div>
        <p className="mb-3 text-sm uppercase tracking-wider text-neutral-400">
          Quantity
        </p>

        <div className="inline-flex items-center rounded-full border border-neutral-700">
          <button
            type="button"
            disabled={quantity <= 1}
            onClick={() => {
              setQuantity((q) => Math.max(1, q - 1));
              setAdded(false);
              setMessage("");
            }}
            className="px-5 py-3 text-xl disabled:opacity-30"
          >
            −
          </button>

          <span className="min-w-10 text-center font-semibold">
            {stock > 0 ? quantity : 0}
          </span>

          <button
            type="button"
            disabled={quantity >= stock}
            onClick={() => {
              setQuantity((q) => Math.min(stock, q + 1));
              setAdded(false);
              setMessage("");
            }}
            className="px-5 py-3 text-xl disabled:opacity-30"
          >
            +
          </button>
        </div>
      </div>

      <button
        type="button"
        disabled={stock === 0}
        onClick={addToCart}
        className="w-full rounded-full bg-[#DDD5C4] px-6 py-4 font-bold uppercase text-black transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
      >
        {stock === 0
          ? "Out of stock"
          : added
          ? "Added to Cart ✓"
          : "Add to Cart"}
      </button>

      {message && (
        <p className={`text-sm ${added ? "text-green-400" : "text-red-400"}`}>
          {message}
        </p>
      )}

      <Link
        href="/shop/cart"
        className="block w-full rounded-full border border-neutral-600 px-6 py-4 text-center font-semibold uppercase transition hover:bg-neutral-900"
      >
        View Cart
      </Link>

      <div className="space-y-3 rounded-2xl border border-neutral-800 p-5">

        <p className="text-xs uppercase tracking-widest text-neutral-400">
          Delivery options
        </p>

        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-semibold">Local Pickup</p>
            <p className="text-sm text-neutral-400">
              Fully assembled and ready to ride.
            </p>
          </div>
          <span className="text-sm font-semibold text-green-400">
            FREE
          </span>
        </div>

        <div className="border-t border-neutral-800" />

        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-semibold">Delivery in a Box</p>
            <p className="text-sm text-neutral-400">
              Delivered to your door. Assembly required.
            </p>
          </div>
          <span className="text-sm font-semibold text-green-400">
            FREE
          </span>
        </div>

      </div>
    </div>
  );
}
