const mongoose = require("mongoose");

const bookingItemSchema = new mongoose.Schema(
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
    },

    rentalPrice: {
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

const bookingSchema = new mongoose.Schema(
  {
    stripeSessionId: {
      type: String,
      default: "",
      index: true,
    },
stripeCustomerId: {
  type: String,
  default: "",
},

stripePaymentMethodId: {
  type: String,
  default: "",
},

bondPaymentIntentId: {
  type: String,
  default: "",
},

bondAmount: {
  type: Number,
  default: 400,
},

bondCapturedAmount: {
  type: Number,
  default: 0,
},

bondStatus: {
  type: String,
  enum: [
    "not_authorized",
    "authorized",
    "captured",
    "released",
    "failed",
  ],
  default: "not_authorized",
},

bondAuthorizedAt: {
  type: Date,
  default: null,
},

bondCapturedAt: {
  type: Date,
  default: null,
},

bondReleasedAt: {
  type: Date,
  default: null,
},

bondFailureReason: {
  type: String,
  default: "",
},
    paymentStatus: {
      type: String,
      enum: ["pending", "paid", "failed", "cancelled"],
      default: "pending",
    },

    status: {
      type: String,
      enum: ["confirmed", "cancelled", "completed"],
      default: "confirmed",
    },

    customerName: {
      type: String,
      required: true,
      trim: true,
    },

    customerEmail: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },

    customerPhone: {
      type: String,
      required: true,
      trim: true,
    },
    deliveryMethod: {
  type: String,
  enum: ["pickup", "delivery"],
  default: "pickup",
},

deliveryAddress: {
  type: String,
  default: "",
  trim: true,
},
termsAccepted: {
  type: Boolean,
  default: false,
},

    items: {
      type: [bookingItemSchema],
      required: true,
    },

    startDate: {
      type: String,
      required: true,
    },

    endDate: {
      type: String,
      required: true,
    },

    pickupTime: {
      type: String,
      default: "",
    },
    returnTime: {
  type: String,
  default: "",
},
duration: {
  type: String,
  default: "",
},

rentalType: {
  type: String,
  enum: ["5hours", "days"],
  default: "days",
},

    pickupLocation: {
      type: String,
      default: "88-94 Centennial Cct, Byron Bay NSW 2481",
    },

    totalDays: {
      type: Number,
      required: true,
    },

    surfboardRack: {
      type: Boolean,
      default: false,
    },

    rackPrice: {
      type: Number,
      default: 0,
    },
    childSeat: {
  type: Boolean,
  default: false,
},

childSeatPrice: {
  type: Number,
  default: 0,
},

rearBasket: {
  type: Boolean,
  default: false,
},

rearBasketPrice: {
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

    notes: {
      type: String,
      default: "",
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("Booking", bookingSchema);