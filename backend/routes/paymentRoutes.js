const express = require("express");
const Stripe = require("stripe");
const Bike = require("../models/Bike");
const Booking = require("../models/Booking");
const Setting = require("../models/Setting");


const router = express.Router();

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

const WHEELY_GOOD_LOCATION = {
  lat: -28.6567,
  lng: 153.6129,
};

const getDistanceKm = (lat1, lng1, lat2, lng2) => {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
};

const getShopShipping = (distanceKm) => {
  if (distanceKm <= 20) {
    return {
      shippingPrice: 0,
      shippingLabel: "Byron Shire delivery — Assembled Bike Delivery",
      deliveryEstimate: "Same day if ordered before 10:00 AM",
    };
  }

  if (distanceKm <= 50) {
    return {
      shippingPrice: 120,
      shippingLabel: "Assembled Bike Delivery",
      deliveryEstimate: "1–2 business days",
    };
  }

  return {
    shippingPrice: 200,
    shippingLabel: "Box shipping",
    deliveryEstimate: "3–7 business days",
  };
};

const getRentalPrice = (bike, totalDays, isFiveHourRental = false) => {
  if (isFiveHourRental) return 55;

  if (totalDays === 1) return Number(bike.rentalPrices?.day1 || 0);
  if (totalDays === 2) return Number(bike.rentalPrices?.day2 || 0);
  if (totalDays === 3) return Number(bike.rentalPrices?.day3 || 0);
  if (totalDays === 4) return Number(bike.rentalPrices?.day4 || 0);
  if (totalDays === 5) return Number(bike.rentalPrices?.day5 || 0);
  if (totalDays === 6) return Number(bike.rentalPrices?.day6 || 0);
  if (totalDays === 7) return Number(bike.rentalPrices?.day7 || 0);
  if (totalDays === 30) return Number(bike.rentalPrices?.month || 0);

  return 0;
};
const dateTimeToStamp = (dateString, timeString = "00:00") => {
  const [year, month, day] = dateString.split("-").map(Number);
  const [hour, minute] = timeString.split(":").map(Number);

  return Date.UTC(
    year,
    month - 1,
    day,
    hour || 0,
    minute || 0,
    0,
    0
  );
};

const addDaysToDate = (dateString, days) => {
  const [year, month, day] = dateString.split("-").map(Number);

  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + days);

  return date.toISOString().split("T")[0];
};
router.post("/calculate-shop-shipping", async (req, res) => {
  try {
    const { lat, lng } = req.body;

    if (lat === undefined || lng === undefined) {
      return res.status(400).json({ error: "lat and lng are required" });
    }

    const customerLat = Number(lat);
    const customerLng = Number(lng);

    if (Number.isNaN(customerLat) || Number.isNaN(customerLng)) {
      return res.status(400).json({ error: "Invalid coordinates" });
    }

    const distanceKm = getDistanceKm(
      WHEELY_GOOD_LOCATION.lat,
      WHEELY_GOOD_LOCATION.lng,
      customerLat,
      customerLng
    );

    const shipping = getShopShipping(distanceKm);

    res.status(200).json({
      distanceKm: Number(distanceKm.toFixed(1)),
      ...shipping,
    });
  } catch (error) {
    console.error("Calculate shop shipping error:", error);
    res.status(500).json({
      error: "Error calculating shipping",
      details: error.message,
    });
  }
});

