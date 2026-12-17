const crypto = require('crypto');
const store = require('../db/store');
const { normalizeIndianMobile } = require('../utils/timeAndFare');

const OTP_EXPIRY_MINUTES = Number(process.env.OTP_EXPIRY_MINUTES || 10);
const TOKEN_SECRET = process.env.TOKEN_SECRET || 'dev-only-change-in-production';

function hashOtp(mobile, otp) {
  return crypto
    .createHmac('sha256', TOKEN_SECRET)
    .update(`${mobile}:${otp}`)
    .digest('hex');
}

function generateNumericOtp() {
  return String(crypto.randomInt(100000, 999999));
}

function createVerificationToken(mobile) {
  const payload = {
    mobile,
    exp: Date.now() + 30 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', TOKEN_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyVerificationToken(token, expectedMobile) {
  if (!token || typeof token !== 'string' || !token.includes('.')) {
    return false;
  }
  const [encoded, sig] = token.split('.');
  const expectedSig = crypto
    .createHmac('sha256', TOKEN_SECRET)
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return false;
  }

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (payload.exp < Date.now()) return false;
    return payload.mobile === expectedMobile;
  } catch {
    return false;
  }
}

async function sendOtpViaWhatsAppOrSms(mobile, otp) {
  const provider = (process.env.WHATSAPP_PROVIDER || 'none').toLowerCase();
  const businessName = process.env.BUSINESS_NAME || 'SwiftMove Logistics';

  if (provider === 'twilio' && process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN) {
    const sid = process.env.TWILIO_ACCOUNT_SID;
    const auth = process.env.TWILIO_AUTH_TOKEN;
    const from = process.env.TWILIO_WHATSAPP_FROM;
    const body = new URLSearchParams({
      From: from,
      To: `whatsapp:${mobile}`,
      Body: `Your ${businessName} booking verification OTP is ${otp}. Valid for ${OTP_EXPIRY_MINUTES} minutes.`,
    });

    const resp = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(`${sid}:${auth}`).toString('base64')}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: body.toString(),
    });
    if (!resp.ok) {
      const errText = await resp.text();
      throw new Error(`Twilio OTP failed: ${errText}`);
    }
    return { delivered: true, channel: 'whatsapp' };
  }

  return { delivered: false, channel: 'demo' };
}

async function createAndSendOtp(rawMobile) {
  const mobile = normalizeIndianMobile(rawMobile);
  if (!mobile) {
    const err = new Error('Please enter a valid 10-digit Indian mobile number.');
    err.statusCode = 400;
    throw err;
  }

  const otp = generateNumericOtp();
  const otpHash = hashOtp(mobile, otp);
  const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);

  await store.insertOtp({ mobile, otpHash, expiresAt });

  let delivery = { delivered: false, channel: 'demo' };
  try {
    delivery = await sendOtpViaWhatsAppOrSms(mobile, otp);
  } catch (err) {
    console.warn('OTP live delivery failed, checking demo fallback:', err.message);
  }

  const isDemoMode = String(process.env.OTP_DEMO_MODE || 'true').toLowerCase() === 'true';
  if (!delivery.delivered && !isDemoMode) {
    const err = new Error('Unable to send OTP right now. Please try again shortly.');
    err.statusCode = 502;
    throw err;
  }

  return {
    mobile,
    expiresInMinutes: OTP_EXPIRY_MINUTES,
    channel: delivery.channel,
    ...(isDemoMode ? { demoOtp: otp } : {}),
  };
}

async function verifyOtpCode(rawMobile, otp) {
  const mobile = normalizeIndianMobile(rawMobile);
  if (!mobile || !/^\d{6}$/.test(String(otp || '').trim())) {
    const err = new Error('Valid mobile number and 6-digit OTP are required.');
    err.statusCode = 400;
    throw err;
  }

  const record = await store.getLatestUnverifiedOtp(mobile);
  if (!record) {
    const err = new Error('No active OTP found. Please request a new OTP.');
    err.statusCode = 400;
    throw err;
  }

  if (new Date(record.expires_at).getTime() < Date.now()) {
    const err = new Error('OTP has expired. Please request a new OTP.');
    err.statusCode = 400;
    throw err;
  }

  if (record.attempts >= 5) {
    const err = new Error('Too many wrong attempts. Please request a new OTP.');
    err.statusCode = 429;
    throw err;
  }

  const expectedHash = hashOtp(mobile, String(otp).trim());
  if (expectedHash !== record.otp_hash) {
    await store.incrementOtpAttempts(record.id);
    const err = new Error('Invalid OTP. Please check and try again.');
    err.statusCode = 400;
    throw err;
  }

  await store.markOtpVerified(record.id);

  return {
    verified: true,
    mobile,
    verificationToken: createVerificationToken(mobile),
  };
}

module.exports = {
  createAndSendOtp,
  verifyOtpCode,
  verifyVerificationToken,
};
