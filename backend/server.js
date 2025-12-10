// backend/server.js

/*******************************************
  SILENTGUARD — FULL BACKEND
  Features:
  ✔ Auth (Register/Login)
  ✔ MongoDB Models
  ✔ Real-Time Noise (Socket.io)
  ✔ Arduino Serial Read
  ✔ Save Logs
  ✔ Zones Support
  ✔ Automation Rules (Future-ready)
*******************************************/

const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const http = require("http");
const { SerialPort, ReadlineParser } = require("serialport");
const socketIO = require("socket.io");

const User = require("./models/User");
const NoiseLog = require("./models/NoiseLog");

const app = express();
app.use(cors());
app.use(express.json());

// ------------------------------
// MONGODB CONNECT
// ------------------------------
mongoose
  .connect("mongodb://127.0.0.1:27017/silentguard_final", {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  })
  .then(() => console.log("✅ MongoDB Connected"))
  .catch((err) => console.log("❌ MongoDB Error:", err));

const JWT_SECRET = "super_secure_silent_key";

// ------------------------------
// HTTP + SOCKET SERVER
// ------------------------------
const server = http.createServer(app);
const io = socketIO(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"],
  },
});

// ------------------------------
// ARDUINO SERIAL CONNECTION
// ------------------------------
const port = new SerialPort({
  path: "COM5",     // CHANGE THIS to your COM port
  baudRate: 9600,
});

const parser = port.pipe(new ReadlineParser({ delimiter: "\n" }));

parser.on("data", async (noiseValue) => {
  const dbLevel = parseFloat(noiseValue);

  if (isNaN(dbLevel)) return;

  // 🔴 SEND TO FRONTEND (Dashboard, Heatmap, Graph)
  io.emit("noiseLive", {
    dbLevel,
    zone: "Main Library",
    time: new Date(),
  });

  // 🟢 SAVE TO DATABASE
  try {
    await NoiseLog.create({
      dbLevel,
      zone: "Main Library",
    });
  } catch (err) {
    console.log("NoiseLog save error:", err);
  }
});

// ------------------------------
// SOCKET CONNECT
// ------------------------------
io.on("connection", () => {
  console.log("🟢 Web Dashboard Connected");
});

// ------------------------------
// AUTH ROUTES
// ------------------------------

// REGISTER
app.post("/api/register", async (req, res) => {
  const { email, password } = req.body;

  try {
    const exists = await User.findOne({ email });
    if (exists)
      return res
        .status(400)
        .json({ msg: "User already registered. Please login." });

    const hashed = await bcrypt.hash(password, 10);

    const user = new User({ email, password: hashed });
    await user.save();

    res.status(201).json({ msg: "Registration successful!" });
  } catch (err) {
    res.status(500).json({ msg: "Internal server error" });
  }
});

// LOGIN
app.post("/api/login", async (req, res) => {
  const { email, password } = req.body;

  try {
    const user = await User.findOne({ email });
    if (!user) return res.status(400).json({ msg: "Invalid credentials" });

    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.status(400).json({ msg: "Invalid credentials" });

    const token = jwt.sign({ id: user._id }, JWT_SECRET, {
      expiresIn: "2h",
    });

    res.json({ token, user: { email: user.email } });
  } catch (err) {
    res.status(500).json({ msg: "Login failed" });
  }
});

// ------------------------------
// NOISE ROUTES
// ------------------------------

// GET last 50 logs
app.get("/api/noise", async (req, res) => {
  try {
    const logs = await NoiseLog.find()
      .sort({ timestamp: -1 })
      .limit(50);

    res.json(logs.reverse());
  } catch (err) {
    res.status(500).json({ msg: "Failed to load noise data" });
  }
});

// ------------------------------
// SERVER START
// ------------------------------
const PORT = 5000;
server.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));