router.post("/create-checkout-session", async (req, res) => {
  try {
    const {
      bikeId,
      deliveryMethod = "pickup",
      deliveryAddress = "",
      lat,
      lng,
    } = req.body;

    if (!bikeId) {
      return res.status(400).json({ error: "bikeId is required" });
    }

    const bike = await Bike.findById(bikeId);

    if (!bike) {
      return res.status(404).json({ error: "Bike not found" });
    }

    if (bike.category !== "shop") {
      return res.status(400).json({ error: "This bike is not for sale" });
    }

    let shippingPrice = 0;
    let shippingLabel = "Local Pickup";
    let deliveryEstimate = "Pickup from Wheely Good";
    let distanceKm = 0;

    if (deliveryMethod === "delivery") {
      if (!deliveryAddress || lat === undefined || lng === undefined) {
        return res.status(400).json({
          error: "Delivery address and coordinates are required",
        });
      }

      const customerLat = Number(lat);
      const customerLng = Number(lng);

      if (Number.isNaN(customerLat) || Number.isNaN(customerLng)) {
        return res.status(400).json({ error: "Invalid delivery coordinates" });
      }

      distanceKm = getDistanceKm(
        WHEELY_GOOD_LOCATION.lat,
        WHEELY_GOOD_LOCATION.lng,
        customerLat,
        customerLng
      );

      const shipping = getShopShipping(distanceKm);

      shippingPrice = shipping.shippingPrice;
      shippingLabel = shipping.shippingLabel;
      deliveryEstimate = shipping.deliveryEstimate;
    }

    const lineItems = [
      {
        price_data: {
          currency: "aud",
          product_data: {
            name: bike.name,
            description: bike.model || bike.description,
            images: bike.image ? [bike.image] : [],
          },
          unit_amount: Math.round(Number(bike.price) * 100),
        },
        quantity: 1,
      },
    ];

    if (shippingPrice > 0) {
      lineItems.push({
        price_data: {
          currency: "aud",
          product_data: {
            name: shippingLabel,
            description: deliveryEstimate,
          },
          unit_amount: Math.round(Number(shippingPrice) * 100),
        },
        quantity: 1,
      });
    }

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      mode: "payment",
      line_items: lineItems,
      allow_promotion_codes: true,

      metadata: {
        type: "shop",
        bikeId: bike._id.toString(),
        bikeName: bike.name,
        deliveryMethod,
        deliveryAddress,
        distanceKm: String(Number(distanceKm.toFixed(1))),
        shippingPrice: String(shippingPrice),
        shippingLabel,
        deliveryEstimate,
      },

      success_url: `${process.env.FRONTEND_URL}/success`,
      cancel_url: `${process.env.FRONTEND_URL}/shop`,
    });

    res.status(200).json({ url: session.url });
  } catch (error) {
    console.error("Stripe checkout error:", error);
    res.status(500).json({
      error: "Error creating checkout session",
      details: error.message,
    });
  }
});

router.post("/create-booking-checkout", async (req, res) => {
  try {
    const {
      items,
      name,
      email,
      phone,
      deliveryMethod = "pickup",
deliveryAddress = "",
termsAccepted = false,
      startDate,
      endDate,
      pickupTime = "",
      returnTime = "",
pickupLocation = "88-94 Centennial Cct, Byron Bay NSW 2481",
  duration,

  surfboardRack = false,
  childSeat = false,
  rearBasket = false,

  notes = "",
} = req.body;
if (termsAccepted !== true) {
  return res.status(400).json({
    error: "Rental Terms & Conditions must be accepted",
  });
}
    if (!items?.length || !name || !email || !phone || !startDate || !endDate) {
      return res.status(400).json({ error: "Missing required booking fields" });
    }

    const dateParts = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Australia/Sydney",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
}).formatToParts(new Date());

const year = dateParts.find((p) => p.type === "year").value;
const month = dateParts.find((p) => p.type === "month").value;
const day = dateParts.find((p) => p.type === "day").value;

const todayString = `${year}-${month}-${day}`;
const today = new Date(`${todayString}T00:00:00Z`);

const tomorrow = addDaysToDate(todayString, 1);

if (
  deliveryMethod === "delivery" &&
  startDate < tomorrow
) {
  return res.status(400).json({
    error: "Delivery is only available from the next day.",
  });
}

    const start = new Date(startDate);
    const end = new Date(endDate);

    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      return res.status(400).json({ error: "Invalid dates" });
    }

    if (start < today) {
      return res.status(400).json({ error: "Start date cannot be in the past" });
    }

    if (end < start) {
      return res.status(400).json({ error: "End date must be after start date" });
    }
