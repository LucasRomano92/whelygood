"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

export default function AdminSettingsPage() {
  const router = useRouter();

  const [shippingPrice, setShippingPrice] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [accessories, setAccessories] = useState<{
  surfboardRack: boolean;
  childSeat: boolean;
  rearBasket: boolean;
} | null>(null);

const [savingAccessory, setSavingAccessory] = useState<
  string | null
>(null);

  const API_URL = process.env.NEXT_PUBLIC_API_URL as string;

  useEffect(() => {
    const token = localStorage.getItem("token");

    if (!token) {
      router.push("/admin/login");
      return;
    }

    const fetchShipping = async () => {
      try {
        const res = await fetch(`${API_URL}/api/settings/shipping`);

        if (!res.ok) {
          throw new Error("Failed to fetch shipping price");
        }

        const data = await res.json();
        setShippingPrice(String(data.value));
      } catch (error) {
        console.error("Error fetching shipping price:", error);
        toast.error("Error fetching shipping price");
      } finally {
        setLoading(false);
      }
    };

    fetchShipping();
    const fetchAccessories = async () => {
  try {
    const res = await fetch(
      `${API_URL}/api/settings/accessories`,
      { cache: "no-store" }
    );

    if (!res.ok) {
      throw new Error("Failed to fetch accessories");
    }

    const data = await res.json();
    setAccessories(data);
  } catch (error) {
    console.error("Error fetching accessories:", error);
    toast.error("Error fetching accessories");
  }
};

fetchAccessories();
  }, [API_URL, router]);

  const handleSave = async () => {
    try {
      setSaving(true);

      const value = Number(shippingPrice);

      if (Number.isNaN(value) || value < 0) {
        toast.error("Please enter a valid shipping price");
        return;
      }

      const res = await fetch(`${API_URL}/api/settings/shipping`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ value }),
      });

      if (!res.ok) {
        throw new Error("Failed to update shipping price");
      }

      const data = await res.json();
      setShippingPrice(String(data.value));

      toast.success("Shipping price updated successfully");
    } catch (error) {
      console.error("Error updating shipping price:", error);
      toast.error("Error updating shipping price");
    } finally {
      setSaving(false);
    }
  };

 
    const handleToggleAccessory = async (
  accessory: "surfboardRack" | "childSeat" | "rearBasket"
) => {
  if (!accessories || savingAccessory) return;

  const token = localStorage.getItem("token");

  if (!token) {
    router.push("/admin/login");
    return;
  }

  const enabled = !accessories[accessory];

  try {
    setSavingAccessory(accessory);

    const res = await fetch(
      `${API_URL}/api/settings/accessories`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          accessory,
          enabled,
        }),
      }
    );

    if (res.status === 401) {
      localStorage.removeItem("token");
      router.push("/admin/login");
      return;
    }

    if (!res.ok) {
      throw new Error("Failed to update accessory");
    }

    setAccessories((prev) =>
      prev ? { ...prev, [accessory]: enabled } : prev
    );

    toast.success(
      enabled
        ? "Accessory enabled successfully"
        : "Accessory disabled successfully"
    );
  } catch (error) {
    console.error(error);
    toast.error("Error updating accessory");
  } finally {
    setSavingAccessory(null);
  }
};
const handleLogout = () => {
    localStorage.removeItem("token");
    router.push("/admin/login");
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-black px-6 py-24 text-white">
        <p className="text-center text-white/60">Loading settings...</p>
      </main>
    );
  }

  return (
    <main className="relative min-h-screen bg-black px-6 py-24 text-white">
      <button
        onClick={() => router.push("/admin")}
        className="absolute left-6 top-6 rounded-full bg-white/10 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/20"
      >
        Home
      </button>

      <button
        onClick={() => router.back()}
        className="absolute left-24 top-6 rounded-full bg-white/10 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/20"
      >
        Back
      </button>

      <button
        onClick={handleLogout}
        className="absolute right-6 top-6 rounded-full bg-white px-4 py-2 text-sm font-semibold text-black transition hover:bg-gray-200"
      >
        Logout
      </button>

      <div className="mx-auto max-w-3xl pt-12">
        <p className="mb-2 text-sm uppercase tracking-[0.3em] text-yellow-400">
          Admin Settings
        </p>

        <h1 className="text-4xl font-bold">Shipping Settings</h1>

        <p className="mt-3 text-white/60">
          Change the standard shipping price used in Stripe Checkout.
        </p>

        <div className="mt-10 rounded-2xl border border-white/10 bg-white/5 p-6 sm:p-8">
          <label className="block text-sm font-semibold text-white/80">
            Shipping price AUD
          </label>

          <div className="mt-4 flex flex-col gap-4 sm:flex-row">
            <div className="relative flex-1">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-white/50">
                $
              </span>

              <input
                type="number"
                value={shippingPrice}
                onChange={(e) => setShippingPrice(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-black px-8 py-4 text-white outline-none focus:border-yellow-400"
                placeholder="150"
              />
            </div>

            <button
              onClick={handleSave}
              disabled={saving}
              className="rounded-xl bg-yellow-400 px-8 py-4 font-semibold text-black transition hover:bg-yellow-300 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save"}
            </button>
          </div>

          <p className="mt-4 text-sm text-white/50">
            Current shipping price: ${shippingPrice} AUD
          </p>
        </div>
        <div className="mt-12">
  <h2 className="text-3xl font-bold">
    Rental Accessories
  </h2>

  <p className="mt-3 text-white/60">
    Manage accessory availability for rental bookings.
  </p>

  <div className="mt-6 space-y-4 rounded-2xl border border-white/10 bg-white/5 p-6 sm:p-8">

    {accessories ? (
      ([
        { key: "surfboardRack", label: "Surfboard Rack" },
        { key: "childSeat", label: "Child Seat" },
        { key: "rearBasket", label: "Rear Basket" },
      ] as const).map(({ key, label }) => (
        <div
          key={key}
          className="flex items-center justify-between gap-4 rounded-xl border border-white/10 bg-black/30 p-4"
        >
          <div>
            <p className="font-semibold text-white">
              {label}
            </p>

            <p className={`mt-1 text-sm ${
              accessories[key]
                ? "text-green-400"
                : "text-red-400"
            }`}>
              {accessories[key]
                ? "Available"
                : "Currently unavailable"}
            </p>
          </div>

          <button
            type="button"
            role="switch"
            aria-label={label}
            aria-checked={accessories[key]}
            onClick={() => handleToggleAccessory(key)}
            disabled={savingAccessory !== null}
            className={`relative h-7 w-12 shrink-0 rounded-full transition disabled:opacity-50 ${
              accessories[key]
                ? "bg-yellow-400"
                : "bg-gray-600"
            }`}
          >
            <span
              className={`absolute left-1 top-1 h-5 w-5 rounded-full bg-white transition-transform ${
                accessories[key]
                  ? "translate-x-5"
                  : "translate-x-0"
              }`}
            />
          </button>
        </div>
      ))
    ) : (
      <p className="text-white/60">
        Accessory settings unavailable.
      </p>
    )}

    <p className="pt-2 text-sm text-white/50">
      Changes are saved automatically.
    </p>

  </div>
</div>
      </div>
    </main>
  );
}