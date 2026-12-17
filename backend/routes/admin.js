const crypto = require('crypto');
const express = require('express');
const rateLimit = require('express-rate-limit');
const store = require('../db/store');
const { formatIST } = require('../utils/timeAndFare');
const { createAdminToken, requireAdmin } = require('../middleware/adminAuth');
const {
  dispatchBookingNotifications,
  notifyCustomerStatusChange,
} = require('../services/notificationService');

const router = express.Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many login attempts. Please wait 15 minutes.' },
});

function timingSafePasswordMatch(inputPassword, expectedPassword) {
  const inputHash = crypto.createHash('sha256').update(String(inputPassword || '')).digest();
  const expectedHash = crypto.createHash('sha256').update(String(expectedPassword || '')).digest();
  return crypto.timingSafeEqual(inputHash, expectedHash);
}

// POST /api/admin/login
router.post('/login', loginLimiter, (req, res) => {
  const configuredPassword = process.env.OWNER_DASHBOARD_PASSWORD;
  if (!configuredPassword) {
    return res.status(500).json({
      error: 'OWNER_DASHBOARD_PASSWORD is not configured in backend/.env.',
    });
  }

  const { password } = req.body;
  if (!password || !timingSafePasswordMatch(password, configuredPassword)) {
    return res.status(401).json({ error: 'Incorrect owner password.' });
  }

  const token = createAdminToken();
  res.json({ token, message: 'Owner login successful.' });
});

router.use(requireAdmin);

