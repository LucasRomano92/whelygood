
const express = require("express");
const router = express.Router();
const mongoose = require("mongoose");

const Order = require("../models/Order");
const nodemailer = require("nodemailer");
const authMiddleware = require("../middleware/authMiddleware");

// EMAIL CONFIGURATION

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

// GET ALL ORDERS

router.get("/", authMiddleware, async (req, res) => {
  try {
    const orders = await Order.find().sort({
      createdAt: -1,
    });

    res.json(orders);
  } catch (err) {
    console.error("ERROR GET ORDERS:", err);

    res.status(500).json({
      message: "Server error",
    });
  }
});

// UPDATE ORDER STATUS

async function updateOrderStatus(req, res, status) {
  try {
    const allowedStatuses = [
      "processing",
      "ready_for_pickup",
      "collected",
      "shipped",
      "delivered",
    ];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        message: "Invalid status",
      });
    }

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid order ID",
      });
    }

    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({
        message: "Order not found",
      });
    }

    const previousStatus = order.status;
    const hasItems = Boolean(order.items?.length);

    const isPaid =
      order.paymentStatus === "paid" ||
      (
        !hasItems &&
        !["failed", "refunded"].includes(order.paymentStatus) &&
        [
          "paid",
          "processing",
          "ready_for_pickup",
          "collected",
          "shipped",
          "delivered",
        ].includes(previousStatus)
      );

    if (!isPaid) {
      return res.status(400).json({
        message: "This order has not been paid",
      });
    }

    if (hasItems && order.stockDeducted !== true) {
      return res.status(409).json({
        message: "Stock must be reviewed before fulfilling this order",
      });
    }

    // Prevent repeated status updates

    if (previousStatus === status) {
      return res.json(order);
    }

    const isPickup = order.deliveryMethod === "pickup";

    const transitions = isPickup
      ? {
          paid: ["processing", "ready_for_pickup"],
          processing: ["ready_for_pickup"],
          ready_for_pickup: ["collected"],
          collected: [],
        }
      : {
          paid: ["processing", "shipped"],
          processing: ["shipped"],
          shipped: ["delivered"],
          delivered: [],
        };

    if (!transitions[previousStatus]?.includes(status)) {
      return res.status(400).json({
        message: "Invalid status change for this order",
      });
    }

    // Update status only if it has not changed

    const updatedOrder = await Order.findOneAndUpdate(
      {
        _id: order._id,
        status: previousStatus,
      },
      {
        $set: {
          status,
        },
      },
      {
        new: true,
        runValidators: true,
      }
    );

    if (!updatedOrder) {
      return res.status(409).json({
        message: "Order has changed. Please refresh and try again.",
      });
    }

    // FORMAT PRODUCTS

    const productsText = hasItems
      ? updatedOrder.items
          .map(
            (item) =>
              `${item.bikeName} x${item.quantity}`
          )
          .join("\n")
      : updatedOrder.bikeName;

    const total = Number(
      updatedOrder.amountTotal || 0
    ).toFixed(2);

    // CUSTOMER EMAILS

    const emailMessages = {
      ready_for_pickup: {
        subject: "Your order is ready for pickup!",
        message: `Great news! Your order is ready for collection.

Your bikes are fully assembled and ready to ride.

Please contact our team to arrange your pickup.`,
      },

      collected: {
        subject: "Thank you for collecting your order!",
        message: `Your order has been collected successfully.

Thank you for choosing Wheely Good. We hope you enjoy your purchase!`,
      },

      shipped: {
        subject: "Your order is on the way!",
        message: `Good news! Your order has been shipped.

Your purchase is on its way to your delivery address.`,
      },

      delivered: {
        subject: "Your order has been delivered!",
        message: `Your order has been marked as delivered.

We hope you enjoy your new purchase!`,
      },
    };

    const notification = emailMessages[status];

    let emailSent = null;

    if (notification) {
      try {
        await transporter.sendMail({
          from: `"Wheely Good" <${process.env.EMAIL_USER}>`,

          to: updatedOrder.customerEmail,

          subject: notification.subject,

          text: `
Hi ${updatedOrder.customerName || "there"},

${notification.message}

YOUR ORDER

${productsText}

Total paid: $${total} AUD

Thank you for shopping with Wheely Good.

Wheely Good Team
          `,
        });

        emailSent = true;

        console.log(
          "ORDER STATUS EMAIL SENT:",
          status
        );

      } catch (err) {
        emailSent = false;

        console.error(
          "ORDER STATUS EMAIL ERROR:",
          err
        );
      }
    }

    return res.json({
      ...updatedOrder.toObject(),
      emailSent,
    });

  } catch (err) {
    console.error("ERROR UPDATE ORDER STATUS:", err);

    return res.status(500).json({
      message: "Server error",
    });
  }
}

// GENERAL STATUS ENDPOINT

router.put(
  "/:id/status",
  authMiddleware,
  async (req, res) => {
    return updateOrderStatus(
      req,
      res,
      req.body?.status
    );
  }
);

// COMPATIBILITY WITH EXISTING ADMIN BUTTON

router.put(
  "/:id/ship",
  authMiddleware,
  async (req, res) => {
    return updateOrderStatus(
      req,
      res,
      "shipped"
    );
  }
);

module.exports = router;
