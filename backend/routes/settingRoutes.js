const express = require("express");
const router = express.Router();

const Setting = require("../models/Setting");
const authMiddleware = require("../middleware/authMiddleware");

// GET shipping price
router.get("/shipping", async (req, res) => {
  try {
    let setting = await Setting.findOne({ key: "shippingPrice" });

    if (!setting) {
      setting = await Setting.create({
        key: "shippingPrice",
        value: 150,
      });
    }

    res.json(setting);
  } catch (err) {
    console.error("❌ ERROR GET SHIPPING:", err);
    res.status(500).json({ message: "Server error" });
  }
});

// UPDATE shipping price
router.put("/shipping", async (req, res) => {
  try {
    const { value } = req.body;

 const updated = await Setting.findOneAndUpdate(
  { key: "shippingPrice" },
  { value },
  { returnDocument: "after", upsert: true }
);

    res.json(updated);
  } catch (err) {
    console.error("❌ ERROR UPDATE SHIPPING:", err);
    res.status(500).json({ message: "Server error" });
  }
});
// GET rental accessories availability
router.get("/accessories", async (req, res) => {
  try {
    const keys = [
      "surfboardRackEnabled",
      "childSeatEnabled",
      "rearBasketEnabled",
    ];

    const settings = await Setting.find({
      key: { $in: keys },
    });

    const accessories = {
      surfboardRack: true,
      childSeat: true,
      rearBasket: true,
    };

    for (const setting of settings) {
      if (setting.key === "surfboardRackEnabled") {
        accessories.surfboardRack = setting.value === 1;
      }

      if (setting.key === "childSeatEnabled") {
        accessories.childSeat = setting.value === 1;
      }

      if (setting.key === "rearBasketEnabled") {
        accessories.rearBasket = setting.value === 1;
      }
    }

    res.json(accessories);
  } catch (err) {
    console.error("ERROR GET ACCESSORIES:", err);
    res.status(500).json({ message: "Server error" });
  }
});
// UPDATE rental accessory availability
router.put("/accessories", authMiddleware, async (req, res) => {
  try {
    const { accessory, enabled } = req.body;

    const allowedAccessories = {
      surfboardRack: "surfboardRackEnabled",
      childSeat: "childSeatEnabled",
      rearBasket: "rearBasketEnabled",
    };

    if (
      !Object.prototype.hasOwnProperty.call(
        allowedAccessories,
        accessory
      ) ||
      typeof enabled !== "boolean"
    ) {
      return res.status(400).json({
        message: "Invalid accessory or enabled value",
      });
    }

    await Setting.findOneAndUpdate(
      { key: allowedAccessories[accessory] },
      { value: enabled ? 1 : 0 },
      { returnDocument: "after", upsert: true }
    );

    res.json({
      accessory,
      enabled,
    });
  } catch (err) {
    console.error("ERROR UPDATE ACCESSORIES:", err);
    res.status(500).json({
      message: "Server error",
    });
  }
});
module.exports = router;