require("dotenv").config();

const dns = require("dns");
dns.setDefaultResultOrder("ipv4first");


const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const nodemailer = require("nodemailer");
const { Resend } = require("resend");
const resend = new Resend(process.env.RESEND_API_KEY);
const Stripe = require("stripe");
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);


const adminRoutes = require("./routes/adminRoutes");
const authMiddleware = require("./middleware/authMiddleware");
const Booking = require("./models/Booking");
const Bike = require("./models/Bike");
const uploadRoutes = require("./routes/uploadRoutes");
const paymentRoutes = require("./routes/paymentRoutes");
const paypalRoutes = require("./routes/paypalRoutes");
const stripeWebhookRoutes = require("./routes/stripeWebhookRoutes");
const heroRoutes = require("./routes/heroRoutes");

const app = express();

app.use("/", stripeWebhookRoutes);

// 🧠 Middlewares
app.use(cors());
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));

// 🔌 Routes

app.use("/admin", adminRoutes);
app.use("/upload", uploadRoutes);
app.use("/payment", paymentRoutes);
app.use("/payment/paypal", paypalRoutes);
app.use("/api/orders", require("./routes/orderRoutes"));
app.use("/api/settings", require("./routes/settingRoutes"));
app.use("/api/hero", heroRoutes);

// 📧 MAIL CONFIGv
// 📧 MAIL CONFIG
const mailTransporter = nodemailer.createTransport({
  host: "smtp.gmail.com",
  port: 587,
  secure: false,
  family: 4,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
  connectionTimeout: 10000,
  greetingTimeout: 10000,
  socketTimeout: 10000,
});

// 🏠 Test endpoint
app.get("/", (req, res) => {
  res.send("Backend WheelyGood running 🚴");
});
app.get("/test-email", async (req, res) => {
  try {
    const data = await resend.emails.send({
      from: "onboarding@resend.dev",
      to: process.env.OWNER_EMAIL,
      subject: "WheelyGood Test Email 🚴",
      html: "<h2>Resend is working ✅</h2>",
    });

    res.json({
      message: "Test email sent ✅",
      data,
    });
  } catch (error) {
    console.error("RESEND ERROR:", error);

    res.status(500).json({
      message: "Email test failed",
      error: error.message,
    });
  }
});
// =========================
// 🚲 CHECK RENTAL AVAILABILITY
// =========================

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