// Validate rental accessories availability
const requestedAccessories = [
  {
    selected: surfboardRack,
    key: "surfboardRackEnabled",
    label: "Surfboard Rack",
  },
  {
    selected: childSeat,
    key: "childSeatEnabled",
    label: "Child Seat",
  },
  {
    selected: rearBasket,
    key: "rearBasketEnabled",
    label: "Rear Basket",
  },
];

for (const accessory of requestedAccessories) {
  if (!accessory.selected) continue;

  const setting = await Setting.findOne({
    key: accessory.key,
  });

  if (setting && setting.value !== 1) {
    return res.status(400).json({
      error: `${accessory.label} is currently unavailable. Please refresh the booking page.`,
    });
  }
}
    const isFiveHourRental = duration === "5hours";

let totalDays = 0;

if (!isFiveHourRental) {
  const diffTime = end.getTime() - start.getTime();

  totalDays =
    Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;

  if (![1, 2, 3, 4, 5, 6, 7, 30].includes(totalDays)) {
    return res.status(400).json({
      error: "Invalid rental duration",
    });
  }
}
let requestedStart;
let requestedEnd;

if (isFiveHourRental) {
  requestedStart = dateTimeToStamp(startDate, pickupTime);
  requestedEnd = requestedStart + 5 * 60 * 60 * 1000;
} else {
  requestedStart = dateTimeToStamp(startDate, "00:00");

  const endDateExclusive = addDaysToDate(endDate, 1);

  requestedEnd = dateTimeToStamp(
    endDateExclusive,
    "00:00"
  );
}

const existingBookings = await Booking.find({
  paymentStatus: "paid",
  status: "confirmed",
});
    const rackPrices = {
      1: 15,
      2: 30,
      3: 45,
      4: 45,
      5: 45,
      6: 45,
      7: 45,
      30: 45,
    };

    const bookingItems = [];
    const lineItems = [];
    let amountTotal = 0;

    for (const item of items) {
      const bike = await Bike.findById(item.bikeId);
      const requestedQuantity = Number(item.quantity || 1);

      if (!bike) {
        return res.status(404).json({ error: "Bike not found" });
      }

      if (bike.category !== "rent") {
        return res.status(400).json({ error: `${bike.name} is not for rent` });
      }

      if (bike.isActive === false) {
        return res.status(400).json({ error: `${bike.name} is not available` });
      }

      if (!requestedQuantity || requestedQuantity < 1) {
        return res.status(400).json({ error: "Invalid quantity" });
      }

      let reservedQuantity = 0;

for (const booking of existingBookings) {
  let bookingStart;
  let bookingEnd;

  if (booking.rentalType === "5hours") {
    bookingStart = dateTimeToStamp(
      booking.startDate,
      booking.pickupTime || "00:00"
    );

    if (booking.endDate && booking.returnTime) {
      bookingEnd = dateTimeToStamp(
        booking.endDate,
        booking.returnTime
      );
    } else {
      bookingEnd =
        bookingStart + 5 * 60 * 60 * 1000;
    }
  } else {
    bookingStart = dateTimeToStamp(
      booking.startDate,
      "00:00"
    );

    const bookingEndExclusive = addDaysToDate(
      booking.endDate,
      1
    );

    bookingEnd = dateTimeToStamp(
      bookingEndExclusive,
      "00:00"
    );
  }

  const overlaps =
    bookingStart < requestedEnd &&
    bookingEnd > requestedStart;

  if (!overlaps) continue;

  for (const bookedItem of booking.items || []) {
    if (String(bookedItem.bikeId) === String(bike._id)) {
      reservedQuantity += Number(bookedItem.quantity || 0);
    }
  }
}

const availableStock = Math.max(
  0,
  Number(bike.stock) - reservedQuantity
);

if (availableStock < requestedQuantity) {
  return res.status(409).json({
    error: `Sorry, only ${availableStock} ${bike.name} available for this rental period`,
  });
}

const rentalPrice = getRentalPrice(
  bike,
  totalDays,
  isFiveHourRental
);
      if (!rentalPrice || rentalPrice <= 0) {
        return res.status(400).json({
          error: `${bike.name} does not have a valid price for this duration`,
        });
      }

      const itemTotal = rentalPrice * requestedQuantity;
      amountTotal += itemTotal;

      bookingItems.push({
        bikeId: bike._id.toString(),
        bikeName: bike.name,
        quantity: requestedQuantity,
        rentalPrice,
        total: itemTotal,
      });

      lineItems.push({
        price_data: {
          currency: "aud",
          product_data: {
            name: `${bike.name} rental`,
            description: isFiveHourRental
  ? "5 hour rental"
  : totalDays === 30
  ? "1 month rental"
  : `${totalDays} day rental`,
            images: bike.image ? [bike.image] : [],
          },
          unit_amount: Math.round(rentalPrice * 100),
        },
        quantity: requestedQuantity,
      });
    }

    const accessoryPrice = isFiveHourRental
  ? 15
  : rackPrices[totalDays] || 0;

