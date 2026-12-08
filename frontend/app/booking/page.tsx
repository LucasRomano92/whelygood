"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";

type RentalPrices = {
  day1: number;
  day2: number;
  day3: number;
  day4: number;
  day5: number;
  day6: number;
  day7: number;
  month: number;
};

type Bike = {
  _id: string;
  name: string;
  price: number;
  rentalPrices?: RentalPrices;
  stock: number;
  image?: string;
  description?: string;
  category?: "rent" | "shop";
  isActive?: boolean;
};

type CartItem = Bike & {
  quantity: number;
};

function BookingContent() {
  const searchParams = useSearchParams();
  const bikeIdFromURL = searchParams.get("bikeId");

  const [bikes, setBikes] = useState<Bike[]>([]);
  const [selectedBike, setSelectedBike] = useState<Bike | null>(null);
  const [modalBike, setModalBike] = useState<Bike | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [step, setStep] = useState(1);
  const [loadingPayment, setLoadingPayment] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [accessoriesAvailability, setAccessoriesAvailability] =
  useState({
    surfboardRack: false,
    childSeat: false,
    rearBasket: false,
  });
const [termsOpen, setTermsOpen] = useState(false);

  const RACK_PRICES: Record<number, number> = {
    1: 15,
    2: 30,
    3: 45,
    4: 45,
    5: 45,
    6: 45,
    7: 45,
    30: 45,
  };

 const [form, setForm] = useState({
  name: "",
  email: "",
  deliveryAddress: "",
  phone: "",
  bikeId: "",

pickupLocation: "88-94 Centennial Cct, Byron Bay NSW 2481",
deliveryMethod: "pickup",

startDate: "",
  pickupTime: "",
  duration: "1",

  surfboardRack: false,
  childSeat: false,
  rearBasket: false,

  notes: "",
});
const today = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Australia/Sydney",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
}).format(new Date());

const tomorrowDate = new Date(`${today}T00:00:00Z`);
tomorrowDate.setUTCDate(tomorrowDate.getUTCDate() + 1);

const tomorrow = tomorrowDate.toISOString().split("T")[0];