app.post("/booking/availability", async (req, res) => {
  try {
    const { startDate, pickupTime, duration } = req.body;

    if (!startDate || !duration) {
      return res.status(400).json({
        message: "Start date and duration are required",
      });
    }

    const isFiveHourRental = duration === "5hours";

    if (isFiveHourRental && !pickupTime) {
      return res.status(400).json({
        message: "Pickup time is required for 5 hour rentals",
      });
    }

    if (
      !isFiveHourRental &&
      ![1, 2, 3, 4, 5, 6, 7, 30].includes(Number(duration))
    ) {
      return res.status(400).json({
        message: "Invalid rental duration",
      });
    }

    let requestedStart;
    let requestedEnd;

    // 5 HOUR RENTAL
    if (isFiveHourRental) {
      requestedStart = dateTimeToStamp(startDate, pickupTime);
      requestedEnd = requestedStart + 5 * 60 * 60 * 1000;
    }

    // DAY RENTAL
    else {
      requestedStart = dateTimeToStamp(startDate, "00:00");

      const endDateExclusive = addDaysToDate(
        startDate,
        Number(duration)
      );

      requestedEnd = dateTimeToStamp(
        endDateExclusive,
        "00:00"
      );
    }

    const bikes = await Bike.find({
      category: "rent",
      isActive: { $ne: false },
    }).sort({ createdAt: -1 });

    const bookings = await Booking.find({
      paymentStatus: "paid",
      status: "confirmed",
    });

    const availability = bikes.map((bike) => {
      let reservedQuantity = 0;

      for (const booking of bookings) {
        let bookingStart;
        let bookingEnd;

        // EXISTING 5 HOUR BOOKING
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
        }

        // EXISTING DAY BOOKING
        else {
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

        // Check whether the two rental periods overlap
        const overlaps =
          bookingStart < requestedEnd &&
          bookingEnd > requestedStart;

        if (!overlaps) continue;

        for (const item of booking.items || []) {
          if (String(item.bikeId) === String(bike._id)) {
            reservedQuantity += Number(item.quantity || 0);
          }
        }
      }

      const physicalStock = Number(bike.stock || 0);

      const availableStock = Math.max(
        0,
        physicalStock - reservedQuantity
      );

      return {
        ...bike.toObject(),

        physicalStock,
        reservedQuantity,

        // Frontend can continue using bike.stock
        stock: availableStock,
      };
    });

    res.status(200).json({
      bikes: availability.filter((bike) => bike.stock > 0),
    });
  } catch (error) {
    console.error("Availability error:", error);

    res.status(500).json({
      message: "Error checking rental availability",
      error: error.message,
    });
  }
});
// 📝 POST booking
app.post("/booking", async (req, res) => {
  try {
    const { name, email, phone, bikeId, startDate, endDate, notes } = req.body;

    // ✅ Required fields
    if (!name || !email || !phone || !bikeId || !startDate || !endDate) {
      return res.status(400).json({ message: "Missing required fields" });
    }

    // ✅ Email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ message: "Invalid email" });
    }

    // ✅ Phone validation
    if (phone.replace(/\D/g, "").length < 8) {
      return res.status(400).json({ message: "Invalid phone number" });
    }

    // ✅ Check bike exists and is active
    const bike = await Bike.findById(bikeId);

    if (!bike) {
      return res.status(404).json({ message: "Bike not found" });
    }

    if (!bike.isActive) {
      return res.status(400).json({
        message: "This bike is not available",
      });
    }

    // ✅ Date validation
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const start = new Date(startDate);
    const end = new Date(endDate);

    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      return res.status(400).json({ message: "Invalid dates" });
    }

    if (start < today) {
      return res.status(400).json({
        message: "Start date cannot be in the past",
      });
    }

    if (end < start) {
      return res.status(400).json({
        message: "End date must be after start date",
      });
    }

    // ✅ Calculate days and price
    const diffTime = end.getTime() - start.getTime();
    const totalDays =
      Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;

    if (totalDays < 1) {
      return res.status(400).json({
        message: "Invalid rental duration",
      });
    }

    if (totalDays > 30) {
      return res.status(400).json({
        message: "Maximum rental duration is 30 days",
      });
    }

    const totalPrice = totalDays * bike.price;

    // ✅ Save booking
    const booking = await Booking.create({
      name,
      email,
      phone,
      bike: bike.name,
      bikeId: bike._id.toString(),
      startDate,
      endDate,
      totalDays,
      totalPrice,
      notes: notes || "",
    });

    // =========================
    // 📧 EMAIL AL CLIENTE
    // =========================
  await resend.emails.send({
  from: "WheelyGood <bookings@wheelygoodrides.com.au>",
  to: email,
  subject: "Your booking request has been received 🚴",
  html: `
    <h2>Hi ${name}!</h2>
    <p>Your request for <strong>${bike.name}</strong> has been received.</p>
    <p>We will confirm availability and get back to you shortly.</p>

    <br/>

    <p><strong>Dates:</strong> ${startDate} → ${endDate}</p>
    <p><strong>Total days:</strong> ${totalDays}</p>

    <br/>

    <p>Thanks for choosing WheelyGood 🚴</p>
  `,
});

    // =========================
    // 📧 EMAIL AL DUEÑO
    // =========================
    await resend.emails.send({
     from: "WheelyGood <bookings@wheelygoodrides.com.au>",
      to: process.env.OWNER_EMAIL,
      subject: "New booking request 🚨",      html: `
        <h2>New Booking Request</h2>
        <p><strong>Name:</strong> ${name}</p>
        <p><strong>Email:</strong> ${email}</p>
        <p><strong>Phone:</strong> ${phone}</p>
        <p><strong>Bike:</strong> ${bike.name}</p>
        <p><strong>Dates:</strong> ${startDate} → ${endDate}</p>
        <p><strong>Total days:</strong> ${totalDays}</p>
        <p><strong>Total price:</strong> $${totalPrice}</p>
        <p><strong>Notes:</strong> ${notes || "-"}</p>
      `,
    });

    res.status(201).json({
      message: "Request saved and emails sent",
      data: booking,
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Error saving request",
      error: error.message,
    });
  }
});

