// backend/models/Zone.js
const mongoose = require("mongoose");

const ZoneSchema = new mongoose.Schema({
    zoneName: {
        type: String,
        required: true,
        unique: true,
        trim: true
    },
    location: {
        type: String,
        required: true
    },
    threshold_dB: {
        type: Number,
        required: true,
        default: 50
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

module.exports = mongoose.model("Zone", ZoneSchema);