const minStartDate =
  form.deliveryMethod === "delivery" ? tomorrow : today;
  useEffect(() => {
  const fetchAccessories = async () => {
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/api/settings/accessories`,
        { cache: "no-store" }
      );

      if (!res.ok) {
        throw new Error("Failed to fetch accessories");
      }

      const data = await res.json();
      setAccessoriesAvailability(data);
    } catch (error) {
      console.error("Error fetching accessories:", error);
    }
  };

  fetchAccessories();
}, []);
  const durationNumber =
  form.duration === "5hours" ? 0 : Number(form.duration);
  const isMultipleDays =
  form.duration !== "5hours" && Number(form.duration) >= 2;
  useEffect(() => {
  if (!isMultipleDays && form.deliveryMethod === "delivery") {
    setForm((prev) => ({
      ...prev,
      deliveryMethod: "pickup",
      deliveryAddress: "",
    }));
  }
}, [form.duration, form.deliveryMethod, isMultipleDays]);

const getBikeRentalPrice = (bike: Bike, duration: number) => {
  // 5 hour hire
  if (form.duration === "5hours") return 55;

  if (duration === 1) return bike.rentalPrices?.day1 ?? bike.price ?? 0;
  if (duration === 2) return bike.rentalPrices?.day2 ?? bike.price ?? 0;
  if (duration === 3) return bike.rentalPrices?.day3 ?? bike.price ?? 0;
  if (duration === 4) return bike.rentalPrices?.day4 ?? bike.price ?? 0;
  if (duration === 5) return bike.rentalPrices?.day5 ?? bike.price ?? 0;
  if (duration === 6) return bike.rentalPrices?.day6 ?? bike.price ?? 0;
  if (duration === 7) return bike.rentalPrices?.day7 ?? bike.price ?? 0;
  if (duration === 30) return bike.rentalPrices?.month ?? bike.price ?? 0;

  return 0;
};

  const selectedBikeRentalPrice = selectedBike
    ? getBikeRentalPrice(selectedBike, durationNumber)
    : 0;

const accessoryPrice =
  form.duration === "5hours"
    ? 15
    : RACK_PRICES[durationNumber] || 0;

const rackPrice = form.surfboardRack ? accessoryPrice : 0;
const childSeatPrice = form.childSeat ? accessoryPrice : 0;
const rearBasketPrice = form.rearBasket ? accessoryPrice : 0;

  const bikesTotal = cart.reduce((total, item) => {
    const itemPrice = getBikeRentalPrice(item, durationNumber);
    return total + itemPrice * item.quantity;
  }, 0);

  const cartTotal = bikesTotal + rackPrice + childSeatPrice + rearBasketPrice;

  const cartCount = cart.reduce((total, item) => total + item.quantity, 0);

  useEffect(() => {
    const fetchBikes = async () => {
      try {
        const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/bikes`);
        const data = await res.json();

        const rentalBikes = data.filter(
          (b: Bike) =>
            b.category === "rent" && b.isActive !== false && Number(b.stock) > 0
        );

        setBikes(rentalBikes);

        if (bikeIdFromURL) {
          const found = rentalBikes.find((b: Bike) => b._id === bikeIdFromURL);

          if (found) {
            setSelectedBike(found);
            setForm((prev) => ({ ...prev, bikeId: found._id }));
          }
        }
      } catch (error) {
        console.error(error);
        toast.error("Error loading bikes");
      }
    };

    fetchBikes();
  }, [bikeIdFromURL]);
  useEffect(() => {
  const fetchAvailability = async () => {
    if (!form.startDate || !form.pickupTime || !form.duration) {
      return;
    }

    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/booking/availability`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            startDate: form.startDate,
            pickupTime: form.pickupTime,
            duration: form.duration,
          }),
        }
      );

      const data = await res.json();

      if (!res.ok) {
        toast.error(data.message || "Error checking availability");
        return;
      }

      setBikes(data.bikes || []);

      // Si cambia fecha/hora/duración,
      // limpiamos el carrito para evitar stock incorrecto.
      setCart([]);
      setSelectedBike(null);
    } catch (error) {
      console.error("Availability error:", error);
      toast.error("Error checking bike availability");
    }
  };

  fetchAvailability();
}, [form.startDate, form.pickupTime, form.duration]);
  const availableTimes = (() => {
  if (!form.startDate) return [];

  const times: string[] = [];

  for (let hour = 0; hour < 24; hour++) {
    times.push(`${String(hour).padStart(2, "0")}:00`);
  }

  return times;
})();

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >
  ) => {
    const { name, value } = e.target;
    if (name === "deliveryMethod" && value === "delivery") {
  setForm((prev) => ({
    ...prev,
    deliveryMethod: "delivery",
    startDate: prev.startDate < tomorrow ? "" : prev.startDate,
    pickupTime: prev.startDate < tomorrow ? "" : prev.pickupTime,
  }));
  return;
}

   if (
  ["surfboardRack", "childSeat", "rearBasket"].includes(name) &&
  e.target instanceof HTMLInputElement
) {
  setForm({
    ...form,
    [name]: e.target.checked,
  });
  return;
}

    setForm({
      ...form,
      [name]: value,
    });
  };

  const validateRentalAndCart = () => {
   if (
  form.deliveryMethod === "delivery" &&
  form.startDate < tomorrow
) {
  toast.error("Delivery is only available from the next day.");
  return false;
}

    if (!form.startDate) {
      toast.info("Select date");
      return false;
    }

    if (!form.pickupTime) {
      toast.info("Select pickup time");
      return false;
    }
    const selectedPickup = new Date(
  `${form.startDate}T${form.pickupTime}:00`
);

const now = new Date();

if (selectedPickup <= now) {
  toast.error("Pickup date and time cannot be in the past");
  return false;
}

    if (!form.duration) {
      toast.info("Select duration");
      return false;
    }

    if (
  form.duration !== "5hours" &&
  ![1, 2, 3, 4, 5, 6, 7, 30].includes(Number(form.duration))
) {
  toast.error("Invalid rental duration");
  return false;
}


    if (cart.length === 0) {
      toast.info("Select at least one bike");
      return false;
    }

    const invalidItem = cart.find(
      (item) => getBikeRentalPrice(item, durationNumber) <= 0
    );

    if (invalidItem) {
      toast.error(`${invalidItem.name} does not have a valid rental price`);
      return false;
    }

    return true;
  };

  const validateCustomerDetails = () => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!form.name.trim()) {
    toast.error("Name is required");
    return false;
  }

  if (!emailRegex.test(form.email)) {
    toast.error("Invalid email");
    return false;
  }

  if (form.phone.replace(/\D/g, "").length < 8) {
    toast.error("Invalid phone number");
    return false;
  }

 

  return true;
};

  const addToCart = (bike: Bike) => {
    if (Number(bike.stock) < 1) {
      toast.error("This bike is not available");
      return;
    }

    const bikePrice = getBikeRentalPrice(bike, durationNumber);

    if (bikePrice <= 0) {
      toast.error("This bike does not have a valid price for this duration");
      return;
    }

    setCart((prev) => {
      const existingItem = prev.find((item) => item._id === bike._id);

      if (existingItem) {
        if (existingItem.quantity >= Number(bike.stock)) {
          toast.error("No more stock available for this bike");
          return prev;
        }

        return prev.map((item) =>
          item._id === bike._id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }

      return [...prev, { ...bike, quantity: 1 }];
    });

    setSelectedBike(bike);
    setForm((prev) => ({
      ...prev,
      bikeId: bike._id,
    }));

    setModalBike(null);
  };

  const increaseQuantity = (bikeId: string) => {
    setCart((prev) =>
      prev.map((item) => {
        if (item._id !== bikeId) return item;

        if (item.quantity >= Number(item.stock)) {
          toast.error("No more stock available for this bike");
          return item;
        }

        return {
          ...item,
          quantity: item.quantity + 1,
        };
      })
    );
  };

  const decreaseQuantity = (bikeId: string) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item._id === bikeId
            ? { ...item, quantity: item.quantity - 1 }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const removeFromCart = (bikeId: string) => {
    setCart((prev) => prev.filter((item) => item._id !== bikeId));
  };

  const handleNextStep = () => {
    if (step === 1) {
      if (!validateRentalAndCart()) return;
      setStep(2);
      return;
    }

    if (step === 2) {
      if (!validateCustomerDetails()) return;
      setStep(3);
      return;
    }
  };

  const handleBackStep = () => {
    setStep((prev) => Math.max(1, prev - 1));
  };

 const handleSubmit = async (e: React.FormEvent) => {
  e.preventDefault();

  if (!termsAccepted) {
    toast.error("Please accept the Rental Terms & Conditions before continuing.");
    return;
  }

  if (!validateRentalAndCart()) return;
  if (!validateCustomerDetails()) return;

    try {
      setLoadingPayment(true);

      const isFiveHourRental = form.duration === "5hours";

const pickupDateTime = new Date(
  `${form.startDate}T${form.pickupTime}:00`
);

let endDate = form.startDate;
let returnTime = "";

if (isFiveHourRental) {
  const end = new Date(pickupDateTime);
  end.setHours(end.getHours() + 5);

  endDate = `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(end.getDate()).padStart(2, "0")}`;

  returnTime = `${String(end.getHours()).padStart(2, "0")}:${String(
    end.getMinutes()
  ).padStart(2, "0")}`;
} else {
  const start = new Date(`${form.startDate}T00:00:00`);
  const end = new Date(start);

  end.setDate(start.getDate() + Number(form.duration) - 1);

  endDate = `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(end.getDate()).padStart(2, "0")}`;
}

      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/payment/create-booking-checkout`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            items: cart.map((item) => ({
              bikeId: item._id,
              quantity: item.quantity,
              rentalPrice: getBikeRentalPrice(item, durationNumber),
            })),
            name: form.name,
            email: form.email,
            phone: form.phone,
            deliveryMethod: form.deliveryMethod,
deliveryAddress: form.deliveryAddress,
termsAccepted: termsAccepted,
            startDate: form.startDate,
            endDate,
            pickupTime: form.pickupTime,
            returnTime,
pickupLocation: form.pickupLocation,


duration: form.duration,
surfboardRack: form.surfboardRack,
childSeat: form.childSeat,
rearBasket: form.rearBasket,

rackPrice,
childSeatPrice,
rearBasketPrice,

accessoryPrice,
rentalPrice: bikesTotal,
totalPrice: cartTotal,
notes: form.notes,
          }),
        }
      );

      const data = await res.json();

      if (!res.ok) {
        toast.error(data.error || "Error creating payment");
        return;
      }

      window.location.href = data.url;
    } catch (error) {
      console.error(error);
      toast.error("Payment error");
    } finally {
      setLoadingPayment(false);
    }
  };

