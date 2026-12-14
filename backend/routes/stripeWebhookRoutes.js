const express = require("express");
const mongoose = require("mongoose");
const Stripe = require("stripe");
const { Resend } = require("resend");

const Order = require("../models/Order");
const Booking = require("../models/Booking");
const Bike = require("../models/Bike");

const router = express.Router();
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
const resend = new Resend(process.env.RESEND_API_KEY);

router.post(
  "/webhook",
  express.raw({ type: "application/json" }),
  async (req, res) => {
    const sig = req.headers["stripe-signature"];

    let event;

    try {
      event = stripe.webhooks.constructEvent(
        req.body,
        sig,
        process.env.STRIPE_WEBHOOK_SECRET
      );
    } catch (err) {
      console.error("❌ Webhook signature error:", err.message);
      return res.status(400).send(`Webhook Error: ${err.message}`);
    }

    console.log("📩 EVENT RECEIVED:", event.type);

    if (event.type === "checkout.session.completed") {
      const session = await stripe.checkout.sessions.retrieve(
  event.data.object.id,
  {
    expand: ["payment_intent.payment_method"],
  }
);
const paymentIntent = session.payment_intent;

const stripeCustomerId =
  typeof session.customer === "string"
    ? session.customer
    : session.customer?.id || "";

const stripePaymentMethodId =
  typeof paymentIntent?.payment_method === "string"
    ? paymentIntent.payment_method
    : paymentIntent?.payment_method?.id || "";

      const metadata = session.metadata || {};
      const email = session.customer_details?.email || metadata.customerEmail;
      const name =
        session.customer_details?.name || metadata.customerName || "Customer";
      const total = session.amount_total / 100;
      const currency = session.currency?.toUpperCase() || "AUD";
      const address = session.customer_details?.address;

      console.log("🔥 PAYMENT SUCCESSFUL");

      // =========================
      // 🚲 BOOKING PAYMENT
      // =========================
      if (metadata.type === "booking") {
        try {
          const existingBooking = await Booking.findOne({
            stripeSessionId: session.id,
          });

          if (existingBooking) {
            console.log("⚠️ BOOKING ALREADY EXISTS");
            return res.json({ received: true });
          }

         let items = [];

try {
  items = JSON.parse(metadata.bookingItems || "[]");
} catch (err) {
  console.error("❌ ERROR PARSING BOOKING ITEMS:", err);
  return res.json({ received: true });
}

          if (!items.length) {
            console.error("❌ NO BOOKING ITEMS FOUND");
            return res.json({ received: true });
          }

          for (const item of items) {
            const bike = await Bike.findById(item.bikeId);

            if (!bike) {
              console.error(`❌ BIKE NOT FOUND: ${item.bikeId}`);
              return res.json({ received: true });
            }

            if (Number(bike.stock) < Number(item.quantity)) {
              console.error(`❌ NOT ENOUGH STOCK FOR: ${bike.name}`);
              return res.json({ received: true });
            }
          }

          const booking = await Booking.create({
            stripeSessionId: session.id,
            stripeCustomerId,
stripePaymentMethodId,
            paymentStatus: "paid",
            status: "confirmed",

            customerName: metadata.customerName || name,
customerEmail: metadata.customerEmail || email,
customerPhone: metadata.customerPhone || "",

deliveryMethod: metadata.deliveryMethod || "pickup",
deliveryAddress: metadata.deliveryAddress || "",
termsAccepted: metadata.termsAccepted === "true",

notes: metadata.notes || "",

            items,
startDate: metadata.startDate,
endDate: metadata.endDate,

pickupTime: metadata.pickupTime || "",
returnTime: metadata.returnTime || "",

duration: metadata.duration || "",
rentalType: metadata.rentalType || "days",

pickupLocation:
  metadata.pickupLocation ||
  "88-94 Centennial Cct, Byron Bay NSW 2481",

totalDays: Number(metadata.totalDays || 0),

surfboardRack: metadata.surfboardRack === "true",
childSeat: metadata.childSeat === "true",
rearBasket: metadata.rearBasket === "true",

rackPrice: Number(metadata.rackPrice || 0),
childSeatPrice: Number(metadata.childSeatPrice || 0),
rearBasketPrice: Number(metadata.rearBasketPrice || 0),

amountTotal: total,
          });

          

          console.log("✅ BOOKING SAVED IN DB");

          const itemsHtml = booking.items
            .map(
              (item) => `
                <li>
                  <strong>${item.bikeName}</strong><br/>
                  Quantity: ${item.quantity}<br/>
                  Rental price: $${item.rentalPrice}<br/>
                  Item total: $${item.total}
                </li>
              `
            )
            .join("");

          const accessoriesHtml = `
  <p><strong>Surfboard Rack:</strong> ${booking.surfboardRack ? `Yes - $${booking.rackPrice}` : "No"}</p>
  <p><strong>Child Seat:</strong> ${booking.childSeat ? `Yes - $${booking.childSeatPrice}` : "No"}</p>
  <p><strong>Rear Basket:</strong> ${booking.rearBasket ? `Yes - $${booking.rearBasketPrice}` : "No"}</p>
`;
const bookingDeliveryInfoHtml =
  booking.deliveryMethod === "delivery"
    ? `
      <h3>🚚 Free Delivery</h3>

      <p>
        <strong>Delivery Address:</strong><br/>
        ${
          booking.deliveryAddress
            ? booking.deliveryAddress
            : "To be confirmed — we'll contact you closer to your rental date."
        }
      </p>

      <p>
        Our team will contact you to confirm the delivery details and time.
      </p>
    `
    : `
      <h3>📍 Self Pick-Up & Return</h3>

      <p>
        <strong>Location:</strong><br/>
        ${booking.pickupLocation}
      </p>

      <p>
        We'll send you simple step-by-step instructions with the access and collection details for your e-bike.
      </p>
    `;

          try {
            await resend.emails.send({
              from: "Wheely Good <bookings@wheelygoodrides.com.au>",
              to: process.env.OWNER_EMAIL,
              subject: "🚴 New paid booking - Wheely Good",
              html: `
                <h2>New Paid Booking</h2>

                <p><strong>Name:</strong> ${booking.customerName}</p>
                <p><strong>Email:</strong> ${booking.customerEmail}</p>
                <p><strong>Phone:</strong> ${booking.customerPhone}</p>

                <h3>Bikes</h3>
                <ul>${itemsHtml}</ul>

                ${accessoriesHtml}

                <p><strong>Dates:</strong> ${booking.startDate} → ${booking.endDate}</p>
                <p><strong>Pickup time:</strong> ${booking.pickupTime || "-"}</p>

               ${bookingDeliveryInfoHtml}

<p>
  <strong>Security Bond:</strong><br/>
  $400 AUD refundable security bond per booking.
</p>

                <p><strong>Total days:</strong> ${booking.totalDays}</p>
                <p><strong>Total paid:</strong> $${booking.amountTotal} ${currency}</p>

                <p><strong>Notes:</strong> ${booking.notes || "-"}</p>
              `,
            });

            console.log("✅ OWNER BOOKING EMAIL SENT");
          } catch (err) {
            console.error("❌ OWNER BOOKING EMAIL ERROR:", err);
          }

          try {
            await resend.emails.send({
              from: "Wheely Good <bookings@wheelygoodrides.com.au>",
              to: booking.customerEmail,
              subject: "Your bike booking is confirmed 🚴",
              html: `
                <h2>Hi ${booking.customerName}!</h2>

                <p>Your bike booking has been confirmed and paid successfully.</p>

                <h3>Your bikes</h3>
                <ul>${itemsHtml}</ul>

                ${accessoriesHtml}

                <p><strong>Dates:</strong> ${booking.startDate} → ${booking.endDate}</p>
                <p><strong>Pickup time:</strong> ${booking.pickupTime || "-"}</p>
                <p><strong>Total days:</strong> ${booking.totalDays}</p>
                <p><strong>Total paid:</strong> $${booking.amountTotal} ${currency}</p>

                ${bookingDeliveryInfoHtml}

<h3>Security Bond</h3>

<p>
  A refundable <strong>$400 AUD security bond per booking</strong> will be temporarily authorised on the payment card used for the rental.
</p>

<p>
  This is not an additional rental charge and will be released after the e-bike(s) and included accessories are returned and inspected, provided there is no damage, loss, theft, missing items or other outstanding charges.
</p>

<p>
  Please make sure your mobile number is correct, as important access, delivery or collection details may be sent by SMS.
</p>

                <br/>

                <p>Thank you for choosing Wheely Good 🚴</p>
              `,
            });

            console.log("✅ CUSTOMER BOOKING EMAIL SENT");
          } catch (err) {
            console.error("❌ CUSTOMER BOOKING EMAIL ERROR:", err);
          }
        } catch (err) {
          console.error("❌ BOOKING DB ERROR:", err);
        }

        return res.json({ received: true });
      }

// =========================
// SHOP CART PAYMENT
// =========================

if (metadata.type === "shop_cart") {
  try {
    // Only process confirmed payments
    if (
      session.payment_status !== "paid" &&
      session.payment_status !== "no_payment_required"
    ) {
      return res.json({ received: true });
    }

    // Retrieve all purchased products from Stripe
    const lineItems = await stripe.checkout.sessions
      .listLineItems(session.id, {
        limit: 100,
        expand: ["data.price.product"],
      })
      .autoPagingToArray({ limit: 100 });

    const items = lineItems.map((line) => {
      const product = line.price?.product;

      return {
        bikeId: product?.metadata?.bikeId,
        bikeName: product?.name || line.description,
        quantity: line.quantity,
        unitPrice: line.price.unit_amount / 100,
        total: line.amount_subtotal / 100,
      };
    });

    if (
      !items.length ||
      items.some(
        (item) =>
          !mongoose.isValidObjectId(item.bikeId) ||
          !Number.isInteger(item.quantity) ||
          item.quantity < 1
      )
    ) {
      throw new Error("Invalid shop cart items");
    }

    const deliveryMethod = metadata.deliveryMethod || "pickup";
    const deliveryAddress = metadata.deliveryAddress || "";
    const shippingPrice = Number(metadata.shippingPrice || 0);

    const shippingLabel =
      metadata.shippingLabel ||
      (deliveryMethod === "pickup"
        ? "Local Pickup - Fully Assembled"
        : "Free Delivery in a Box");

    let order;

    // Save order and update stock atomically
    await mongoose.connection.transaction(async (dbSession) => {
      const existingOrder = await Order.findOne({
        stripeSessionId: session.id,
      }).session(dbSession);

      if (existingOrder) {
        order = existingOrder;
        return;
      }

      let stockAvailable = true;

      // Check availability of every product
      for (const item of items) {
        const bike = await Bike.findById(
          item.bikeId
        ).session(dbSession);

        if (
          !bike ||
          bike.category !== "shop" ||
          Number(bike.stock) < item.quantity
        ) {
          stockAvailable = false;
        }
      }

      // Deduct stock only if all products are available
      if (stockAvailable) {
        for (const item of items) {
          const result = await Bike.updateOne(
            {
              _id: item.bikeId,
              category: "shop",
              stock: { $gte: item.quantity },
            },
            {
              $inc: {
                stock: -item.quantity,
              },
            },
            {
              session: dbSession,
            }
          );

          if (result.modifiedCount !== 1) {
            throw new Error("Unable to update product stock");
          }
        }
      }

      const totalItems = items.reduce(
        (sum, item) => sum + item.quantity,
        0
      );

      const createdOrders = await Order.create(
        [
          {
            stripeSessionId: session.id,

            stripePaymentIntentId:
              typeof paymentIntent === "string"
                ? paymentIntent
                : paymentIntent?.id || "",

            bikeId:
              items.length === 1
                ? items[0].bikeId
                : undefined,

            bikeName: items
              .map(
                (item) =>
                  `${item.bikeName} x${item.quantity}`
              )
              .join(", "),

            items,
            totalItems,

            customerName:
              metadata.customerName || name,

            customerEmail:
              metadata.customerEmail || email,

            customerPhone:
              metadata.customerPhone || "",

            subtotal:
              (session.amount_subtotal || 0) / 100,

            discountAmount:
              (session.total_details?.amount_discount || 0) / 100,

            amountTotal: total,

            currency: session.currency || "aud",

            deliveryMethod,
            deliveryAddress,
            shippingPrice,
            shippingLabel,

            shippingAddress:
              deliveryMethod === "shipping"
                ? {
                    line1: deliveryAddress,
                    country: "AU",
                  }
                : undefined,

            paymentStatus: "paid",
            status: "paid",

            stockDeducted: stockAvailable,
          },
        ],
        {
          session: dbSession,
        }
      );

      order = createdOrders[0];
    });

    console.log("SHOP CART ORDER SAVED:", order._id);

    if (!order.stockDeducted) {
      console.error(
        "PAID ORDER REQUIRES MANUAL STOCK REVIEW:",
        order._id
      );
    }

    // Format prices
    const formatMoney = (amount) =>
      Number(amount || 0).toLocaleString("en-AU", {
        style: "currency",
        currency: "AUD",
      });

    // Purchased products
    const itemsText = order.items
      .map(
        (item) =>
          `${item.bikeName}
Quantity: ${item.quantity}
Unit price: ${formatMoney(item.unitPrice)}
Total: ${formatMoney(item.total)}`
      )
      .join("\n\n");

    const deliveryText =
      order.deliveryMethod === "pickup"
        ? `Local Pickup

Our team will contact you when your order is ready for collection. Bikes are supplied fully assembled.`
        : `Free Delivery in a Box

Delivery address:
${order.deliveryAddress}

Bikes are delivered in a box and require assembly.`;

    const paymentText = `
Subtotal: ${formatMoney(order.subtotal)}
Discount: ${formatMoney(order.discountAmount)}
Shipping: FREE
Total paid: ${formatMoney(order.amountTotal)}
`;

    // EMAIL TO OWNER
    const ownerResult = await resend.emails.send(
      {
        from: "Wheely Good <orders@wheelygoodrides.com.au>",
        to: process.env.OWNER_EMAIL,

        subject: order.stockDeducted
          ? "New paid order - Wheely Good"
          : "ACTION REQUIRED: Paid order with insufficient stock",

        text: `
NEW PAID ORDER

Order ID: ${order._id}

CUSTOMER DETAILS

Name: ${order.customerName}
Email: ${order.customerEmail}
Phone: ${order.customerPhone}

PURCHASED PRODUCTS

${itemsText}

DELIVERY INFORMATION

${deliveryText}

PAYMENT

${paymentText}

STOCK

${
  order.stockDeducted
    ? "Stock updated successfully."
    : "Insufficient stock. Please contact the customer and arrange fulfilment or a refund."
}
        `,
      },
      {
        idempotencyKey: `shop-owner-${session.id}`,
      }
    );

    if (ownerResult.error) {
      throw new Error(ownerResult.error.message);
    }

    console.log("OWNER SHOP EMAIL SENT");

    // EMAIL TO CUSTOMER
    const customerResult = await resend.emails.send(
      {
        from: "Wheely Good <orders@wheelygoodrides.com.au>",
        to: order.customerEmail,

        subject: order.stockDeducted
          ? "Your order is confirmed - Wheely Good"
          : "Your payment has been received - Wheely Good",

        text: `
Hi ${order.customerName},

Thank you for shopping with Wheely Good!

Your payment has been received successfully.

YOUR ORDER

${itemsText}

DELIVERY INFORMATION

${deliveryText}

PAYMENT

${paymentText}

${
  order.stockDeducted
    ? "Our team will contact you shortly with the next steps."
    : "Our team is reviewing product availability and will contact you shortly regarding your order."
}

Thank you for choosing Wheely Good!

Wheely Good Team
        `,
      },
      {
        idempotencyKey: `shop-customer-${session.id}`,
      }
    );

    if (customerResult.error) {
      throw new Error(customerResult.error.message);
    }

    console.log("CUSTOMER SHOP EMAIL SENT");

    return res.json({ received: true });

  } catch (err) {
    console.error("SHOP CART WEBHOOK ERROR:", err);

    return res.status(500).json({
      error: "Unable to process shop order",
    });
  }
}

      // =========================
      // 🛒 SHOP ORDER PAYMENT
      // =========================

      const deliveryMethod = metadata.deliveryMethod || "pickup";
      const deliveryAddress = metadata.deliveryAddress || "";
      const distanceKm = metadata.distanceKm || "";
      const shippingPrice = Number(metadata.shippingPrice || 0);
      const shippingLabel =
        metadata.shippingLabel ||
        (deliveryMethod === "pickup" ? "Local Pickup" : "Delivery");
      const deliveryEstimate =
        metadata.deliveryEstimate ||
        (deliveryMethod === "pickup"
          ? "Pickup from Wheely Good"
          : "Our team will contact you with delivery details");

      const stripeAddressHtml = address
        ? `
          ${address?.line1 || ""}<br/>
          ${address?.line2 || ""}<br/>
          ${address?.city || ""}<br/>
          ${address?.state || ""}<br/>
          ${address?.postal_code || ""}<br/>
          ${address?.country || ""}
        `
        : "-";

      const deliveryAddressHtml =
        deliveryMethod === "pickup"
          ? `
            <p>
              <strong>Pickup Address:</strong><br/>
${deliveryAddress || "Unit 1/122 Bangalow Rd, Byron Bay NSW"}
            </p>
          `
          : `
            <p>
              <strong>Delivery Address:</strong><br/>
              ${deliveryAddress || stripeAddressHtml}
            </p>
          `;

      const deliveryInfoHtml = `
        <h3>Delivery Information</h3>

        <p><strong>Delivery Method:</strong> ${shippingLabel}</p>
        ${
          distanceKm
            ? `<p><strong>Distance from Wheely Good:</strong> ${distanceKm} km</p>`
            : ""
        }
        <p><strong>Shipping:</strong> $${shippingPrice} ${currency}</p>
        <p><strong>Estimated Delivery:</strong> ${deliveryEstimate}</p>

        ${deliveryAddressHtml}
      `;

      try {
        const existingOrder = await Order.findOne({
          stripeSessionId: session.id,
        });

        if (!existingOrder) {
          await Order.create({
            stripeSessionId: session.id,

            bikeId: metadata.bikeId,
            bikeName: metadata.bikeName || "Bike purchase",

            customerName: name,
            customerEmail: email,

            amountTotal: total,
            currency: session.currency || "aud",

            shippingAddress: {
              line1: address?.line1 || deliveryAddress || "",
              line2: address?.line2 || "",
              city: address?.city || "",
              state: address?.state || "",
              postalCode: address?.postal_code || "",
              country: address?.country || "AU",
            },

            deliveryMethod,
            deliveryAddress,
            distanceKm: Number(distanceKm || 0),
            shippingPrice,
            shippingLabel,
            deliveryEstimate,

            status: "paid",
          });

          console.log("✅ ORDER SAVED IN DB");
        } else {
          console.log("⚠️ ORDER ALREADY EXISTS");
        }
      } catch (err) {
        console.error("❌ ORDER DB ERROR:", err);
      }

      // 📧 EMAIL AL DUEÑO
      try {
        await resend.emails.send({
          from: "Wheely Good <orders@wheelygoodrides.com.au>",
          to: process.env.OWNER_EMAIL,
          subject: "🚴‍♂️ New order - Wheely Good",
          html: `
            <h2>New Order Received</h2>

            <p><strong>Name:</strong> ${name}</p>
            <p><strong>Email:</strong> ${email}</p>

            <h3>Bike</h3>
            <p><strong>${metadata.bikeName || "Bike purchase"}</strong></p>

            ${deliveryInfoHtml}

            <h3>Payment</h3>
            <p><strong>Total paid:</strong> $${total} ${currency}</p>
          `,
        });

        console.log("✅ OWNER EMAIL SENT");
      } catch (err) {
        console.error("❌ OWNER EMAIL ERROR:", err);
      }

      // 📧 EMAIL AL CLIENTE
      try {
        await resend.emails.send({
          from: "Wheely Good <orders@wheelygoodrides.com.au>",
          to: email,
          subject: "Your order is confirmed 🚴‍♂️",
          html: `
            <h2>Thank you for your purchase!</h2>

            <p>Hi ${name},</p>

            <p>Your payment was received successfully.</p>

            <h3>Your Order</h3>
            <p><strong>${metadata.bikeName || "Bike purchase"}</strong></p>

            ${deliveryInfoHtml}

            <h3>Payment</h3>
            <p><strong>Total paid:</strong> $${total} ${currency}</p>

            <p>Our team will contact you shortly with the next steps.</p>

            <br/>

            <p>Thank you,</p>
            <p><strong>Wheely Good Team</strong></p>
          `,
        });

        console.log("✅ CUSTOMER EMAIL SENT");
      } catch (err) {
        console.error("❌ CUSTOMER EMAIL ERROR:", err);
      }
    }

    res.json({ received: true });
  }
);

module.exports = router;