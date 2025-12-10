// models/User.js

const mongoose = require("mongoose");

const UserSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    password: {
      type: String,
      required: true,
      minlength: 6,
    },

    // Future Feature: Admin / User roles
    role: {
      type: String,
      enum: ["admin", "user"],
      default: "user",
    },

    // Future Feature: User preferences
    settings: {
      theme: {
        type: String,
        default: "light",
      },
      notifications: {
        emailAlerts: { type: Boolean, default: true },
        soundAlerts: { type: Boolean, default: false }
      }
    },

    // User-created silent zones
    zones: [
      {
        name: String,
        location: String,
        threshold: Number
      }
    ]
  },

  { timestamps: true } // createdAt, updatedAt auto-add
);

module.exports = mongoose.model("User", UserSchema);
