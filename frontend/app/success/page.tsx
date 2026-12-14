
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

export default function SuccessPage() {
  const [type, setType] = useState("");
  const [status, setStatus] = useState<
    "loading" | "success" | "error" | "legacy"
  >("loading");

  useEffect(() => {
    const params = new URLSearchParams(
      window.location.search
    );

    const paymentType = params.get("type") || "";
    const sessionId = params.get("session_id");

    setType(paymentType);

    // Preserve previous checkout behaviour

    if (paymentType !== "shop") {
      setStatus("legacy");
      return;
    }

    if (!sessionId) {
      setStatus("error");
      return;
    }

    async function verifyPayment() {
      try {
        const response = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/payment/verify-shop-payment/${encodeURIComponent(sessionId!)}`,
          {
            cache: "no-store",
          }
        );

        const data = await response.json();

        if (!response.ok || data.verified !== true) {
          setStatus("error");
          return;
        }

        // Only clear the cart once per payment

        const clearedKey =
          `shopCartCleared_${sessionId}`;

        if (!localStorage.getItem(clearedKey)) {
          localStorage.removeItem("shopCart");

          localStorage.setItem(clearedKey, "true");

          window.dispatchEvent(
            new Event("shopCartUpdated")
          );
        }

        setStatus("success");

      } catch (error) {
        console.error("Payment verification failed:", error);

        setStatus("error");
      }
    }

    verifyPayment();

  }, []);

  return (
    <main className="flex min-h-screen items-center justify-center bg-black px-6 py-16 text-white">

      <div className="w-full max-w-xl rounded-3xl border border-white/10 bg-white/5 p-10 text-center">

        {status === "loading" ? (
          <>
            <div className="mx-auto mb-6 h-12 w-12 animate-spin rounded-full border-4 border-white/20 border-t-white" />

            <h1 className="text-2xl font-bold uppercase">
              Confirming your payment
            </h1>

            <p className="mt-4 text-neutral-400">
              Please wait while we verify your payment.
            </p>
          </>
        ) : status === "error" ? (
          <>
            <h1 className="text-3xl font-bold uppercase">
              Payment verification pending
            </h1>

            <p className="mt-4 text-neutral-300">
              We could not verify your payment right now.
              Please refresh this page or contact our team.
              Do not make another payment until confirmed.
            </p>

            <button
              onClick={() => window.location.reload()}
              className="mt-8 rounded-full bg-white px-6 py-3 text-sm font-bold uppercase text-black"
            >
              Verify Again
            </button>
          </>
        ) : (
          <>
            <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-green-500/10">

              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="42"
                height="42"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#4ade80"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m5 12 4 4L19 6" />
              </svg>

            </div>

            <p className="mb-3 text-xs uppercase tracking-[0.25em] text-neutral-400">
              Wheely Good
            </p>

            <h1 className="text-3xl font-bold uppercase">
              Payment successful
            </h1>

            <p className="mt-4 leading-7 text-neutral-300">
              {type === "booking"
                ? "Thank you for your booking. Wheely Good will contact you shortly."
                : "Thank you for your purchase! Wheely Good will contact you shortly with the next steps."}
            </p>

            {status === "success" && (
              <p className="mt-5 text-sm text-neutral-400">
                Your payment has been verified.
              </p>
            )}

            <Link
              href={type === "booking" ? "/rentals" : "/shop"}
              className="mt-8 inline-block rounded-full bg-white px-8 py-4 text-sm font-bold uppercase text-black transition hover:bg-neutral-200"
            >
              {type === "booking"
                ? "Back to Rentals"
                : "Continue Shopping"}
            </Link>

          </>
        )}

      </div>

    </main>
  );
}