// GET /api/admin/summary
router.get('/summary', async (_req, res, next) => {
  try {
    const summary = await store.getAdminSummary();
    res.json({ summary });
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/bookings
router.get('/bookings', async (req, res, next) => {
  try {
    const { status, type, failedOnly, search } = req.query;
    const rows = await store.listAdminBookings({
      status,
      type,
      failedOnly: String(failedOnly).toLowerCase() === 'true',
      search,
    });

    const bookings = rows.map((row) => ({
      ...row,
      estimated_km: Number(row.estimated_km),
      estimated_fare_inr: Number(row.estimated_fare_inr),
      goods_weight_kg: row.goods_weight_kg ? Number(row.goods_weight_kg) : null,
      bookedAtIST: formatIST(row.created_at),
      startTimeIST: formatIST(row.start_time),
      endTimeIST: formatIST(row.end_time),
      gpsUpdatedAtIST: formatIST(row.gps_updated_at || row.updated_at || row.created_at),
    }));

    res.json({ bookings });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/admin/bookings/:id/status
router.patch('/bookings/:id/status', async (req, res, next) => {
  try {
    const bookingId = Number(req.params.id);
    const nextStatus = String(req.body.status || '').toLowerCase();
    const allowedStatuses = [
      'accepted',
      'dispatched',
      'in_transit',
      'out_for_delivery',
      'completed',
      'rejected',
    ];

    if (!Number.isInteger(bookingId) || !allowedStatuses.includes(nextStatus)) {
      return res.status(400).json({
        error: `Valid booking ID and status (${allowedStatuses.join(', ')}) required.`,
      });
    }

    const updated = await store.updateBookingStatusById(bookingId, nextStatus);
    if (!updated) {
      return res.status(404).json({ error: 'Booking not found.' });
    }

    notifyCustomerStatusChange(bookingId, nextStatus).catch((err) => {
      console.error('Customer status notification error:', err);
    });

    res.json({
      message: `Booking ${updated.booking_code} marked as ${nextStatus.replace(/_/g, ' ')}. Customer notification triggered.`,
      booking: updated,
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/admin/bookings/:id/gps  (Admin updates live GPS location & delivery note)
router.patch('/bookings/:id/gps', async (req, res, next) => {
  try {
    const bookingId = Number(req.params.id);
    if (!Number.isInteger(bookingId)) {
      return res.status(400).json({ error: 'Invalid booking ID.' });
    }

    const { status, locationName, lat, lng, speedKmh, progressPercent, note } = req.body;
    const updated = await store.updateDeliveryStatusAndGps({
      bookingId,
      status: status || undefined,
      locationName: locationName ? String(locationName).trim() : undefined,
      lat: lat !== undefined && lat !== '' ? Number(lat) : undefined,
      lng: lng !== undefined && lng !== '' ? Number(lng) : undefined,
      speedKmh: speedKmh !== undefined && speedKmh !== '' ? Number(speedKmh) : undefined,
      progressPercent:
        progressPercent !== undefined && progressPercent !== ''
          ? Number(progressPercent)
          : undefined,
      note: note ? String(note).trim() : undefined,
    });

    if (!updated) {
      return res.status(404).json({ error: 'Booking not found.' });
    }

    if (status) {
      notifyCustomerStatusChange(bookingId, status).catch((err) => {
        console.error('GPS status notification error:', err);
      });
    }

    res.json({
      message: `Live GPS & delivery update saved for ${updated.booking_code}.`,
      booking: updated,
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/admin/bookings/:id/assign-driver
router.patch('/bookings/:id/assign-driver', async (req, res, next) => {
  try {
    const bookingId = Number(req.params.id);
    const driverId = req.body.driverId ? Number(req.body.driverId) : null;

    if (!Number.isInteger(bookingId)) {
      return res.status(400).json({ error: 'Invalid booking ID.' });
    }

    const result = await store.assignDriverToBooking(bookingId, driverId);
    if (result.driverNotFound) {
      return res.status(404).json({ error: 'Selected active driver not found.' });
    }
    if (result.bookingNotFound) {
      return res.status(404).json({ error: 'Booking not found.' });
    }

    if (driverId !== null) {
      notifyCustomerStatusChange(bookingId, result.booking.status).catch((err) => {
        console.error('Driver assignment notification error:', err);
      });
    }

    res.json({ message: 'Driver assignment updated.', booking: result.booking });
  } catch (err) {
    next(err);
  }
});

// POST /api/admin/bookings/:id/retry-notifications
router.post('/bookings/:id/retry-notifications', async (req, res, next) => {
  try {
    const bookingId = Number(req.params.id);
    if (!Number.isInteger(bookingId)) {
      return res.status(400).json({ error: 'Invalid booking ID.' });
    }
    const result = await dispatchBookingNotifications(bookingId);
    if (!result) {
      return res.status(404).json({ error: 'Booking not found.' });
    }
    res.json({ message: 'Notification retry completed.', result });
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/drivers
router.get('/drivers', async (_req, res, next) => {
  try {
    const drivers = await store.listDrivers();
    res.json({ drivers });
  } catch (err) {
    next(err);
  }
});

// POST /api/admin/drivers
router.post('/drivers', async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    const mobile = String(req.body.mobile || '').trim();
    const licenseNumber = String(req.body.licenseNumber || '').trim();
    if (name.length < 2 || mobile.length < 10 || licenseNumber.length < 4) {
      return res.status(400).json({ error: 'Name, mobile, and license number are required.' });
    }
    const driver = await store.createDriver({ name, mobile, licenseNumber });
    res.status(201).json({ driver });
  } catch (err) {
    next(err);
  }
});

// POST /api/admin/vehicles
router.post('/vehicles', async (req, res, next) => {
  try {
    const type = String(req.body.type || '').toLowerCase();
    const model = String(req.body.model || '').trim();
    const registrationNumber = String(req.body.registrationNumber || '').trim().toUpperCase();
    const capacityLabel = String(req.body.capacityLabel || '').trim();
    const seatCapacity = Number(req.body.seatCapacity || 0);
    const loadCapacityKg = Number(req.body.loadCapacityKg || 0);
    const pricePerKm = Number(req.body.pricePerKm);
    const pricePerDay = Number(req.body.pricePerDay);
    const driverDailyRate = Number(req.body.driverDailyRate || 500);
    const photoUrl = String(req.body.photoUrl || '').trim();
    const isAvailable = req.body.isAvailable !== false;

    if (
      !['bike', 'car', 'bus', 'lorry'].includes(type) ||
      !model ||
      !registrationNumber ||
      !capacityLabel ||
      !Number.isFinite(pricePerKm) ||
      pricePerKm <= 0 ||
      !Number.isFinite(pricePerDay) ||
      pricePerDay <= 0 ||
      !Number.isFinite(driverDailyRate) ||
      driverDailyRate < 0
    ) {
      return res.status(400).json({
        error: 'Please provide all required vehicle fields and positive ₹ prices.',
      });
    }

    const vehicle = await store.createVehicle({
      type,
      model,
      registrationNumber,
      capacityLabel,
      seatCapacity,
      loadCapacityKg,
      pricePerKm,
      pricePerDay,
      driverDailyRate,
      photoUrl,
      isAvailable,
    });
    res.status(201).json({ vehicle });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/admin/vehicles/:id
router.patch('/vehicles/:id', async (req, res, next) => {
  try {
    const vehicleId = Number(req.params.id);
    if (!Number.isInteger(vehicleId)) {
      return res.status(400).json({ error: 'Invalid vehicle ID.' });
    }

    const {
      pricePerKm,
      pricePerDay,
      driverDailyRate,
      seatCapacity,
      loadCapacityKg,
    } = req.body;

    if (pricePerKm !== undefined && (!Number.isFinite(Number(pricePerKm)) || Number(pricePerKm) <= 0)) {
      return res.status(400).json({ error: 'Price per km must be greater than ₹0.' });
    }
    if (pricePerDay !== undefined && (!Number.isFinite(Number(pricePerDay)) || Number(pricePerDay) <= 0)) {
      return res.status(400).json({ error: 'Price per day must be greater than ₹0.' });
    }
    if (driverDailyRate !== undefined && (!Number.isFinite(Number(driverDailyRate)) || Number(driverDailyRate) < 0)) {
      return res.status(400).json({ error: 'Driver daily rate cannot be negative.' });
    }
    if (seatCapacity !== undefined && (!Number.isFinite(Number(seatCapacity)) || Number(seatCapacity) < 0)) {
      return res.status(400).json({ error: 'Seat capacity cannot be negative.' });
    }
    if (loadCapacityKg !== undefined && (!Number.isFinite(Number(loadCapacityKg)) || Number(loadCapacityKg) < 0)) {
      return res.status(400).json({ error: 'Load capacity cannot be negative.' });
    }

    const vehicle = await store.updateVehicle(vehicleId, req.body);
    if (!vehicle) {
      return res.status(404).json({ error: 'Vehicle not found.' });
    }
    res.json({ vehicle });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/admin/vehicles/:id
router.delete('/vehicles/:id', async (req, res, next) => {
  try {
    const vehicleId = Number(req.params.id);
    if (!Number.isInteger(vehicleId)) {
      return res.status(400).json({ error: 'Invalid vehicle ID.' });
    }

    const outcome = await store.deleteVehicle(vehicleId);
    if (outcome.conflict) {
      return res.status(409).json({
        error: 'Cannot delete a vehicle with existing booking history. Mark it Unavailable instead.',
      });
    }
    if (outcome.notFound) {
      return res.status(404).json({ error: 'Vehicle not found.' });
    }
    res.json({ message: 'Vehicle removed.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
