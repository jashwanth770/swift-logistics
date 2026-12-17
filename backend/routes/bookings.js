const crypto = require('crypto');
const express = require('express');
const store = require('../db/store');
const {
  parseISTDateTime,
  formatIST,
  normalizeIndianMobile,
  calculateFareBreakdown,
  validateBookingPayload,
} = require('../utils/timeAndFare');
const { verifyVerificationToken } = require('../services/otpService');
const { optionalCustomer } = require('../middleware/customerAuth');
const { dispatchBookingNotifications } = require('../services/notificationService');

const router = express.Router();

function getISTDateStamp() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
    .format(new Date())
    .replace(/-/g, '');
}

function generateBookingCodes() {
  const stamp = getISTDateStamp();
  const shortRand = crypto.randomInt(1000, 9999);
  const trackRand = crypto.randomInt(100000, 999999);
  return {
    bookingCode: `BK-${stamp}-${shortRand}`,
    trackingId: `TRK-${stamp}-${trackRand}`,
    invoiceNumber: `INV-${stamp}-${shortRand}`,
  };
}

// POST /api/bookings/estimate
router.post('/estimate', async (req, res, next) => {
  try {
    const vehicleId = Number(req.body.vehicleId);
    const estimatedKm = Number(req.body.estimatedKm);
    const withDriver = Boolean(req.body.withDriver);
    const startTime = parseISTDateTime(req.body.startTime);
    const endTime = parseISTDateTime(req.body.endTime);

    if (!Number.isInteger(vehicleId) || vehicleId <= 0) {
      return res.status(400).json({ error: 'Please select a valid vehicle.' });
    }
    if (!startTime || !endTime || endTime <= startTime) {
      return res.status(400).json({ error: 'End date/time must be after start date/time.' });
    }
    if (!Number.isFinite(estimatedKm) || estimatedKm <= 0) {
      return res.status(400).json({ error: 'Enter a valid estimated distance in km.' });
    }

    const vehicle = await store.getVehicleById(vehicleId);
    if (!vehicle) {
      return res.status(404).json({ error: 'Selected vehicle was not found.' });
    }

    const conflict = await store.findOverlappingBooking(vehicleId, startTime, endTime);

    const breakdown = calculateFareBreakdown({
      vehicle,
      startTime,
      endTime,
      estimatedKm,
      withDriver,
    });

    res.json({
      available: vehicle.is_available && !conflict,
      conflict: conflict
        ? {
            message: `This vehicle is already booked from ${formatIST(conflict.start_time)} to ${formatIST(conflict.end_time)}.`,
          }
        : null,
      estimate: breakdown,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/bookings
router.post('/', optionalCustomer, async (req, res, next) => {
  try {
    const vehicleId = Number(req.body.vehicleId);
    if (!Number.isInteger(vehicleId) || vehicleId <= 0) {
      return res.status(400).json({ error: 'Please select a vehicle.' });
    }

    const result = await store.createBookingTransaction({
      vehicleId,
      validateAndCompute: async (vehicle, checkOverlap) => {
        if (!vehicle) {
          return { errorResponse: { status: 404, body: { error: 'Selected vehicle not found.' } } };
        }
        if (!vehicle.is_available) {
          return {
            errorResponse: {
              status: 409,
              body: {
                error: 'This vehicle is currently marked unavailable. Please select another vehicle.',
              },
            },
          };
        }

        const validation = validateBookingPayload(req.body, vehicle);
        if (!validation.isValid) {
          return {
            errorResponse: {
              status: 400,
              body: {
                error: 'Please correct the highlighted form fields.',
                fieldErrors: validation.errors,
              },
            },
          };
        }

        const { cleaned } = validation;

        if (!verifyVerificationToken(req.body.otpVerificationToken, cleaned.customerMobile)) {
          return {
            errorResponse: {
              status: 403,
              body: {
                error: 'Mobile number must be verified with OTP before confirming booking.',
                fieldErrors: { customerMobile: 'Please verify your mobile number via OTP.' },
              },
            },
          };
        }

        const conflict = await checkOverlap(cleaned.startTime, cleaned.endTime);
        if (conflict) {
          return {
            errorResponse: {
              status: 409,
              body: {
                error: `Vehicle already booked between ${formatIST(conflict.start_time)} and ${formatIST(conflict.end_time)}. Please choose a different time or vehicle.`,
              },
            },
          };
        }

        const fare = calculateFareBreakdown({
          vehicle,
          startTime: cleaned.startTime,
          endTime: cleaned.endTime,
          estimatedKm: cleaned.estimatedKm,
          withDriver: cleaned.withDriver,
        });

        const codes = generateBookingCodes();

        return {
          payload: {
            ...cleaned,
            ...codes,
            customerId: req.customerAuth?.customerId || null,
            estimatedFareInr: fare.totalEstimatedFare,
          },
        };
      },
    });

    if (result.errorResponse) {
      return res.status(result.errorResponse.status).json(result.errorResponse.body);
    }

    const { saved: committedBooking, vehicle } = result;

    dispatchBookingNotifications(committedBooking.id).catch((notifyErr) => {
      console.error('Background notification dispatch error:', notifyErr);
    });

    res.status(201).json({
      message: 'Booking confirmed and owner notification triggered.',
      booking: {
        bookingCode: committedBooking.booking_code,
        trackingId: committedBooking.tracking_id,
        invoiceNumber: committedBooking.invoice_number,
        status: committedBooking.status,
        paymentStatus: committedBooking.payment_status,
        bookedAtIST: formatIST(committedBooking.created_at),
        customerName: committedBooking.customer_name,
        customerMobile: committedBooking.customer_mobile,
        customerEmail: committedBooking.customer_email,
        customerAddress: committedBooking.customer_address,
        vehicleType: vehicle.type,
        vehicleModel: vehicle.model,
        registrationNumber: vehicle.registration_number,
        pickupLocation: committedBooking.pickup_location,
        dropLocation: committedBooking.drop_location,
        startTimeIST: formatIST(committedBooking.start_time),
        endTimeIST: formatIST(committedBooking.end_time),
        estimatedKm: Number(committedBooking.estimated_km),
        passengersCount: committedBooking.passengers_count,
        goodsType: committedBooking.goods_type,
        goodsWeightKg: committedBooking.goods_weight_kg
          ? Number(committedBooking.goods_weight_kg)
          : null,
        withDriver: committedBooking.with_driver,
        notes: committedBooking.notes,
        estimatedFareInr: Number(committedBooking.estimated_fare_inr),
      },
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/bookings/:bookingCode/notification-status
router.get('/:bookingCode/notification-status', async (req, res, next) => {
  try {
    const notificationStatus = await store.getBookingNotificationStatus(
      req.params.bookingCode
    );
    if (!notificationStatus) {
      return res.status(404).json({ error: 'Booking not found.' });
    }
    res.json({ notificationStatus });
  } catch (err) {
    next(err);
  }
});

// GET /api/bookings/:bookingCode/invoice
router.get('/:bookingCode/invoice', async (req, res, next) => {
  try {
    const b = await store.getBookingForInvoice(req.params.bookingCode);
    if (!b) {
      return res.status(404).json({ error: 'Booking invoice not found.' });
    }

    const total = Number(b.estimated_fare_inr);
    const taxableBase = Math.round((total / 1.05) * 100) / 100;
    const gstAmount = Math.round((total - taxableBase) * 100) / 100;

    res.json({
      invoice: {
        invoiceNumber: b.invoice_number || `INV-${b.booking_code}`,
        bookingCode: b.booking_code,
        trackingId: b.tracking_id || b.booking_code,
        issuedAtIST: formatIST(b.created_at),
        businessName: process.env.BUSINESS_NAME || 'SwiftMove Logistics',
        businessEmail: process.env.OWNER_EMAIL || 'support@swiftmovelogistics.in',
        businessPhone: process.env.OWNER_WHATSAPP || '+91 98765 43210',
        customerName: b.customer_name,
        customerMobile: b.customer_mobile,
        customerEmail: b.customer_email,
        customerAddress: b.customer_address,
        vehicleType: b.vehicle_type,
        vehicleModel: b.vehicle_model,
        registrationNumber: b.registration_number,
        driverName: b.driver_name || (b.with_driver ? 'To be assigned' : 'Self Drive'),
        pickupLocation: b.pickup_location,
        dropLocation: b.drop_location,
        startTimeIST: formatIST(b.start_time),
        endTimeIST: formatIST(b.end_time),
        estimatedKm: Number(b.estimated_km),
        withDriver: b.with_driver,
        taxableAmountInr: taxableBase,
        gstRatePercent: 5,
        gstAmountInr: gstAmount,
        totalAmountInr: total,
        paymentStatus: b.payment_status || 'unpaid',
        paymentMethod: b.payment_method || null,
        paymentId: b.payment_id || null,
        paidAtIST: b.paid_at ? formatIST(b.paid_at) : null,
      },
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/bookings/track  (supports Booking ID OR Tracking ID + mobile)
router.post('/track', async (req, res, next) => {
  try {
    const codeOrTrackingId = String(req.body.bookingCode || req.body.trackingId || '')
      .trim()
      .toUpperCase();
    const normalizedMobile = normalizeIndianMobile(req.body.mobile);

    if (!codeOrTrackingId || !normalizedMobile) {
      return res.status(400).json({
        error: 'Please enter a Booking ID (or Tracking ID) and 10-digit mobile number.',
      });
    }

    const row = await store.findBookingForTracking(codeOrTrackingId, normalizedMobile);
    if (!row) {
      return res.status(404).json({
        error: 'No matching booking found for that ID and mobile number.',
      });
    }

    res.json({
      booking: {
        bookingCode: row.booking_code,
        trackingId: row.tracking_id || row.booking_code,
        invoiceNumber: row.invoice_number || `INV-${row.booking_code}`,
        status: row.status,
        paymentStatus: row.payment_status || 'unpaid',
        paymentMethod: row.payment_method || null,
        paymentId: row.payment_id || null,
        bookedAtIST: formatIST(row.created_at),
        customerName: row.customer_name,
        customerMobile: row.customer_mobile,
        customerEmail: row.customer_email,
        vehicleType: row.vehicle_type,
        vehicleModel: row.vehicle_model,
        registrationNumber: row.registration_number,
        pickupLocation: row.pickup_location,
        dropLocation: row.drop_location,
        startTimeIST: formatIST(row.start_time),
        endTimeIST: formatIST(row.end_time),
        estimatedKm: Number(row.estimated_km),
        passengersCount: row.passengers_count,
        goodsType: row.goods_type,
        goodsWeightKg: row.goods_weight_kg ? Number(row.goods_weight_kg) : null,
        withDriver: row.with_driver,
        estimatedFareInr: Number(row.estimated_fare_inr),
        notes: row.notes,
        driver: row.driver_name
          ? { name: row.driver_name, mobile: row.driver_mobile }
          : null,
        gps: {
          lat: Number(row.gps_lat || 12.9716),
          lng: Number(row.gps_lng || 77.5946),
          locationName: row.gps_location_name || row.pickup_location,
          speedKmh: Number(row.gps_speed_kmh || 0),
          progressPercent: Number(row.gps_progress_percent || 0),
          updatedAtIST: formatIST(row.gps_updated_at || row.updated_at || row.created_at),
        },
        events: (row.events || []).map((ev) => ({
          id: ev.id,
          status: ev.status,
          locationName: ev.location_name,
          lat: ev.lat ? Number(ev.lat) : null,
          lng: ev.lng ? Number(ev.lng) : null,
          note: ev.note,
          timeIST: formatIST(ev.created_at),
        })),
      },
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/bookings/:bookingCode/gps-simulate  (Refreshes / simulates live GPS movement for active trips)
router.post('/:bookingCode/gps-simulate', async (req, res, next) => {
  try {
    const mobile = normalizeIndianMobile(req.body.mobile);
    const code = String(req.params.bookingCode || '').trim().toUpperCase();
    if (!code || !mobile) {
      return res.status(400).json({ error: 'Booking/Tracking ID and mobile number required.' });
    }

    const existing = await store.findBookingForTracking(code, mobile);
    if (!existing) {
      return res.status(404).json({ error: 'Booking not found.' });
    }
    if (['cancelled', 'rejected', 'completed'].includes(existing.status)) {
      return res.json({
        message: `Trip is ${existing.status}; GPS tracking is closed.`,
        gps: {
          lat: Number(existing.gps_lat || 12.9716),
          lng: Number(existing.gps_lng || 77.5946),
          locationName: existing.gps_location_name || existing.drop_location,
          speedKmh: 0,
          progressPercent: existing.status === 'completed' ? 100 : 0,
          updatedAtIST: formatIST(existing.gps_updated_at || existing.updated_at),
        },
      });
    }

    const currentProgress = Number(existing.gps_progress_percent || 10);
    const nextProgress = Math.min(95, currentProgress + 15);
    const nextLat = Number((Number(existing.gps_lat || 12.9716) + 0.012).toFixed(6));
    const nextLng = Number((Number(existing.gps_lng || 77.5946) + 0.015).toFixed(6));
    const nextSpeed = 42 + crypto.randomInt(0, 18);

    const nextStage =
      nextProgress >= 80
        ? 'out_for_delivery'
        : nextProgress >= 45
          ? 'in_transit'
          : existing.status === 'pending'
            ? 'accepted'
            : 'dispatched';

    const updated = await store.updateDeliveryStatusAndGps({
      bookingId: existing.id,
      status: nextStage,
      locationName:
        nextProgress >= 80
          ? `Approaching ${existing.drop_location}`
          : `En route between ${existing.pickup_location} & ${existing.drop_location}`,
      lat: nextLat,
      lng: nextLng,
      speedKmh: nextSpeed,
      progressPercent: nextProgress,
      note: `Live GPS ping (${nextSpeed} km/h, ${nextProgress}% complete).`,
    });

    res.json({
      status: updated.status,
      gps: {
        lat: Number(updated.gps_lat),
        lng: Number(updated.gps_lng),
        locationName: updated.gps_location_name,
        speedKmh: Number(updated.gps_speed_kmh),
        progressPercent: Number(updated.gps_progress_percent),
        updatedAtIST: formatIST(updated.gps_updated_at),
      },
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/bookings/cancel
router.post('/cancel', async (req, res, next) => {
  try {
    const bookingCode = String(req.body.bookingCode || '').trim().toUpperCase();
    const normalizedMobile = normalizeIndianMobile(req.body.mobile);

    if (!bookingCode || !normalizedMobile) {
      return res.status(400).json({
        error: 'Booking ID and mobile number are required to cancel.',
      });
    }

    const outcome = await store.cancelBookingByCustomer(bookingCode, normalizedMobile);
    if (outcome.notFound) {
      return res.status(404).json({ error: 'Matching booking not found.' });
    }
    if (outcome.invalidStatus) {
      return res.status(400).json({
        error: `Cannot cancel a booking that is already "${outcome.invalidStatus}".`,
      });
    }

    res.json({
      message: `Booking ${bookingCode} has been cancelled.`,
      status: 'cancelled',
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
