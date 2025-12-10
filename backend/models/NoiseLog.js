// backend/models/NoiseLog.js

const mongoose = require("mongoose");

const NoiseLogSchema = new mongoose.Schema(
  {
    zone: {
      type: String,
      required: true,
      default: "Library"
    },

    dbLevel: {
      type: Number,
      required: true
    },

    // Auto-detected sound type (optional)
    soundType: {
      type: String,
      enum: [
        "Human Speech",
        "General Clatter",
        "Impact Noise",
        "Footsteps",
        "Furniture Drag",
        "Unknown"
      ],
      default: "Unknown"
    },

    // For Heatmap & Time Analysis
    floor: {
      type: String,
      default: "1st Floor"
    },

    // Duration noise stayed above threshold (sec)
    durationAboveThreshold: {
      type: Number,
      default: 0
    },

    // Was an alert triggered?
    alertTriggered: {
      type: Boolean,
      default: false
    },

    timestamp: {
      type: Date,
      default: Date.now
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model("NoiseLog", NoiseLogSchema);