// 📋 GET bookings (protegido)
app.get("/booking", authMiddleware, async (req, res) => {
  try {
    const bookings = await Booking.find().sort({ createdAt: -1 });
    res.status(200).json(bookings);
  } catch (error) {
    res.status(500).json({
      message: "Error fetching bookings",
      error: error.message,
    });
  }
});
// =========================
// 💳 AUTHORIZE SECURITY BOND
// =========================
app.post(
  "/booking/:id/bond/authorize",
  authMiddleware,
  async (req, res) => {
    try {
      const booking = await Booking.findById(req.params.id);

      if (!booking) {
        return res.status(404).json({
          message: "Booking not found",
        });
      }

      if (booking.paymentStatus !== "paid") {
        return res.status(400).json({
          message: "Booking must be paid before authorizing the bond",
        });
      }

      if (!booking.stripeCustomerId || !booking.stripePaymentMethodId) {
        return res.status(400).json({
          message: "No saved Stripe payment method found for this booking",
        });
      }

      if (booking.bondStatus === "authorized") {
        return res.status(400).json({
          message: "Security bond is already authorized",
        });
      }

      const paymentIntent = await stripe.paymentIntents.create({
        amount: 40000, // $400 AUD
        currency: "aud",

        customer: booking.stripeCustomerId,
        payment_method: booking.stripePaymentMethodId,

        payment_method_types: ["card"],

        capture_method: "manual",
        confirm: true,
        off_session: true,

        description: `Security bond for booking ${booking._id}`,

        metadata: {
          type: "security_bond",
          bookingId: booking._id.toString(),
          customerEmail: booking.customerEmail,
        },
      });

      if (paymentIntent.status !== "requires_capture") {
        booking.bondStatus = "failed";
        booking.bondFailureReason = `Unexpected Stripe status: ${paymentIntent.status}`;

        await booking.save();

        return res.status(400).json({
          message: "Bond authorization was not completed",
          stripeStatus: paymentIntent.status,
        });
      }

      booking.bondPaymentIntentId = paymentIntent.id;
      booking.bondStatus = "authorized";
      booking.bondAmount = 400;
      booking.bondCapturedAmount = 0;
      booking.bondAuthorizedAt = new Date();
      booking.bondFailureReason = "";

      await booking.save();

      res.status(200).json({
        message: "Security bond authorized successfully",
        booking,
      });
    } catch (error) {
      console.error("Bond authorization error:", error);

      res.status(500).json({
        message: "Error authorizing security bond",
        error: error.message,
      });
    }
  }
);
// =========================
// ✅ RELEASE SECURITY BOND
// =========================
app.post(
  "/booking/:id/bond/release",
  authMiddleware,
  async (req, res) => {
    try {
      const booking = await Booking.findById(req.params.id);

      if (!booking) {
        return res.status(404).json({
          message: "Booking not found",
        });
      }

      if (booking.bondStatus !== "authorized") {
        return res.status(400).json({
          message: "Security bond is not currently authorized",
        });
      }

      if (!booking.bondPaymentIntentId) {
        return res.status(400).json({
          message: "No Stripe bond authorization found",
        });
      }

      const paymentIntent = await stripe.paymentIntents.cancel(
        booking.bondPaymentIntentId
      );

      booking.bondStatus = "released";
      booking.bondReleasedAt = new Date();
      booking.bondFailureReason = "";

      await booking.save();

      res.status(200).json({
        message: "Security bond released successfully",
        stripeStatus: paymentIntent.status,
        booking,
      });
    } catch (error) {
      console.error("Bond release error:", error);

      res.status(500).json({
        message: "Error releasing security bond",
        error: error.message,
      });
    }
  }
);
// =========================
// 💰 CAPTURE SECURITY BOND
// =========================
app.post(
  "/booking/:id/bond/capture",
  authMiddleware,
  async (req, res) => {
    try {
      const booking = await Booking.findById(req.params.id);

      if (!booking) {
        return res.status(404).json({
          message: "Booking not found",
        });
      }

      if (booking.bondStatus !== "authorized") {
        return res.status(400).json({
          message: "Security bond is not currently authorized",
        });
      }

      if (!booking.bondPaymentIntentId) {
        return res.status(400).json({
          message: "No Stripe bond authorization found",
        });
      }

      const amount = Number(req.body.amount);

      if (!amount || amount <= 0) {
        return res.status(400).json({
          message: "Enter a valid amount to capture",
        });
      }

      if (amount > booking.bondAmount) {
        return res.status(400).json({
          message: `Maximum bond amount is $${booking.bondAmount}`,
        });
      }

      const amountInCents = Math.round(amount * 100);

      const paymentIntent = await stripe.paymentIntents.capture(
        booking.bondPaymentIntentId,
        {
          amount_to_capture: amountInCents,
        }
      );

      booking.bondStatus = "captured";
      booking.bondCapturedAmount = amount;
      booking.bondCapturedAt = new Date();
      booking.bondFailureReason = "";

      await booking.save();

      res.status(200).json({
        message: `Security bond capture successful: $${amount}`,
        stripeStatus: paymentIntent.status,
        booking,
      });
    } catch (error) {
      console.error("Bond capture error:", error);

      res.status(500).json({
        message: "Error capturing security bond",
        error: error.message,
      });
    }
  }
);
// 🚲 CREATE bike
app.post("/bikes", authMiddleware, async (req, res) => {
  try {
    const bike = await Bike.create(req.body);

    res.status(201).json({
      message: "Bike created successfully",
      data: bike,
    });
  } catch (error) {
    res.status(500).json({
      message: "Error creating bike",
      error: error.message,
    });
  }
});

