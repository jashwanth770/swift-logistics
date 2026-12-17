const express = require('express');
const rateLimit = require('express-rate-limit');
const { createAndSendOtp, verifyOtpCode } = require('../services/otpService');

const router = express.Router();

const otpLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many OTP requests. Please wait a few minutes and try again.' },
});

// POST /api/otp/send
router.post('/send', otpLimiter, async (req, res, next) => {
  try {
    const result = await createAndSendOtp(req.body.mobile);
    res.json({
      message:
        result.channel === 'demo'
          ? 'Demo OTP generated (configure WhatsApp/SMS in .env for live delivery).'
          : `OTP sent to ${result.mobile}.`,
      ...result,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/otp/verify
router.post('/verify', async (req, res, next) => {
  try {
    const result = await verifyOtpCode(req.body.mobile, req.body.otp);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
