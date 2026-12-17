const crypto = require('crypto');
const express = require('express');
const store = require('../db/store');
const { formatIST, normalizeIndianMobile } = require('../utils/timeAndFare');
const { createCustomerToken, requireCustomer } = require('../middleware/customerAuth');

const router = express.Router();

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, originalHex] = storedHash.split(':');
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  return derived.length === original.length && crypto.timingSafeEqual(derived, original);
}

// POST /api/auth/register
router.post('/register', async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    const mobile = normalizeIndianMobile(req.body.mobile);
    const email = String(req.body.email || '').trim().toLowerCase();
    const address = String(req.body.address || '').trim();
    const password = String(req.body.password || '');

    if (name.length < 2) {
      return res.status(400).json({ error: 'Please enter your full name.' });
    }
    if (!mobile) {
      return res.status(400).json({ error: 'Enter a valid 10-digit Indian mobile number.' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Enter a valid email address.' });
    }
    if (address.length < 5) {
      return res.status(400).json({ error: 'Please enter your complete address.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }

    const passwordHash = hashPassword(password);
    const customer = await store.createCustomer({
      name,
      mobile,
      email,
      address,
      passwordHash,
    });

    const token = createCustomerToken(customer);
    res.status(201).json({
      token,
      customer: {
        id: customer.id,
        name: customer.name,
        mobile: customer.mobile,
        email: customer.email,
        address: customer.address,
      },
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/login
router.post('/login', async (req, res, next) => {
  try {
    const identifier = String(req.body.identifier || '').trim();
    const password = String(req.body.password || '');

    if (!identifier || !password) {
      return res.status(400).json({ error: 'Email/mobile and password are required.' });
    }

    const normalizedMobile = normalizeIndianMobile(identifier);
    const customer = await store.findCustomerByLogin(identifier, normalizedMobile);

    if (!customer || !verifyPassword(password, customer.password_hash)) {
      return res.status(401).json({ error: 'Invalid email/mobile or password.' });
    }

    const token = createCustomerToken(customer);
    res.json({
      token,
      customer: {
        id: customer.id,
        name: customer.name,
        mobile: customer.mobile,
        email: customer.email,
        address: customer.address,
      },
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/auth/me
router.get('/me', requireCustomer, async (req, res, next) => {
  try {
    const customer = await store.getCustomerById(req.customerAuth.customerId);
    if (!customer) {
      return res.status(404).json({ error: 'Customer account not found.' });
    }
    res.json({ customer });
  } catch (err) {
    next(err);
  }
});

// GET /api/auth/my-bookings
router.get('/my-bookings', requireCustomer, async (req, res, next) => {
  try {
    const rows = await store.listBookingsByCustomer(
      req.customerAuth.customerId,
      req.customerAuth.mobile
    );
    const bookings = rows.map((b) => ({
      bookingCode: b.booking_code,
      trackingId: b.tracking_id || b.booking_code,
      invoiceNumber: b.invoice_number || `INV-${b.booking_code}`,
      status: b.status,
      paymentStatus: b.payment_status || 'unpaid',
      paymentMethod: b.payment_method || null,
      vehicleType: b.vehicle_type,
      vehicleModel: b.vehicle_model,
      registrationNumber: b.registration_number,
      pickupLocation: b.pickup_location,
      dropLocation: b.drop_location,
      startTimeIST: formatIST(b.start_time),
      endTimeIST: formatIST(b.end_time),
      bookedAtIST: formatIST(b.created_at),
      estimatedFareInr: Number(b.estimated_fare_inr),
      driver: b.driver_name ? { name: b.driver_name, mobile: b.driver_mobile } : null,
      gps: {
        lat: Number(b.gps_lat || 12.9716),
        lng: Number(b.gps_lng || 77.5946),
        locationName: b.gps_location_name || b.pickup_location,
        speedKmh: Number(b.gps_speed_kmh || 0),
        progressPercent: Number(b.gps_progress_percent || 0),
        updatedAtIST: formatIST(b.gps_updated_at || b.updated_at || b.created_at),
      },
    }));

    res.json({ bookings });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
