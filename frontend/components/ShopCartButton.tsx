
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

export default function ShopCartButton() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    function updateCount() {
      try {
        const cart = JSON.parse(
          localStorage.getItem("shopCart") || "[]"
        );

        const total = cart.reduce(
          (sum: number, item: { quantity: number }) =>
            sum + item.quantity,
          0
        );

        setCount(total);
      } catch {
        setCount(0);
      }
    }

    updateCount();

    window.addEventListener("shopCartUpdated", updateCount);
    window.addEventListener("storage", updateCount);

    return () => {
      window.removeEventListener("shopCartUpdated", updateCount);
      window.removeEventListener("storage", updateCount);
    };
  }, []);

  return (
    <Link
      href="/shop/cart"
      className="inline-flex items-center justify-center gap-2 rounded-full bg-[#1F2933] px-6 py-3 font-semibold text-white transition hover:bg-[#374151]"
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="9" cy="21" r="1" />
        <circle cx="20" cy="21" r="1" />
        <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
      </svg>

      View Cart

      <span className="flex h-7 min-w-7 items-center justify-center rounded-full bg-[#DDD5C4] px-2 text-sm font-bold text-[#1F2933]">
        {count}
      </span>
    </Link>
  );
}
