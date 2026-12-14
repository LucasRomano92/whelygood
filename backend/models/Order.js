
const mongoose = require("mongoose");

const orderItemSchema = new mongoose.Schema(
  {
    bikeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Bike",
      required: true,
    },

    bikeName: {
      type: String,
      required: true,
    },

    quantity: {
      type: Number,
      required: true,
      min: 1,
      validate: Number.isInteger,
    },

    unitPrice: {
      type: Number,
      required: true,
      min: 0,
    },

    total: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    stripeSessionId: {
      type: String,
      required: true,
      unique: true,
    },

    stripePaymentIntentId: {
      type: String,
      default: "",
    },

    // Legacy fields - previous orders

    bikeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Bike",
    },

    bikeName: {
      type: String,
      required: true,
    },

    // Shopping cart

    items: {
      type: [orderItemSchema],
      default: [],
    },

    totalItems: {
      type: Number,
      default: 1,
    },

    // Customer details

    customerName: {
      type: String,
      required: true,
    },

    customerEmail: {
      type: String,
      required: true,
    },

    customerPhone: {
      type: String,
      default: "",
    },

    // Payment details

    subtotal: {
      type: Number,
      min: 0,
    },

    discountAmount: {
      type: Number,
      default: 0,
    },

    shippingPrice: {
      type: Number,
      default: 0,
    },

    amountTotal: {
      type: Number,
      required: true,
    },

    currency: {
      type: String,
      default: "aud",
    },

    // Delivery details

    deliveryMethod: {
      type: String,
      enum: ["pickup", "shipping", "delivery"],
    },

    shippingLabel: {
      type: String,
      default: "",
    },

    deliveryAddress: {
      type: String,
      default: "",
    },

    shippingAddress: {
      line1: String,
      line2: String,
      city: String,
      state: String,
      postalCode: String,
      country: String,
    },

    // Payment status

    paymentStatus: {
      type: String,
      enum: ["pending", "paid", "failed", "refunded"],
      default: "pending",
    },

    // Stock control

    stockDeducted: {
      type: Boolean,
      default: false,
    },

    // Order status

    status: {
  type: String,
  enum: [
    "paid",
    "pending",
    "processing",
    "ready_for_pickup",
    "collected",
    "shipped",
    "delivered",
    "cancelled",
  ],
  default: "paid",
},
  },
  { timestamps: true }
);

module.exports = mongoose.model("Order", orderSchema);
