
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type CartItem = {
  _id: string;
  name: string;
  price: number;
  image: string;
  stock: number;
  quantity: number;
};

export default function ShopCartPage() {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [processing, setProcessing] = useState(false);
const [error, setError] = useState("");

  const [deliveryMethod, setDeliveryMethod] = useState<
    "pickup" | "shipping"
  >("pickup");

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [suburb, setSuburb] = useState("");
  const [postcode, setPostcode] = useState("");
  const [state, setState] = useState("NSW");

  useEffect(() => {
    try {
      const savedCart = JSON.parse(
        localStorage.getItem("shopCart") || "[]"
      );

      if (Array.isArray(savedCart)) {
        setCart(savedCart);
      }
    } catch (error) {
      console.error("Unable to load cart:", error);
    } finally {
      setLoaded(true);
    }
  }, []);

  function updateCart(newCart: CartItem[]) {
    setCart(newCart);

    localStorage.setItem(
      "shopCart",
      JSON.stringify(newCart)
    );

    window.dispatchEvent(new Event("shopCartUpdated"));
  }

  function changeQuantity(id: string, quantity: number) {
    const newCart = cart.map((item) =>
      item._id === id
        ? {
            ...item,
            quantity: Math.max(
              1,
              Math.min(quantity, item.stock)
            ),
          }
        : item
    );

    updateCart(newCart);
  }

  function removeItem(id: string) {
    updateCart(cart.filter((item) => item._id !== id));
  }

  const subtotal = cart.reduce(
    (total, item) => total + item.price * item.quantity,
    0
  );

  const totalItems = cart.reduce(
    (total, item) => total + item.quantity,
    0
  );
async function handleCheckout() {
  setError("");

  if (processing) return;

  if (cart.length === 0) {
    setError("Your cart is empty.");
    return;
  }

  if (!name.trim() || !email.trim() || !phone.trim()) {
    setError("Please complete your contact details.");
    return;
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    setError("Please enter a valid email address.");
    return;
  }

  if (deliveryMethod === "shipping") {
    if (
      !address.trim() ||
      !suburb.trim() ||
      !state ||
      !/^\d{4}$/.test(postcode)
    ) {
      setError("Please complete your shipping address.");
      return;
    }
  }

  setProcessing(true);

  try {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/payment/create-checkout-session`,
      {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
        },

        body: JSON.stringify({
          items: cart.map((item) => ({
            bikeId: item._id,
            quantity: item.quantity,
          })),

          name: name.trim(),
          email: email.trim(),
          phone: phone.trim(),

          deliveryMethod,

          deliveryAddress:
            deliveryMethod === "shipping" ? address : "",

          suburb:
            deliveryMethod === "shipping" ? suburb : "",

          state:
            deliveryMethod === "shipping" ? state : "",

          postcode:
            deliveryMethod === "shipping" ? postcode : "",
        }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Unable to create checkout.");
    }

    if (!data.url) {
      throw new Error("Payment URL not received.");
    }

    window.location.href = data.url;

  } catch (err) {
    setError(
      err instanceof Error
        ? err.message
        : "Something went wrong. Please try again."
    );

    setProcessing(false);
  }
}
  function formatPrice(price: number) {



    return price.toLocaleString("en-AU", {
      style: "currency",
      currency: "AUD",
    });
  }

  if (!loaded) {
    return (
      <main className="min-h-screen px-6 py-16 text-center">
        Loading your cart...
      </main>
    );
  }

  return (
    <main className="min-h-screen px-6 py-16 text-[#1F2933] md:px-10">
      <div className="mx-auto max-w-7xl">

        <Link
          href="/shop"
          className="text-sm font-semibold hover:underline"
        >
          ← Continue Shopping
        </Link>

        <div className="mb-10 mt-6">
          <p className="text-sm uppercase tracking-[0.25em] text-[#7A7468]">
            Shop
          </p>

          <h1 className="mt-3 text-4xl font-extrabold uppercase md:text-6xl">
            Your Cart
          </h1>

          <p className="mt-3 text-[#5B6470]">
            {totalItems} {totalItems === 1 ? "item" : "items"} in your cart
          </p>
        </div>

        {cart.length === 0 ? (
          <div className="rounded-3xl border border-[#C8BEAA] bg-[#DDD5C4]/60 p-10 text-center">

            <h2 className="text-2xl font-bold">
              Your cart is empty
            </h2>

            <p className="mt-3 text-[#5B6470]">
              Find your next ride in our shop.
            </p>

            <Link
              href="/shop"
              className="mt-6 inline-block rounded-full bg-[#1F2933] px-8 py-4 font-bold text-white"
            >
              Explore Bikes
            </Link>

          </div>
        ) : (
          <div className="grid items-start gap-8 lg:grid-cols-[1.5fr_1fr]">

            <div className="space-y-8">

              {/* CART ITEMS */}

              <section className="space-y-4">

                {cart.map((item) => (
                  <div
                    key={item._id}
                    className="flex flex-col gap-5 rounded-3xl border border-[#C8BEAA] bg-[#DDD5C4]/40 p-5 sm:flex-row"
                  >

                    <img
                      src={item.image}
                      alt={item.name}
                      className="h-32 w-full rounded-2xl object-cover sm:w-40"
                    />

                    <div className="flex-1">

                      <Link
                        href={`/shop/${item._id}`}
                        className="text-xl font-bold hover:underline"
                      >
                        {item.name}
                      </Link>

                      <p className="mt-1 text-[#5B6470]">
                        {formatPrice(item.price)} each
                      </p>

                      <div className="mt-4 flex flex-wrap items-center gap-4">

                        <div className="inline-flex items-center rounded-full border border-[#B8AC96]">

                          <button
                            type="button"
                            disabled={item.quantity <= 1}
                            onClick={() =>
                              changeQuantity(
                                item._id,
                                item.quantity - 1
                              )
                            }
                            className="px-4 py-2 text-xl disabled:opacity-30"
                          >
                            −
                          </button>

                          <span className="min-w-8 text-center font-bold">
                            {item.quantity}
                          </span>

                          <button
                            type="button"
                            disabled={item.quantity >= item.stock}
                            onClick={() =>
                              changeQuantity(
                                item._id,
                                item.quantity + 1
                              )
                            }
                            className="px-4 py-2 text-xl disabled:opacity-30"
                          >
                            +
                          </button>

                        </div>

                        <button
                          type="button"
                          onClick={() => removeItem(item._id)}
                          className="text-sm text-red-700 hover:underline"
                        >
                          Remove
                        </button>

                      </div>

                    </div>

                    <p className="text-lg font-bold">
                      {formatPrice(item.price * item.quantity)}
                    </p>

                  </div>
                ))}

              </section>

              {/* DELIVERY METHOD */}

              <section className="rounded-3xl border border-[#C8BEAA] bg-[#DDD5C4]/30 p-6">

                <h2 className="mb-5 text-xl font-bold uppercase">
                  Delivery Method
                </h2>

                <div className="space-y-3">

                  <label
                    className={`flex cursor-pointer items-center gap-4 rounded-2xl border p-5 ${
                      deliveryMethod === "pickup"
                        ? "border-[#1F2933] bg-[#DDD5C4]"
                        : "border-[#C8BEAA]"
                    }`}
                  >

                    <input
                      type="radio"
                      name="delivery"
                      checked={deliveryMethod === "pickup"}
                      onChange={() => setDeliveryMethod("pickup")}
                      className="accent-[#1F2933]"
                    />

                    <div className="flex-1">

                      <p className="font-bold">Local Pickup</p>

                      <p className="text-sm text-[#5B6470]">
                        Fully assembled and ready to ride.
                      </p>

                    </div>

                    <span className="font-bold text-green-700">
                      FREE
                    </span>

                  </label>

                  <label
                    className={`flex cursor-pointer items-center gap-4 rounded-2xl border p-5 ${
                      deliveryMethod === "shipping"
                        ? "border-[#1F2933] bg-[#DDD5C4]"
                        : "border-[#C8BEAA]"
                    }`}
                  >

                    <input
                      type="radio"
                      name="delivery"
                      checked={deliveryMethod === "shipping"}
                      onChange={() => setDeliveryMethod("shipping")}
                      className="accent-[#1F2933]"
                    />

                    <div className="flex-1">

                      <p className="font-bold">
                        Delivery in a Box
                      </p>

                      <p className="text-sm text-[#5B6470]">
                        Delivered to your door. Assembly required.
                      </p>

                    </div>

                    <span className="font-bold text-green-700">
                      FREE
                    </span>

                  </label>

                </div>

              </section>

              {/* CUSTOMER DETAILS */}

              <section className="rounded-3xl border border-[#C8BEAA] bg-[#DDD5C4]/30 p-6">

                <h2 className="mb-5 text-xl font-bold uppercase">
                  Contact Details
                </h2>

                <div className="grid gap-4">

                  <input
                    type="text"
                    placeholder="Full name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    className="rounded-xl border border-[#C8BEAA] bg-white p-4"
                  />

                  <input
                    type="email"
                    placeholder="Email address"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="rounded-xl border border-[#C8BEAA] bg-white p-4"
                  />

                  <input
                    type="tel"
                    placeholder="Phone number"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    required
                    className="rounded-xl border border-[#C8BEAA] bg-white p-4"
                  />

                </div>

                {deliveryMethod === "shipping" && (
                  <div className="mt-6 grid gap-4">

                    <h3 className="font-bold uppercase">
                      Shipping Address
                    </h3>

                    <input
                      type="text"
                      placeholder="Street address"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      required
                      className="rounded-xl border border-[#C8BEAA] bg-white p-4"
                    />

                    <input
                      type="text"
                      placeholder="Suburb"
                      value={suburb}
                      onChange={(e) => setSuburb(e.target.value)}
                      required
                      className="rounded-xl border border-[#C8BEAA] bg-white p-4"
                    />

                    <div className="grid grid-cols-2 gap-4">

                      <select
                        value={state}
                        onChange={(e) => setState(e.target.value)}
                        className="rounded-xl border border-[#C8BEAA] bg-white p-4"
                      >
                        {[
                          "NSW",
                          "QLD",
                          "VIC",
                          "SA",
                          "WA",
                          "TAS",
                          "ACT",
                          "NT",
                        ].map((option) => (
                          <option key={option} value={option}>
                            {option}
                          </option>
                        ))}
                      </select>

                      <input
                        type="text"
                        placeholder="Postcode"
                        value={postcode}
                        onChange={(e) => setPostcode(e.target.value)}
                        maxLength={4}
                        inputMode="numeric"
                        required
                        className="min-w-0 rounded-xl border border-[#C8BEAA] bg-white p-4"
                      />

                    </div>

                    <p className="text-sm text-[#5B6470]">
                      Country: Australia
                    </p>

                  </div>
                )}

              </section>

            </div>

            {/* ORDER SUMMARY */}

            <aside className="rounded-3xl border border-[#C8BEAA] bg-[#DDD5C4]/60 p-6 lg:sticky lg:top-6">

              <h2 className="mb-6 text-xl font-bold uppercase">
                Order Summary
              </h2>

              <div className="space-y-4">

                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>{formatPrice(subtotal)}</span>
                </div>

                <div className="flex justify-between">
                  <span>
                    {deliveryMethod === "pickup"
                      ? "Local Pickup"
                      : "Delivery"}
                  </span>

                  <span className="font-bold text-green-700">
                    FREE
                  </span>
                </div>

                <div className="border-t border-[#B8AC96]" />

                <div className="flex justify-between text-2xl font-bold">
                  <span>Total</span>
                  <span>{formatPrice(subtotal)}</span>
                </div>

                <p className="text-right text-xs text-[#5B6470]">
                  AUD
                </p>

              </div>

              
{error && (
  <div
    role="alert"
    className="mt-4 rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-700"
  >
    {error}
  </div>
)}

<button
  type="button"
  onClick={handleCheckout}
  disabled={processing || cart.length === 0}
  className="mt-6 w-full rounded-full bg-[#1F2933] px-6 py-4 font-bold uppercase text-white transition hover:bg-[#374151] disabled:cursor-not-allowed disabled:opacity-50"
>
  {processing ? "Redirecting to Stripe..." : "Proceed to Payment"}
</button>


              <p className="mt-4 text-center text-xs text-[#5B6470]">
                Secure payments powered by Stripe
              </p>

            </aside>

          </div>
        )}

      </div>
    </main>
  );
}