// 📋 GET all bikes
app.get("/bikes", async (req, res) => {
  try {
    const bikes = await Bike.find().sort({ createdAt: -1 });
    res.status(200).json(bikes);
  } catch (error) {
    res.status(500).json({
      message: "Error fetching bikes",
      error: error.message,
    });
  }
});

// 📋 GET single bike
app.get("/bikes/:id", async (req, res) => {
  try {
    const bike = await Bike.findById(req.params.id);

    if (!bike) {
      return res.status(404).json({
        message: "Bike not found",
      });
    }

    res.status(200).json(bike);
  } catch (error) {
    res.status(500).json({
      message: "Error fetching bike",
      error: error.message,
    });
  }
});

// ✏️ UPDATE bike
app.put("/bikes/:id", authMiddleware, async (req, res) => {
  try {
    const bike = await Bike.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
    });

    res.status(200).json({
      message: "Bike updated",
      data: bike,
    });
  } catch (error) {
    res.status(500).json({
      message: "Error updating bike",
      error: error.message,
    });
  }
});

// ❌ DELETE bike
app.delete("/bikes/:id", authMiddleware, async (req, res) => {
  try {
    await Bike.findByIdAndDelete(req.params.id);

    res.status(200).json({
      message: "Bike deleted",
    });
  } catch (error) {
    res.status(500).json({
      message: "Error deleting bike",
      error: error.message,
    });
  }
});

// 🔌 MongoDB
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => {
    console.log("MongoDB connected ✅");

    app.listen(process.env.PORT || 4000, () => {
      console.log(
        `Server running on http://localhost:${process.env.PORT || 4000}`
      );
    });
  })
  .catch((error) => {
    console.error("MongoDB connection error:", error);
  });