return (
  <main className="min-h-screen overflow-x-hidden bg-[#F8F7F2] px-3 py-16 sm:px-4">
    <div className="mx-auto w-full max-w-7xl overflow-hidden">
      <div className="mb-6 flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-extrabold uppercase text-[#1F2933]">
            WHEELY GOOD
          </h1>

          <p className="mt-1 text-sm font-bold uppercase tracking-wide text-[#7A7468]">
            RENTALS
          </p>
        </div>
      </div>

      <div className="grid min-w-0 gap-6 lg:grid-cols-[1fr_360px]">
        <div className="min-w-0 rounded-3xl bg-white p-3 shadow-sm sm:p-6">
          <div className="min-w-0 rounded-3xl border border-[#C8BEAA] bg-[#DDD5C4] p-4 shadow-sm sm:p-6">
            <form onSubmit={handleSubmit} className="min-w-0 space-y-4">
              <div className="relative mb-12 px-2">
                <div className="absolute left-6 right-6 top-6 h-[2px] bg-[#E5E5E5]" />

                <div
                  className={`absolute left-6 top-6 h-[2px] bg-[#1F2933] transition-all ${
                    step === 1
                      ? "w-0"
                      : step === 2
                      ? "w-[50%]"
                      : "right-6"
                  }`}
                />

                <div className="relative z-10 flex w-full items-center justify-between">
                  {[1, 2, 3].map((num) => (
                    <div
                      key={num}
                      className={`flex h-12 w-12 items-center justify-center rounded-full font-bold ${
                        step >= num
                          ? "bg-[#1F2933] text-white"
                          : "bg-[#E5E5E5] text-[#999]"
                      }`}
                    >
                      {num}
                    </div>
                  ))}
                </div>
              </div>

              {step === 1 && (
                <>
                  <div className="mb-8 min-w-0">
                    <h2 className="text-2xl font-bold text-[#1F2933]">
                      1 Choose Your Rental Period
                    </h2>

<div className="mt-4 rounded-2xl border-2 border-[#1F2933] bg-white p-5">
  <p className="text-sm font-extrabold uppercase tracking-wide text-[#7A7468]">
    📍 Pick Up / Delivery
  </p>

  <div className="mt-4 space-y-3">

    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#C8BEAA] bg-white p-4">
      <input
        type="radio"
        name="deliveryMethod"
        value="pickup"
        checked={form.deliveryMethod === "pickup"}
        onChange={handleChange}
        className="mt-1 h-5 w-5"
      />

      <div>
        <p className="font-bold text-[#1F2933]">
          PICK UP & RETURN
        </p>

        <p className="mt-1 text-sm text-[#5B6470]">
          Wheely Good E-Rides — 88-94 Centennial Cct, Byron Bay NSW 2481
        </p>
      </div>
    </label>

    <label
      className={`flex items-start gap-3 rounded-xl border p-4 ${
        isMultipleDays
          ? "cursor-pointer border-[#C8BEAA] bg-white"
          : "cursor-not-allowed border-[#C8BEAA] bg-[#F3F1EB] opacity-70"
      }`}
    >
      <input
        type="radio"
        name="deliveryMethod"
        value="delivery"
        checked={form.deliveryMethod === "delivery"}
        onChange={handleChange}
        disabled={!isMultipleDays}
        className="mt-1 h-5 w-5"
      />

      <div>
        <p className="font-bold text-[#1F2933]">
          FREE DELIVERY – MULTIPLE DAYS
        </p>

        <p className="mt-1 text-sm text-[#5B6470]">
          Free delivery available for rentals of 2 days or more.
        </p>

        {!isMultipleDays && (
          <p className="mt-2 text-xs font-semibold text-[#7A7468]">
            Select 2 or more days to unlock free delivery.
          </p>
        )}
      </div>
    </label>

  </div>
</div>
                  </div>

                  <div className="grid min-w-0 gap-4 md:grid-cols-2">
                    <div className="min-w-0">
                      <label className="mb-2 block text-sm font-semibold text-[#5B6470]">
                        Select Date
                      </label>

                      <input
                        name="startDate"
value={form.startDate}
onChange={handleChange}
type="date"
min={minStartDate}
                        className="block h-[54px] w-full min-w-0 max-w-full appearance-none rounded-xl border border-[#C8BEAA] bg-white px-4 py-3 text-[#1F2933] outline-none"
                        required
                      />
                    </div>

                    <div className="min-w-0">
                      <label className="mb-2 block text-sm font-semibold text-[#5B6470]">
                        Select Time
                      </label>

                      <select
  name="pickupTime"
  value={form.pickupTime}
  onChange={handleChange}
  className="block h-[54px] w-full min-w-0 max-w-full rounded-xl border border-[#C8BEAA] bg-white px-4 py-3 text-[#1F2933] outline-none"
  required
>
  <option value="">Select Time</option>

  {availableTimes.map((time) => (
    <option key={time} value={time}>
      {time}
    </option>
  ))}
</select>
                    </div>
                  </div>

                  <div className="min-w-0">
                    <label className="mb-2 block text-sm font-semibold text-[#5B6470]">
                      Duration
                    </label>

                    <select
                      name="duration"
                      value={form.duration}
                      onChange={handleChange}
                      className="block h-[54px] w-full min-w-0 max-w-full rounded-xl border border-[#C8BEAA] bg-white px-4 py-3 text-[#1F2933] outline-none"
                      required
                    >
                      <option value="">Select duration</option>
                      <option value="5hours">5 Hours Hire - $55</option>
                      <option value="1">1 Day Hire</option>
                      <option value="2">2 Days Hire</option>
                      <option value="3">3 Days Hire</option>
                      <option value="4">4 Days Hire</option>
                      <option value="5">5 Days Hire</option>
                      <option value="6">6 Days Hire</option>
                      <option value="7">7 Days Hire</option>
                      <option value="30">1 Month Hire</option>
                    </select>
                  </div>

<div className="space-y-3">
  {([
    { key: "surfboardRack", label: "Surfboard Rack" },
    { key: "childSeat", label: "Child Seat" },
    { key: "rearBasket", label: "Rear Basket" },
  ] as const).map(({ key, label }) => (
    <label
      key={key}
      className={`flex items-center gap-3 rounded-xl border border-[#C8BEAA] p-4 ${
        accessoriesAvailability[key]
          ? "cursor-pointer bg-white text-[#1F2933]"
          : "cursor-not-allowed bg-[#F3F1EB] opacity-60"
      }`}
    >
      <input
        type="checkbox"
        name={key}
        checked={accessoriesAvailability[key] && form[key]}
        onChange={handleChange}
        disabled={!accessoriesAvailability[key]}
        className="h-5 w-5"
      />

      <span>
        <strong>{label}</strong>

        <br />

        <span className="text-sm text-[#5B6470]">
          +${accessoryPrice}
        </span>

        {!accessoriesAvailability[key] && (
          <span className="mt-1 block text-xs font-semibold text-red-500">
            Currently unavailable
          </span>
        )}
      </span>
    </label>
  ))}
</div>

                  {cart.length > 0 && (
                    <div className="min-w-0 rounded-2xl border border-[#C8BEAA] bg-white p-5">
                      <p className="text-sm font-bold uppercase text-[#7A7468]">
                        Current Cart
                      </p>

                      {cart.map((item) => {
                        const itemPrice = getBikeRentalPrice(
                          item,
                          durationNumber
                        );
                        const itemTotal = itemPrice * item.quantity;

                        return (
                          <div
                            key={item._id}
                            className="mt-4 flex flex-col gap-4 border-b border-[#C8BEAA] pb-4 last:border-b-0 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div className="flex w-full min-w-0 items-start gap-4">
                              {item.image && (
                                <img
                                  src={item.image}
                                  alt={item.name}
                                  className="h-16 w-16 shrink-0 rounded-xl object-contain"
                                />
                              )}

                              <div className="min-w-0">
                                <p className="font-bold text-[#1F2933]">
                                  {item.name}
                                </p>

                                <p className="break-words text-sm text-[#5B6470]">
                                  Bike rental: ${itemPrice} × {item.quantity} = $
                                  {itemTotal}
                                </p>

                                <p className="text-xs text-[#5B6470]">
                                  Stock available: {item.stock}
                                </p>

                                <div className="mt-2 flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => decreaseQuantity(item._id)}
                                    className="flex h-8 w-8 items-center justify-center rounded-full border border-[#1F2933] font-bold text-[#1F2933]"
                                  >
                                    -
                                  </button>

                                  <span className="min-w-8 text-center font-bold text-[#1F2933]">
                                    {item.quantity}
                                  </span>

                                  <button
                                    type="button"
                                    onClick={() => increaseQuantity(item._id)}
                                    className="flex h-8 w-8 items-center justify-center rounded-full border border-[#1F2933] font-bold text-[#1F2933]"
                                  >
                                    +
                                  </button>
                                </div>

                                {form.surfboardRack && (
  <p className="mt-2 text-sm text-[#5B6470]">
    Surfboard rack: ${rackPrice}
  </p>
)}

{form.childSeat && (
  <p className="mt-2 text-sm text-[#5B6470]">
    Child seat: ${childSeatPrice}
  </p>
)}

{form.rearBasket && (
  <p className="mt-2 text-sm text-[#5B6470]">
    Rear basket: ${rearBasketPrice}
  </p>
)}
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => removeFromCart(item._id)}
                              className="w-full rounded-full border border-red-500 px-4 py-3 text-sm font-bold text-red-500 sm:w-auto sm:py-2"
                            >
                              Remove
                            </button>
                          </div>
                        );
                      })}

                      <div className="mt-4 border-t border-[#C8BEAA] pt-4 text-right">
                        <p className="text-lg font-extrabold text-[#1F2933]">
                          Total: ${cartTotal}
                        </p>
                      </div>
                    </div>
                  )}

                  {form.startDate && form.pickupTime && form.duration && (
                    <div className="min-w-0 pt-6">
                      <h3 className="mb-4 text-xl font-bold text-[#1F2933]">
                        2 Available Rental Bikes
                      </h3>

                      <div className="min-w-0 rounded-2xl border border-[#C8BEAA] bg-white p-4 sm:p-6">
                        <div className="grid min-w-0 gap-4 md:grid-cols-3">
                          {bikes.map((bike) => {
                            const cartItem = cart.find(
                              (item) => item._id === bike._id
                            );

                            const bikePrice = getBikeRentalPrice(
                              bike,
                              durationNumber
                            );

                            return (
                              <button
                                type="button"
                                key={bike._id}
                                onClick={() => setModalBike(bike)}
                                className={`relative min-w-0 rounded-2xl border bg-white p-4 text-left transition hover:shadow-md ${
                                  cartItem
                                    ? "border-red-500"
                                    : "border-[#C8BEAA]"
                                }`}
                              >
                                {cartItem && (
                                  <span className="absolute right-3 top-3 rounded-full bg-red-500 px-3 py-1 text-xs font-bold text-white">
                                    In Cart: {cartItem.quantity}
                                  </span>
                                )}

                                {bike.image && (
                                  <img
                                    src={bike.image}
                                    alt={bike.name}
                                    className="h-32 w-full rounded-xl object-contain"
                                  />
                                )}

                                <h4 className="mt-3 font-bold text-[#1F2933]">
                                  {bike.name}
                                </h4>

                                <p className="mt-1 text-sm text-[#5B6470]">
                                  Stock: {bike.stock}
                                </p>

                                <p className="mt-1 text-sm font-semibold text-[#1F2933]">
                                  Price: ${bikePrice}
                                </p>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="flex justify-end border-t border-[#C8BEAA] pt-4">
                    <button
                      type="button"
                      onClick={handleNextStep}
                      disabled={cart.length === 0}
                      className="w-full rounded-xl bg-red-500 px-8 py-3 font-bold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                    >
                      Next Step
                    </button>
                  </div>
                </>
              )}

              {step === 2 && (
                <>
                  <div className="mb-8">
                    <h2 className="text-2xl font-bold text-[#1F2933]">
                      2 Customer Details
                    </h2>
                  </div>

                  <div className="grid min-w-0 gap-4 md:grid-cols-2">
                    <input
                      name="name"
                      value={form.name}
                      onChange={handleChange}
                      type="text"
                      placeholder="Full Name"
                      className="block h-[54px] w-full min-w-0 max-w-full rounded-xl border border-[#C8BEAA] bg-white px-4 py-3 text-[#1F2933] outline-none"
                      required
                    />

                    <input
                      name="email"
                      value={form.email}
                      onChange={handleChange}
                      type="email"
                      placeholder="Email"
                      className="block h-[54px] w-full min-w-0 max-w-full rounded-xl border border-[#C8BEAA] bg-white px-4 py-3 text-[#1F2933] outline-none"
                      required
                    />
                  </div>

                  <input
                    name="phone"
                    value={form.phone}
                    onChange={handleChange}
                    type="tel"
                    placeholder="Phone Number"
                    className="block h-[54px] w-full min-w-0 max-w-full rounded-xl border border-[#C8BEAA] bg-white px-4 py-3 text-[#1F2933] outline-none"
                    required
                  />
{form.deliveryMethod === "delivery" && (
  <div>
    <input
      name="deliveryAddress"
      value={form.deliveryAddress}
      onChange={handleChange}
      type="text"
      placeholder="Delivery Address"
      className="block h-[54px] w-full min-w-0 max-w-full rounded-xl border border-[#C8BEAA] bg-white px-4 py-3 text-[#1F2933] outline-none"
    />

    <p className="mt-2 text-sm text-[#5B6470]">
      * If you don’t have your delivery address yet, no worries — we’ll get in
      touch closer to the date.
    </p>
  </div>
)}
                  <textarea
                    name="notes"
                    value={form.notes}
                    onChange={handleChange}
                    rows={3}
                    className="block w-full min-w-0 max-w-full rounded-xl border border-[#C8BEAA] bg-white px-4 py-3 text-[#1F2933] outline-none"
                    placeholder="Anything we should know?"
                  />

                  <div className="flex gap-3 border-t border-[#C8BEAA] pt-4">
                    <button
                      type="button"
                      onClick={handleBackStep}
                      className="w-full rounded-full border border-[#1F2933] px-6 py-4 font-semibold text-[#1F2933]"
                    >
                      Back
                    </button>

                    <button
                      type="button"
                      onClick={handleNextStep}
                      className="w-full rounded-full bg-red-500 px-6 py-4 font-semibold text-white transition hover:opacity-90"
                    >
                      Review Order
                    </button>
                  </div>
                </>
              )}

              {step === 3 && (
                <>
                  <div className="mb-8">
                    <h2 className="text-2xl font-bold text-[#1F2933]">
                      3 Review Order
                    </h2>
                  </div>

                  <div className="min-w-0 rounded-2xl border border-[#C8BEAA] bg-white p-5">
                    <p className="text-sm font-bold uppercase text-[#7A7468]">
                      Order Summary
                    </p>
<div className="mt-4 space-y-4">
                    <div className="rounded-xl border border-[#C8BEAA] bg-[#F8F7F2] p-5">
  <p className="text-sm font-bold uppercase tracking-wide text-[#7A7468]">
    Booking Details
  </p>

  <div className="mt-4 grid gap-4 md:grid-cols-2">

    <div>
      <p className="text-xs font-bold uppercase text-[#7A7468]">
        Full Name
      </p>
      <p className="mt-1 font-semibold text-[#1F2933]">
        {form.name}
      </p>
    </div>

    <div>
      <p className="text-xs font-bold uppercase text-[#7A7468]">
        Email
      </p>
      <p className="mt-1 break-words font-semibold text-[#1F2933]">
        {form.email}
      </p>
    </div>

    <div>
      <p className="text-xs font-bold uppercase text-[#7A7468]">
        Phone
      </p>
      <p className="mt-1 font-semibold text-[#1F2933]">
        {form.phone}
      </p>
    </div>

    <div>
      <p className="text-xs font-bold uppercase text-[#7A7468]">
        Rental Date
      </p>
      <p className="mt-1 font-semibold text-[#1F2933]">
        {form.startDate}
      </p>
    </div>

    <div>
      <p className="text-xs font-bold uppercase text-[#7A7468]">
        Pickup Time
      </p>
      <p className="mt-1 font-semibold text-[#1F2933]">
        {form.pickupTime}
      </p>
    </div>

    <div>
      <p className="text-xs font-bold uppercase text-[#7A7468]">
        Duration
      </p>
      <p className="mt-1 font-semibold text-[#1F2933]">
        {form.duration === "5hours"
          ? "5 Hours"
          : form.duration === "30"
          ? "1 Month"
          : `${form.duration} Day${form.duration === "1" ? "" : "s"}`}
      </p>
    </div>

  </div>

  <div className="mt-5 border-t border-[#C8BEAA] pt-4">
    <p className="text-xs font-bold uppercase text-[#7A7468]">
      Delivery Method
    </p>

    <p className="mt-1 font-bold text-[#1F2933]">
      {form.deliveryMethod === "delivery"
        ? "🚚 Free Delivery"
        : "📍 Self Pick-Up & Return"}
    </p>

    {form.deliveryMethod === "delivery" ? (
      <div className="mt-3">
        <p className="text-xs font-bold uppercase text-[#7A7468]">
          Delivery Address
        </p>

        <p className="mt-1 font-semibold text-[#1F2933]">
          {form.deliveryAddress.trim()
            ? form.deliveryAddress
            : "To be confirmed — we’ll contact you closer to the date."}
        </p>
      </div>
    ) : (
      <div className="mt-3">
        <p className="text-xs font-bold uppercase text-[#7A7468]">
          Pick-Up & Return Location
        </p>

        <p className="mt-1 font-semibold text-[#1F2933]">
          {form.pickupLocation}
        </p>
      </div>
    )}
  </div>

  {form.notes.trim() && (
    <div className="mt-5 border-t border-[#C8BEAA] pt-4">
      <p className="text-xs font-bold uppercase text-[#7A7468]">
        Notes
      </p>

      <p className="mt-1 whitespace-pre-wrap text-[#1F2933]">
        {form.notes}
      </p>
    </div>
  )}
</div>
                      {cart.map((item) => {
                        const itemPrice = getBikeRentalPrice(
                          item,
                          durationNumber
                        );
                        const itemTotal = itemPrice * item.quantity;

                        return (
                          <div
                            key={item._id}
                            className="flex flex-col gap-4 border-b border-[#C8BEAA] pb-4 last:border-b-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div className="flex min-w-0 items-center gap-4">
                              {item.image && (
                                <img
                                  src={item.image}
                                  alt={item.name}
                                  className="h-20 w-20 shrink-0 rounded-xl bg-white object-contain p-1"
                                />
                              )}

                              <div className="min-w-0">
                                <p className="font-bold text-[#1F2933]">
                                  {item.name}
                                </p>

                                <p className="break-words text-sm text-[#5B6470]">
                                  {form.duration === "5hours"
  ? "5 hours"
  : form.duration === "30"
  ? "1 month"
  : `${form.duration} day(s)`}{" "}
- ${itemPrice} × {item.quantity}
                                </p>

                                <button
                                  type="button"
                                  onClick={() => {
                                    removeFromCart(item._id);
                                    setStep(1);
                                  }}
                                  className="mt-2 rounded-full border border-red-500 px-4 py-2 text-xs font-bold text-red-500"
                                >
                                  Remove
                                </button>
                              </div>
                            </div>

                            <p className="font-bold text-[#1F2933]">
                              ${itemTotal}
                            </p>
                          </div>
                        );
                      })}

                      {form.surfboardRack && (
  <div className="flex items-center justify-between gap-4 border-b border-[#C8BEAA] pb-4">
    <p className="font-bold text-[#1F2933]">Surfboard Rack Add-on</p>
    <p className="font-bold text-[#1F2933]">${rackPrice}</p>
  </div>
)}

{form.childSeat && (
  <div className="flex items-center justify-between gap-4 border-b border-[#C8BEAA] pb-4">
    <p className="font-bold text-[#1F2933]">Child Seat Add-on</p>
    <p className="font-bold text-[#1F2933]">${childSeatPrice}</p>
  </div>
)}

{form.rearBasket && (
  <div className="flex items-center justify-between gap-4 border-b border-[#C8BEAA] pb-4">
    <p className="font-bold text-[#1F2933]">Rear Basket Add-on</p>
    <p className="font-bold text-[#1F2933]">${rearBasketPrice}</p>
  </div>
)}
                    </div>

                    <div className="mt-4 border-t border-[#C8BEAA] pt-4 text-right">
                      <p className="text-xl font-extrabold text-[#1F2933]">
                        Total: ${cartTotal}
                      </p>
                    </div>
                  </div>
                  <div className="rounded-2xl border-2 border-[#1F2933] bg-[#F8F7F2] p-5">
  <h3 className="text-xl font-extrabold text-[#1F2933]">
    How It Works
  </h3>

  <div className="mt-4 space-y-3 text-sm leading-relaxed text-[#5B6470]">
    <p>
      Once your booking is confirmed, you’ll receive an email with clear
      instructions on how to collect and return your e-bike.
    </p>

    <p>
      🚚 <strong className="text-[#1F2933]">Free Delivery:</strong>{" "}
      For multi-day hires with free delivery, simply let us know your preferred
      delivery address and time.
    </p>

    <p>
      📱 <strong className="text-[#1F2933]">Mobile Number:</strong>{" "}
      Please make sure you provide a valid mobile number that can receive SMS,
      as important access or collection details may be sent by text.
    </p>

    <p>
      📍 <strong className="text-[#1F2933]">Self Pick-Up & Drop-Off:</strong>{" "}
      If you’ve selected self pick-up & drop-off, don’t worry — we’ll send you
      simple step-by-step instructions.
    </p>

    <p className="pt-1 font-bold text-[#1F2933]">
      Then all you need to do is ride & enjoy! 🚲⚡
    </p>
  </div>
</div>
<div className="rounded-xl border border-[#C8BEAA] bg-white p-4">
  <div className="flex items-start gap-3">
    <input
      type="checkbox"
      id="termsAccepted"
      checked={termsAccepted}
      onChange={(e) => setTermsAccepted(e.target.checked)}
      className="mt-1 h-5 w-5 shrink-0"
    />

    <p className="text-sm leading-relaxed text-[#1F2933]">
      I have read and agree to the{" "}
      <button
        type="button"
        onClick={() => setTermsOpen(true)}
        className="font-bold underline underline-offset-2"
      >
        Rental Terms & Conditions
      </button>
      , including the $400 security bond authorisation.
    </p>
  </div>
</div>
                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={handleBackStep}
                      className="w-full rounded-full border border-[#1F2933] px-6 py-4 font-semibold text-[#1F2933]"
                    >
                      Back
                    </button>

                    <button
                      type="submit"
                      disabled={
  loadingPayment ||
  cart.length === 0 ||
  !termsAccepted
}
                      className="w-full rounded-full bg-[#1F2933] px-6 py-4 font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {loadingPayment
                        ? "Redirecting to payment..."
                        : "Pay & Book Now"}
                    </button>
                  </div>
                </>
              )}
            </form>
          </div>
        </div>

        <aside className="hidden rounded-3xl bg-white p-4 shadow-sm lg:block">
          <div className="sticky top-28">
            <img
              src="/images/rental-pricing.jpeg"
              alt="Wheely Good rental prices"
              className="w-full rounded-2xl object-cover"
            />

            <p className="mt-3 text-center text-sm font-semibold text-[#5B6470]">
              Prices include bike rental only. Surfboard rack is optional.
            </p>
          </div>
        </aside>
      </div>
    </div>
{termsOpen && (
  <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 px-4 py-6">
    <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">

      {/* HEADER */}
      <div className="flex items-center justify-between border-b border-[#C8BEAA] px-5 py-4 sm:px-6">
        <div>
          <h2 className="text-xl font-extrabold text-[#1F2933] sm:text-2xl">
            Rental Terms & Conditions
          </h2>

          <p className="mt-1 text-sm text-[#7A7468]">
            Wheely Good – E-Bike Rental Agreement
          </p>
        </div>

        <button
          type="button"
          onClick={() => setTermsOpen(false)}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#C8BEAA] text-2xl text-[#1F2933]"
          aria-label="Close terms and conditions"
        >
          ×
        </button>
      </div>

      {/* SCROLLABLE CONTENT */}
      <div className="overflow-y-auto px-5 py-5 text-sm leading-relaxed text-[#5B6470] sm:px-6">

        <div className="space-y-6">

          {/* 1 */}
          <section>
            <h3 className="text-lg font-bold text-[#1F2933]">
              1. Rental Period
            </h3>

            <div className="mt-2 space-y-2">
              <p>
                1.1 The rental begins on the agreed date and time and remains
                valid for the contracted period.
              </p>

              <p>
                1.2 The User may use the electric bicycle only during the
                established rental period, including any extensions previously
                approved.
              </p>

              <p>
                1.3 The bicycle must be returned to the agreed location at the
                end of the rental period, or as otherwise agreed between both
                parties.
              </p>

              <p>
                1.4 The User may return the bicycle earlier than the agreed
                time if the bicycle has a defect or is not suitable for use, or
                if the User decides not to continue with the rental.
              </p>

              <p>
                1.5 If the bicycle has a defect, Wheely Good will attempt to
                provide a replacement within a reasonable time. If this is not
                possible, a proportional refund based on hours of use will be
                issued. If the User simply decides not to continue the rental,
                no refund will be issued.
              </p>
            </div>
          </section>

          {/* 2 */}
          <section>
            <h3 className="text-lg font-bold text-[#1F2933]">
              2. Rental Payment
            </h3>

            <div className="mt-2 space-y-2">
              <p>
                2.1 The User agrees to pay the rental cost communicated at the
                time of booking.
              </p>

              <p>
                2.2 Payment must be made before or at the start of the rental
                period.
              </p>

              <div className="rounded-xl border border-[#C8BEAA] bg-[#F8F7F2] p-4">
                <p className="font-bold text-[#1F2933]">
                  2.3 Security Bond
                </p>

                <p className="mt-2">
                  A refundable AUD $400 security bond per booking will be
                  temporarily authorised on the payment card provided for the
                  rental.
                </p>

                <p className="mt-2">
                  This is not an additional rental charge and will be released
                  after the e-bike(s) and all included accessories are returned
                  and inspected, provided there is no damage, loss, theft,
                  missing items or other outstanding charges under this
                  Agreement.
                </p>

                <p className="mt-2">
                  Where applicable, Wheely Good may capture part or all of the
                  security bond to cover reasonable costs arising from damage,
                  loss, theft, missing accessories or other amounts payable
                  under this Agreement.
                </p>
              </div>

              <p className="font-bold text-[#1F2933]">
                2.4 Payment Method Authorisation
              </p>

              <p>
                By accepting this Agreement, the User authorises Wheely Good to
                securely store the payment method through its payment provider
                and, where reasonably required, charge that payment method for
                damage, loss, theft, missing accessories or other amounts
                payable under the terms of this Rental Agreement.
              </p>

              <p>
                Any such charges will be limited to reasonable costs associated
                with the rental and supported by appropriate evidence where
                applicable.
              </p>
            </div>
          </section>

          {/* 3 */}
          <section>
            <h3 className="text-lg font-bold text-[#1F2933]">
              3. Delivery and Pick-Up
            </h3>

            <div className="mt-2 space-y-2">
              <p>
                3.1 Wheely Good offers free delivery and pick-up within the
                Byron Bay central area.
              </p>

              <p>
                3.2 For areas outside Byron, including Ballina, Lennox Head,
                Bangalow, Brunswick Heads and Ocean Shores, an additional
                distance fee may apply.
              </p>

              <p>
                3.3 The User must provide the correct address and be available
                at the agreed time.
              </p>

              <p>
                3.4 All delivery or pick-up must be arranged in advance.
              </p>
            </div>
          </section>

          {/* 4 */}
          <section>
            <h3 className="text-lg font-bold text-[#1F2933]">
              4. Assumption of Risks
            </h3>

            <div className="mt-2 space-y-2">
              <p>
                Riding an e-bike involves inherent risks, including collisions,
                falls, weather and terrain conditions.
              </p>

              <p>
                By renting the bicycle, the User acknowledges and accepts these
                risks.
              </p>
            </div>
          </section>

          {/* 5 */}
          <section>
            <h3 className="text-lg font-bold text-[#1F2933]">
              5. Liability Waiver
            </h3>

            <div className="mt-2 space-y-2">
              <p>
                The User releases Wheely Good and its owners/agents from
                liability for personal injuries occurring during the use of the
                bicycle, damage or loss of personal belongings, and traffic
                fines or infringements.
              </p>

              <p>
                The User is responsible for riding in accordance with NSW laws.
              </p>
            </div>
          </section>

          {/* 6 */}
          <section>
            <h3 className="text-lg font-bold text-[#1F2933]">
              6. User Responsibilities
            </h3>

            <div className="mt-2 space-y-2">
              <p>The User agrees to:</p>

              <ul className="list-disc space-y-1 pl-5">
                <li>Wear a helmet at all times.</li>
                <li>Follow traffic rules and speed limits.</li>
                <li>Inspect the bicycle before use and report any issues.</li>
                <li>
                  Use the bicycle responsibly and avoid dangerous behaviour.
                </li>
              </ul>

              <p>
                The User declares that they are physically capable of operating
                the bicycle and are 14 years old or older.
              </p>
            </div>
          </section>

          {/* 7 */}
          <section>
            <h3 className="text-lg font-bold text-[#1F2933]">
              7. Damage, Loss or Theft
            </h3>

            <div className="mt-2 space-y-2">
              <p>
                7.1 The User is fully responsible for the bicycle during the
                rental period.
              </p>

              <p>
                7.2 In case of damage, the User will cover repair costs.
              </p>

              <p>
                7.3 In the event of loss, theft, or damage beyond economical
                repair, the User agrees to pay the full replacement value of
                the bicycle (AUD $1,200) and the replacement cost of any
                accessories that are lost or not returned.
              </p>

              <p>
                7.4 Any charges for damage, loss, or replacement will be
                supported by reasonable evidence where appropriate, including
                photographs, repair quotations, or replacement invoices.
              </p>
            </div>
          </section>

          {/* 8 */}
          <section>
            <h3 className="text-lg font-bold text-[#1F2933]">
              8. Cancellations and Refunds
            </h3>

            <div className="mt-2 space-y-2">
              <p>
                Refunds apply only as stated in Section 1.5.
              </p>

              <p>
                Cancellations before the rental begins may receive a partial or
                full refund, at the discretion of Wheely Good.
              </p>
            </div>
          </section>

          {/* 9 */}
          <section>
            <h3 className="text-lg font-bold text-[#1F2933]">
              9. Governing Law
            </h3>

            <p className="mt-2">
              This agreement is governed by the laws of the state of New South
              Wales (NSW), Australia.
            </p>
          </section>

          <div className="rounded-xl bg-[#F8F7F2] p-4 font-semibold text-[#1F2933]">
            By accepting the Rental Terms & Conditions during checkout, the
            User acknowledges having read and understood the terms and
            conditions of the rental.
          </div>

        </div>
      </div>

      {/* FOOTER */}
      <div className="border-t border-[#C8BEAA] p-4 sm:px-6">
        <button
          type="button"
          onClick={() => setTermsOpen(false)}
          className="w-full rounded-xl bg-[#1F2933] px-6 py-3 font-bold text-white"
        >
          Close
        </button>
      </div>

    </div>
  </div>
)}
    {modalBike && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
        <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-xl">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-2xl font-bold text-[#1F2933]">
              {modalBike.name}
            </h3>

            <button
              type="button"
              onClick={() => setModalBike(null)}
              className="text-2xl text-[#5B6470]"
            >
              ×
            </button>
          </div>

          {modalBike.image && (
            <img
              src={modalBike.image}
              alt={modalBike.name}
              className="mx-auto h-56 w-full object-contain"
            />
          )}

          <div className="mt-6 border-t border-[#C8BEAA] pt-4">
            <h4 className="font-bold text-[#1F2933]">Price Summary</h4>

            <p className="mt-2 text-[#5B6470]">Bike rental package</p>

            <p className="mt-2 font-semibold text-[#1F2933]">
              Total: ${getBikeRentalPrice(modalBike, durationNumber)}
            </p>
          </div>

          <div className="mt-6 border-t border-[#C8BEAA] pt-4">
            <p className="font-semibold text-[#1F2933]">
              Available: {modalBike.stock}
            </p>

            <p className="mt-2 text-sm text-[#5B6470]">
              You can add multiple bikes depending on stock.
            </p>
          </div>

          <button
            type="button"
            onClick={() => addToCart(modalBike)}
            className="mt-6 w-full rounded-xl bg-[#1F2933] px-6 py-4 font-bold text-white"
          >
            Add to Cart
          </button>
        </div>
      </div>
    )}
  </main>
);
}

export default function BookingPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F8F7F2] p-10 text-[#1F2933]">
          Loading...
        </div>
      }
    >
      <BookingContent />
    </Suspense>
  );
}