const rackPrice = surfboardRack ? accessoryPrice : 0;
const childSeatPrice = childSeat ? accessoryPrice : 0;
const rearBasketPrice = rearBasket ? accessoryPrice : 0;

   const accessories = [
  {
    enabled: surfboardRack,
    name: "Surfboard Rack Add-on",
    price: rackPrice,
  },
  {
    enabled: childSeat,
    name: "Child Seat Add-on",
    price: childSeatPrice,
  },
  {
    enabled: rearBasket,
    name: "Rear Basket Add-on",
    price: rearBasketPrice,
  },
];

for (const accessory of accessories) {
  if (!accessory.enabled) continue;

  amountTotal += accessory.price;

  lineItems.push({
    price_data: {
      currency: "aud",
      product_data: {
  name: accessory.name,
  description: isFiveHourRental
    ? `${accessory.name} for 5 hour rental`
    : totalDays === 30
    ? `${accessory.name} for 1 month rental`
    : `${accessory.name} for ${totalDays} day rental`,
},
      unit_amount: Math.round(accessory.price * 100),
    },
    quantity: 1,
  });
}

const session = await stripe.checkout.sessions.create({
  payment_method_types: ["card"],
  mode: "payment",

  customer_email: email,
  customer_creation: "always",

  payment_intent_data: {
    setup_future_usage: "off_session",
  },

  line_items: lineItems,

  metadata: {
    type: "booking",

    customerName: name,
    customerEmail: email,
    customerPhone: phone,

    deliveryMethod,
    deliveryAddress,
    termsAccepted: String(Boolean(termsAccepted)),

    startDate,
    endDate,
    pickupTime,
    returnTime,
    pickupLocation,
    notes,

    duration: String(duration),
    rentalType: isFiveHourRental ? "5hours" : "days",
    totalDays: String(totalDays),

    bookingItems: JSON.stringify(bookingItems),

    surfboardRack: String(Boolean(surfboardRack)),
    childSeat: String(Boolean(childSeat)),
    rearBasket: String(Boolean(rearBasket)),

    rackPrice: String(rackPrice),
    childSeatPrice: String(childSeatPrice),
    rearBasketPrice: String(rearBasketPrice),
    accessoryPrice: String(accessoryPrice),

        amountTotal: String(amountTotal),
  },

  success_url: `${process.env.FRONTEND_URL}/success?type=booking`,
  cancel_url: `${process.env.FRONTEND_URL}/booking`,
});

res.status(200).json({ url: session.url });
  } catch (error) {
    console.error("Stripe booking checkout error:", error);
    res.status(500).json({
      error: "Error creating booking checkout session",
      details: error.message,
    });
  }
});

module.exports = router;