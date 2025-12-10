// backend/controllers/zoneController.js
const Zone = require("../models/Zone");

// Create Zone
exports.createZone = async (req, res) => {
    try {
        const { zoneName, location, threshold_dB } = req.body;

        const newZone = new Zone({ zoneName, location, threshold_dB });
        await newZone.save();

        res.status(201).json({ message: "Zone created successfully", zone: newZone });
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
};

// Get All Zones
exports.getAllZones = async (req, res) => {
    try {
        const zones = await Zone.find();
        res.status(200).json(zones);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Update Zone
exports.updateZone = async (req, res) => {
    try {
        const updatedZone = await Zone.findByIdAndUpdate(req.params.id, req.body, {
            new: true,
        });

        res.status(200).json({ message: "Zone updated", zone: updatedZone });
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
};

// Delete Zone
exports.deleteZone = async (req, res) => {
    try {
        await Zone.findByIdAndDelete(req.params.id);
        res.status(200).json({ message: "Zone deleted successfully" });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
