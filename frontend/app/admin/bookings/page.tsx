"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type Booking = {
  _id: string;

  stripeSessionId?: string;
  stripeCustomerId?: string;
  stripePaymentMethodId?: string;

  bondPaymentIntentId?: string;
  bondAmount?: number;
  bondCapturedAmount?: number;

  bondStatus?:
    | "not_authorized"
    | "authorized"
    | "captured"
    | "released"
    | "failed";

  bondAuthorizedAt?: string;
  bondCapturedAt?: string;
  bondReleasedAt?: string;
  bondFailureReason?: string;

  paymentStatus: "pending" | "paid" | "failed" | "cancelled";
  status: "confirmed" | "cancelled" | "completed";

  customerName: string;
  customerEmail: string;
  customerPhone: string;

  deliveryMethod?: "pickup" | "delivery";
  deliveryAddress?: string;
  termsAccepted?: boolean;

  bikeName: string;
  startDate: string;
  endDate: string;

  totalDays: number;
  quantity: number;
  pricePerDay: number;
  amountTotal: number;

  currency: string;
  notes?: string;
  createdAt: string;
};

export default function AdminBookingsPage() {
  const router = useRouter();

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [bondLoadingId, setBondLoadingId] = useState<string | null>(null);

  useEffect(() => {
    const token = localStorage.getItem("token");

    if (!token) {
      router.push("/admin/login");
    }
  }, [router]);

  useEffect(() => {
    const fetchBookings = async () => {
      try {
        const token = localStorage.getItem("token");

        const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/booking`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (!res.ok) {
          throw new Error("Unauthorized");
        }

        const data = await res.json();
        setBookings(data);
      } catch (error) {
        console.error("Error fetching bookings:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchBookings();
  }, []);
const authorizeBond = async (bookingId: string) => {
  try {
    setBondLoadingId(bookingId);

    const token = localStorage.getItem("token");

    const res = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/booking/${bookingId}/bond/authorize`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      }
    );

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.message || "Could not authorize security bond");
    }

    setBookings((currentBookings) =>
      currentBookings.map((booking) =>
        booking._id === bookingId ? data.booking : booking
      )
    );

    alert("Security bond authorized successfully");
  } catch (error) {
    console.error("Bond authorization error:", error);

    alert(
      error instanceof Error
        ? error.message
        : "Could not authorize security bond"
    );
  } finally {
    setBondLoadingId(null);
  }
};
const releaseBond = async (bookingId: string) => {
  const confirmed = window.confirm(
    "Release the $400 security bond?"
  );

  if (!confirmed) return;

  try {
    setBondLoadingId(bookingId);

    const token = localStorage.getItem("token");

    const res = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/booking/${bookingId}/bond/release`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      }
    );

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.message || "Could not release security bond");
    }

    setBookings((currentBookings) =>
      currentBookings.map((booking) =>
        booking._id === bookingId ? data.booking : booking
      )
    );

    alert("Security bond released successfully");
  } catch (error) {
    console.error("Bond release error:", error);

    alert(
      error instanceof Error
        ? error.message
        : "Could not release security bond"
    );
  } finally {
    setBondLoadingId(null);
  }
};
const captureBond = async (bookingId: string) => {
  const amountText = window.prompt(
    "Enter the amount to capture from the $400 security bond:"
  );

  if (!amountText) return;

  const amount = Number(amountText);

  if (!amount || amount <= 0 || amount > 400) {
    alert("Enter an amount between $1 and $400");
    return;
  }

  const confirmed = window.confirm(
    `Capture $${amount} from the security bond?`
  );

  if (!confirmed) return;

  try {
    setBondLoadingId(bookingId);

    const token = localStorage.getItem("token");

    const res = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/booking/${bookingId}/bond/capture`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          amount,
        }),
      }
    );

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.message || "Could not capture security bond");
    }

    setBookings((currentBookings) =>
      currentBookings.map((booking) =>
        booking._id === bookingId ? data.booking : booking
      )
    );

    alert(`$${amount} captured successfully`);
  } catch (error) {
    console.error("Bond capture error:", error);

    alert(
      error instanceof Error
        ? error.message
        : "Could not capture security bond"
    );
  } finally {
    setBondLoadingId(null);
  }
};
  return (
    <main className="relative min-h-screen bg-black px-4 py-24 text-white sm:px-6">
      <div className="mx-auto max-w-6xl">
        <button
          onClick={() => router.push("/admin")}
          className="mb-8 rounded-full bg-white px-5 py-2 text-sm font-semibold text-black"
        >
          ← Back to Admin
        </button>

        <h1 className="text-4xl font-bold">Bookings Admin</h1>

        <p className="mt-2 text-white/60">
          View paid bike rental bookings received from the website.
        </p>

        {loading ? (
          <p className="mt-10 text-white/60">Loading bookings...</p>
        ) : bookings.length === 0 ? (
          <p className="mt-10 text-white/60">No bookings yet.</p>
        ) : (
          <div className="mt-10 grid gap-4">
            {bookings.map((booking) => (
              <div
                key={booking._id}
                className="rounded-2xl border border-white/10 bg-white/5 p-5"
              >
                <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                  <div>
                    <h2 className="text-xl font-semibold">
                      {booking.customerName}
                    </h2>

                    <p className="text-sm text-white/50">
                      {booking.customerEmail}
                    </p>

                    <p className="mt-1 text-sm text-white/50">
                      {booking.customerPhone}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <span className="rounded-full bg-white px-4 py-1 text-sm font-medium text-black">
                      {booking.bikeName}
                    </span>

                    <span
                      className={`rounded-full px-4 py-1 text-sm font-semibold ${
                        booking.paymentStatus === "paid"
                          ? "bg-green-400 text-black"
                          : "bg-yellow-400 text-black"
                      }`}
                    >
                      {booking.paymentStatus}
                    </span>

                    <span className="rounded-full bg-white/10 px-4 py-1 text-sm font-medium text-white">
                      {booking.status}
                    </span>
                  </div>
                </div>

                <div className="mt-5 grid gap-3 text-sm text-white/70 md:grid-cols-4">
                  <p>
                    <span className="text-white">Start:</span>{" "}
                    {booking.startDate}
                  </p>

                  <p>
                    <span className="text-white">End:</span> {booking.endDate}
                  </p>

                  <p>
                    <span className="text-white">Days:</span>{" "}
                    {booking.totalDays}
                  </p>

                  <p>
                    <span className="text-white">Quantity:</span>{" "}
                    {booking.quantity}
                  </p>

                  <p>
                    <span className="text-white">Price/day:</span> $
                    {booking.pricePerDay}
                  </p>

                  <p>
                    <span className="text-white">Total paid:</span> $
                    {booking.amountTotal}{" "}
                    {booking.currency?.toUpperCase() || "AUD"}
                  </p>

                  <p className="md:col-span-2">
                    <span className="text-white">Created:</span>{" "}
                    {new Date(booking.createdAt).toLocaleString()}
                  </p>
                </div>
<div className="mt-5 rounded-xl border border-white/10 bg-black/30 p-4">
  <p className="mb-3 font-semibold text-white">
    Delivery Details
  </p>

  <div className="space-y-2 text-sm text-white/70">
    <p>
      <span className="text-white">Method:</span>{" "}
      {booking.deliveryMethod === "delivery"
        ? "🚚 Free Delivery"
        : "📍 Self Pick-Up & Return"}
    </p>

    {booking.deliveryMethod === "delivery" && (
      <p>
        <span className="text-white">Delivery Address:</span>{" "}
        {booking.deliveryAddress?.trim()
          ? booking.deliveryAddress
          : "To be confirmed"}
      </p>
    )}

    <p>
      <span className="text-white">Rental Terms Accepted:</span>{" "}
      {booking.termsAccepted ? "✅ Yes" : "❌ No"}
    </p>
  </div>
</div>
<div className="mt-5 rounded-xl border border-white/10 bg-black/30 p-4">
  <p className="mb-3 font-semibold text-white">
    Security Bond
  </p>

  <div className="space-y-3 text-sm text-white/70">
    <p>
      <span className="text-white">Amount:</span>{" "}
      ${booking.bondAmount ?? 400} AUD
    </p>

    <p>
      <span className="text-white">Status:</span>{" "}
      {booking.bondStatus || "not_authorized"}
    </p>

    {(booking.bondStatus === "not_authorized" ||
      !booking.bondStatus) &&
      booking.paymentStatus === "paid" && (
        <button
          type="button"
          disabled={bondLoadingId === booking._id}
          onClick={() => authorizeBond(booking._id)}
          className="rounded-full bg-white px-5 py-2 font-semibold text-black disabled:cursor-not-allowed disabled:opacity-50"
        >
          {bondLoadingId === booking._id
            ? "Authorizing..."
            : "Authorize $400 Bond"}
        </button>
      )}
      {booking.bondStatus === "authorized" && (
  <button
    type="button"
    disabled={bondLoadingId === booking._id}
    onClick={() => releaseBond(booking._id)}
    className="rounded-full bg-green-400 px-5 py-2 font-semibold text-black disabled:cursor-not-allowed disabled:opacity-50"
  >
    {bondLoadingId === booking._id
      ? "Releasing..."
      : "Release Bond"}
  </button>
)}
{booking.bondStatus === "authorized" && (
  <button
    type="button"
    disabled={bondLoadingId === booking._id}
    onClick={() => captureBond(booking._id)}
    className="rounded-full bg-red-400 px-5 py-2 font-semibold text-black disabled:cursor-not-allowed disabled:opacity-50"
  >
    {bondLoadingId === booking._id
      ? "Processing..."
      : "Capture Bond"}
  </button>
)}
  </div>
</div>
                {booking.notes && (
                  <p className="mt-4 text-sm text-white/60">
                    <span className="text-white">Notes:</span> {booking.notes}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}