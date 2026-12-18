
const dns = require("node:dns");

// Fix MongoDB SRV DNS lookup issue on Windows
dns.setServers(["8.8.8.8", "8.8.4.4"]);

require("dotenv").config();

const express = require("express");
const mongoose = require("mongoose");
const bodyParser = require("body-parser");
const cors = require("cors");

const { HoldingsModel } = require("./model/HoldingsModel");
const { PositionsModel } = require("./model/PositionsModel");
const { OrdersModel } = require("./model/OrdersModel");

const PORT = process.env.PORT || 3002;
const uri = process.env.MONGO_URL;

const { UserModel } = require("./model/UserModel");

const app = express();

// Middleware
app.use(cors());
app.use(bodyParser.json());

// Get all holdings
app.get("/allHoldings", async (req, res) => {
  try {
    const allHoldings = await HoldingsModel.find({});
    res.json(allHoldings);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get all positions
app.get("/allPositions", async (req, res) => {
  try {
    const allPositions = await PositionsModel.find({});
    res.json(allPositions);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get all orders
app.get("/allOrders", async (req, res) => {
  try {
    const allOrders = await OrdersModel.find({});
    res.json(allOrders);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// User Signup API
app.post("/signup", async (req, res) => {
  try {
    const { fullName, email, mobile } = req.body;

    if (!fullName || !email || !mobile) {
      return res.status(400).json({
        message: "All fields are required"
      });
    }

    const existingUser = await UserModel.findOne({ email });

    if (existingUser) {
      return res.status(409).json({
        message: "Email already registered"
      });
    }

    const newUser = new UserModel({
      fullName,
      email,
      mobile
    });

    await newUser.save();

    res.status(201).json({
      message: "Registration successful!"
    });

  } catch (error) {
    res.status(500).json({
      message: error.message
    });
  }
});

// Create new order

app.post("/newOrder", async (req, res) => {
  try {
    const { name, qty, price, mode } = req.body;

    const quantity = Number(qty);
    const orderPrice = Number(price);

    if (
      !name ||
      !Number.isFinite(quantity) ||
      !Number.isFinite(orderPrice) ||
      quantity <= 0 ||
      orderPrice <= 0 ||
      !["BUY", "SELL"].includes(mode)
    ) {
      return res.status(400).json({
        message: "Invalid order details"
      });
    }

    // BUY Order
    if (mode === "BUY") {
      let holding = await HoldingsModel.findOne({ name });

      if (holding) {
        const oldQty = Number(holding.qty);
        const oldAvg = Number(holding.avg);

        const newQty = oldQty + quantity;

        const newAvg =
          ((oldQty * oldAvg) + (quantity * orderPrice)) / newQty;

        holding.qty = newQty;
        holding.avg = Number(newAvg.toFixed(2));
        holding.price = orderPrice;

        await holding.save();

      } else {
        const newHolding = new HoldingsModel({
          name,
          qty: quantity,
          avg: orderPrice,
          price: orderPrice,
          net: "0%",
          day: "0%"
        });

        await newHolding.save();
      }
    }

    // SELL Order
    if (mode === "SELL") {
      const holding = await HoldingsModel.findOne({ name });

      if (!holding || Number(holding.qty) < quantity) {
        return res.status(400).json({
          message: "Insufficient shares to sell"
        });
      }

      holding.qty = Number(holding.qty) - quantity;

      if (holding.qty === 0) {
        await HoldingsModel.deleteOne({ _id: holding._id });
      } else {
        await holding.save();
      }
    }

    // Save Order History
    const newOrder = new OrdersModel({
      name,
      qty: quantity,
      price: orderPrice,
      mode
    });

    await newOrder.save();

    res.status(201).json({
      message: `${mode} order saved successfully!`
    });

  } catch (error) {
    console.error("Order Error:", error);

    res.status(500).json({
      message: error.message
    });
  }
});


// Connect MongoDB and start server
if (!uri) {
  console.error("MONGO_URL is missing. Please check your .env file.");
  process.exit(1);
}

mongoose
  .connect(uri)
  .then(() => {
    console.log("MongoDB Connected Successfully!");

    app.listen(PORT, () => {
      console.log(`App started on port ${PORT}`);
    });
  })
  .catch((err) => {
    console.error("MongoDB Error:", err.message);
  });
