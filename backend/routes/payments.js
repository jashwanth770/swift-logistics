const crypto = require('crypto');
const express = require('express');
const store = require('../db/store');
const { formatIST } = require('../utils/timeAndFare');

const router = express.Router();

// POST /api/payments/create-order
router.post('/create-order', async (req, res, next) => {
  try {
    const bookingCode = String(req.body.bookingCode || '').trim().toUpperCase();
    if (!bookingCode) {
      return res.status(400).json({ error: 'Booking ID is required.' });
    }

    const booking = await store.getBookingForInvoice(bookingCode);
    if (!booking) {
      return res.status(404).json({ error: 'Booking not found.' });
    }

    const amountInr = Number(booking.estimated_fare_inr);
    const amountPaise = Math.round(amountInr * 100);

    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    const isDemo = String(process.env.PAYMENT_DEMO_MODE || 'true').toLowerCase() === 'true';

    if (keyId && keySecret && !isDemo) {
      const resp = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: amountPaise,
          currency: 'INR',
          receipt: booking.booking_code,
        }),
      });

      if (!resp.ok) {
        const text = await resp.text();
        throw new Error(`Razorpay order creation failed: ${text}`);
      }
      const order = await resp.json();
      return res.json({
        mode: 'razorpay',
        keyId,
        orderId: order.id,
        amountInr,
        amountPaise,
        currency: 'INR',
        bookingCode: booking.booking_code,
      });
    }

    res.json({
      mode: 'demo',
      orderId: `ORD-${crypto.randomInt(100000, 999999)}`,
      amountInr,
      amountPaise,
      currency: 'INR',
      bookingCode: booking.booking_code,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/payments/verify
router.post('/verify', async (req, res, next) => {
  try {
    const bookingCode = String(req.body.bookingCode || '').trim().toUpperCase();
    const method = String(req.body.method || 'UPI').trim();

    if (!bookingCode) {
      return res.status(400).json({ error: 'Booking ID is required.' });
    }

    const isCod = method.toUpperCase() === 'COD';
    let paymentId = req.body.razorpayPaymentId || `PAY-${crypto.randomInt(10000000, 99999999)}`;

    if (
      req.body.razorpayOrderId &&
      req.body.razorpayPaymentId &&
      req.body.razorpaySignature &&
      process.env.RAZORPAY_KEY_SECRET
    ) {
      const expectedSig = crypto
        .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
        .update(`${req.body.razorpayOrderId}|${req.body.razorpayPaymentId}`)
        .digest('hex');

      if (expectedSig !== req.body.razorpaySignature) {
        return res.status(400).json({ error: 'Invalid Razorpay payment signature.' });
      }
      paymentId = req.body.razorpayPaymentId;
    }

    const updated = await store.markBookingPayment({
      bookingCode,
      paymentStatus: isCod ? 'cod_pending' : 'paid',
      paymentMethod: isCod ? 'Cash on Delivery' : method,
      paymentId: isCod ? 'COD-ON-DELIVERY' : paymentId,
    });

    if (!updated) {
      return res.status(404).json({ error: 'Booking not found.' });
    }

    res.json({
      message: isCod
        ? 'Cash on Delivery selected. Please pay the driver upon completion.'
        : `Payment of ₹${updated.estimated_fare_inr} verified via ${method}!`,
      payment: {
        bookingCode: updated.booking_code,
        paymentStatus: updated.payment_status,
        paymentMethod: updated.payment_method,
        paymentId: updated.payment_id,
        paidAtIST: updated.paid_at ? formatIST(updated.paid_at) : null,
      },
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
