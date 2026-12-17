const express = require('express');
const store = require('../db/store');

const router = express.Router();

// GET /api/vehicles?type=car&availableOnly=true
router.get('/', async (req, res, next) => {
  try {
    const { type, availableOnly } = req.query;
    let normalizedType = 'all';

    if (type && type !== 'all') {
      normalizedType = String(type).toLowerCase();
      if (!['bike', 'car', 'bus', 'lorry'].includes(normalizedType)) {
        return res.status(400).json({ error: 'Invalid vehicle type filter.' });
      }
    }

    const vehicles = await store.listVehicles({
      type: normalizedType,
      availableOnly: String(availableOnly).toLowerCase() === 'true',
    });

    res.json({ vehicles });
  } catch (err) {
    next(err);
  }
});

// GET /api/vehicles/:id
router.get('/:id', async (req, res, next) => {
  try {
    const vehicleId = Number(req.params.id);
    if (!Number.isInteger(vehicleId) || vehicleId <= 0) {
      return res.status(400).json({ error: 'Invalid vehicle ID.' });
    }
    const vehicle = await store.getVehicleById(vehicleId);
    if (!vehicle) {
      return res.status(404).json({ error: 'Vehicle not found.' });
    }
    res.json({ vehicle });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
