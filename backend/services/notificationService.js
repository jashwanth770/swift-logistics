const nodemailer = require('nodemailer');
const store = require('../db/store');
const { formatIST, formatINR } = require('../utils/timeAndFare');

const MAX_RETRY_ATTEMPTS = 3;

function createEmailTransporter() {
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) {
    return null;
  }
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: String(process.env.SMTP_SECURE || 'false').toLowerCase() === 'true',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
}

function buildBookingDetailsText(booking) {
  const businessName = process.env.BUSINESS_NAME || 'SwiftMove Logistics';
  const extraDetails =
    booking.vehicle_type === 'car' || booking.vehicle_type === 'bus'
      ? `Passengers: ${booking.passengers_count}`
      : `Goods: ${booking.goods_type} (${booking.goods_weight_kg} kg)`;

  return [
    `NEW VEHICLE BOOKING - ${businessName}`,
    `Booking ID: ${booking.booking_code}`,
    `Tracking ID: ${booking.tracking_id || booking.booking_code}`,
    `Booked At: ${formatIST(booking.created_at)}`,
    ``,
    `--- CUSTOMER DETAILS ---`,
    `Name: ${booking.customer_name}`,
    `Mobile: ${booking.customer_mobile}`,
    `Email: ${booking.customer_email}`,
    `Address: ${booking.customer_address}`,
    ``,
    `--- VEHICLE DETAILS ---`,
    `Type: ${booking.vehicle_type.toUpperCase()}`,
    `Model: ${booking.vehicle_model}`,
    `Reg No: ${booking.registration_number}`,
    `Driver: ${booking.with_driver ? 'With Driver' : 'Self Drive (Without Driver)'}`,
    ``,
    `--- TRIP DETAILS ---`,
    `Pickup: ${booking.pickup_location}`,
    `Drop: ${booking.drop_location}`,
    `Start: ${formatIST(booking.start_time)}`,
    `End: ${formatIST(booking.end_time)}`,
    `Est. Distance: ${booking.estimated_km} km`,
    `${extraDetails}`,
    `Estimated Fare: ${formatINR(booking.estimated_fare_inr)}`,
    `Notes: ${booking.notes || 'None'}`,
  ].join('\n');
}

function buildOwnerEmailHtml(booking) {
  const businessName = process.env.BUSINESS_NAME || 'SwiftMove Logistics';
  const extraRow =
    booking.vehicle_type === 'car' || booking.vehicle_type === 'bus'
      ? `<tr><td><strong>Passengers</strong></td><td>${booking.passengers_count}</td></tr>`
      : `<tr><td><strong>Goods & Weight</strong></td><td>${booking.goods_type} (${booking.goods_weight_kg} kg)</td></tr>`;

  return `
    <div style="font-family: Arial, sans-serif; max-width: 640px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 10px; overflow: hidden;">
      <div style="background: #0f4c81; color: #ffffff; padding: 18px 24px;">
        <h2 style="margin: 0; font-size: 20px;">New Booking Alert — ${businessName}</h2>
        <p style="margin: 6px 0 0; font-size: 14px; color: #fed7aa;">
          Booking ID: <strong>${booking.booking_code}</strong> • Tracking ID: <strong>${booking.tracking_id || booking.booking_code}</strong> • ${formatIST(booking.created_at)}
        </p>
      </div>
      <div style="padding: 20px 24px; color: #1e293b;">
        <h3 style="color: #0f4c81; border-bottom: 2px solid #f97316; padding-bottom: 6px;">Customer Details</h3>
        <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
          <tr><td style="padding: 6px 0; width: 38%;"><strong>Name</strong></td><td>${booking.customer_name}</td></tr>
          <tr><td style="padding: 6px 0;"><strong>Mobile</strong></td><td><a href="tel:${booking.customer_mobile}">${booking.customer_mobile}</a></td></tr>
          <tr><td style="padding: 6px 0;"><strong>Email</strong></td><td>${booking.customer_email}</td></tr>
          <tr><td style="padding: 6px 0;"><strong>Address</strong></td><td>${booking.customer_address}</td></tr>
        </table>

        <h3 style="color: #0f4c81; border-bottom: 2px solid #f97316; padding-bottom: 6px; margin-top: 20px;">Vehicle & Trip Details</h3>
        <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
          <tr><td style="padding: 6px 0; width: 38%;"><strong>Vehicle Type</strong></td><td>${booking.vehicle_type.toUpperCase()}</td></tr>
          <tr><td style="padding: 6px 0;"><strong>Model</strong></td><td>${booking.vehicle_model}</td></tr>
          <tr><td style="padding: 6px 0;"><strong>Reg. Number</strong></td><td>${booking.registration_number}</td></tr>
          <tr><td style="padding: 6px 0;"><strong>Pickup</strong></td><td>${booking.pickup_location}</td></tr>
          <tr><td style="padding: 6px 0;"><strong>Drop</strong></td><td>${booking.drop_location}</td></tr>
          <tr><td style="padding: 6px 0;"><strong>Start (IST)</strong></td><td>${formatIST(booking.start_time)}</td></tr>
          <tr><td style="padding: 6px 0;"><strong>End (IST)</strong></td><td>${formatIST(booking.end_time)}</td></tr>
          <tr><td style="padding: 6px 0;"><strong>Driver Option</strong></td><td>${booking.with_driver ? 'With Driver' : 'Without Driver'}</td></tr>
          ${extraRow}
          <tr><td style="padding: 6px 0;"><strong>Estimated Fare</strong></td><td style="font-size: 16px; color: #ea580c;"><strong>${formatINR(booking.estimated_fare_inr)}</strong></td></tr>
          <tr><td style="padding: 6px 0;"><strong>Notes</strong></td><td>${booking.notes || 'None'}</td></tr>
        </table>
      </div>
    </div>
  `;
}

function buildCustomerEmailHtml(booking) {
  const businessName = process.env.BUSINESS_NAME || 'SwiftMove Logistics';
  return `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 10px; overflow: hidden;">
      <div style="background: #0f4c81; color: #ffffff; padding: 18px 24px;">
        <h2 style="margin: 0;">Booking Received — ${businessName}</h2>
        <p style="margin: 6px 0 0; color: #fed7aa;">Booking ID: <strong>${booking.booking_code}</strong></p>
      </div>
      <div style="padding: 20px 24px; color: #1e293b; font-size: 14px;">
        <p>Hi ${booking.customer_name},</p>
        <p>Thank you for booking with <strong>${businessName}</strong>. Here is your booking summary:</p>
        <ul>
          <li><strong>Vehicle:</strong> ${booking.vehicle_model} (${booking.vehicle_type.toUpperCase()} — ${booking.registration_number})</li>
          <li><strong>Pickup:</strong> ${booking.pickup_location}</li>
          <li><strong>Drop:</strong> ${booking.drop_location}</li>
          <li><strong>Start Time:</strong> ${formatIST(booking.start_time)}</li>
          <li><strong>End Time:</strong> ${formatIST(booking.end_time)}</li>
          <li><strong>Estimated Fare:</strong> ${formatINR(booking.estimated_fare_inr)}</li>
          <li><strong>Status:</strong> Pending Owner Confirmation</li>
        </ul>
        <p>You can track or manage your booking anytime using Booking ID <strong>${booking.booking_code}</strong> and mobile <strong>${booking.customer_mobile}</strong>.</p>
      </div>
    </div>
  `;
}

async function sendEmail({ to, subject, text, html }) {
  const transporter = createEmailTransporter();
  if (!transporter) {
    throw new Error('SMTP credentials are not configured in backend/.env');
  }
  await transporter.sendMail({
    from: process.env.EMAIL_FROM || process.env.SMTP_USER,
    to,
    subject,
    text,
    html,
  });
}

async function sendWhatsAppMessage(toNumber, messageText) {
  const provider = (process.env.WHATSAPP_PROVIDER || 'none').toLowerCase();

  if (provider === 'twilio') {
    const sid = process.env.TWILIO_ACCOUNT_SID;
    const auth = process.env.TWILIO_AUTH_TOKEN;
    const from = process.env.TWILIO_WHATSAPP_FROM;
    if (!sid || !auth || !from) {
      throw new Error('Twilio WhatsApp credentials are missing in backend/.env');
    }

    const toFormatted = toNumber.startsWith('whatsapp:') ? toNumber : `whatsapp:${toNumber}`;
    const body = new URLSearchParams({
      From: from,
      To: toFormatted,
      Body: messageText,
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
      const errBody = await resp.text();
      throw new Error(`Twilio API error (${resp.status}): ${errBody}`);
    }
    return;
  }

  if (provider === 'meta') {
    const token = process.env.META_WHATSAPP_TOKEN;
    const phoneId = process.env.META_PHONE_NUMBER_ID;
    if (!token || !phoneId) {
      throw new Error('Meta WhatsApp Cloud API credentials are missing in backend/.env');
    }

    const cleanRecipient = toNumber.replace(/\D/g, '');
    const resp = await fetch(`https://graph.facebook.com/v21.0/${phoneId}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: cleanRecipient,
        type: 'text',
        text: { body: messageText },
      }),
    });

    if (!resp.ok) {
      const errBody = await resp.text();
      throw new Error(`Meta WhatsApp API error (${resp.status}): ${errBody}`);
    }
    return;
  }

  throw new Error('WHATSAPP_PROVIDER is set to "none" (not configured yet)');
}

async function logAttempt(bookingId, channel, recipient, status, attemptNumber, errorMessage = null) {
  await store.logNotificationAttempt({
    bookingId,
    channel,
    recipient,
    status,
    attemptNumber,
    errorMessage,
  });
}

async function runWithRetries(bookingId, channel, recipient, taskFn) {
  let lastError = null;

  for (let attempt = 1; attempt <= MAX_RETRY_ATTEMPTS; attempt++) {
    try {
      await taskFn();
      await logAttempt(bookingId, channel, recipient, 'sent', attempt, null);
      return { status: 'sent', attempts: attempt, error: null };
    } catch (err) {
      lastError = err.message || String(err);
      await logAttempt(bookingId, channel, recipient, 'failed', attempt, lastError);
      if (attempt < MAX_RETRY_ATTEMPTS) {
        // Short backoff before retrying (1s, 2s)
        await new Promise((resolve) => setTimeout(resolve, attempt * 1000));
      }
    }
  }

  return { status: 'failed', attempts: MAX_RETRY_ATTEMPTS, error: lastError };
}

async function getFullBookingForNotification(bookingId) {
  return store.getFullBookingById(bookingId);
}

/**
 * Sends instant Owner Email, Owner WhatsApp, and Customer Confirmation Email.
 * Never throws; always records sent/failed flags on the booking row for dashboard visibility.
 */
async function dispatchBookingNotifications(bookingId) {
  const booking = await getFullBookingForNotification(bookingId);
  if (!booking) return null;

  const ownerEmail = process.env.OWNER_EMAIL || 'owner@example.com';
  const ownerWhatsApp = process.env.OWNER_WHATSAPP || '+919876543210';
  const businessName = process.env.BUSINESS_NAME || 'SwiftMove Logistics';

  const summaryText = buildBookingDetailsText(booking);
  const ownerHtml = buildOwnerEmailHtml(booking);
  const customerHtml = buildCustomerEmailHtml(booking);

  const [ownerEmailRes, ownerWaRes, customerEmailRes] = await Promise.all([
    runWithRetries(booking.id, 'owner_email', ownerEmail, () =>
      sendEmail({
        to: ownerEmail,
        subject: `[New Booking ${booking.booking_code}] ${booking.vehicle_type.toUpperCase()} - ${booking.customer_name}`,
        text: summaryText,
        html: ownerHtml,
      })
    ),
    runWithRetries(booking.id, 'owner_whatsapp', ownerWhatsApp, () =>
      sendWhatsAppMessage(ownerWhatsApp, summaryText)
    ),
    runWithRetries(booking.id, 'customer_email', booking.customer_email, () =>
      sendEmail({
        to: booking.customer_email,
        subject: `Booking Confirmation ${booking.booking_code} — ${businessName}`,
        text: `Thank you for booking with ${businessName}.\n\n${summaryText}`,
        html: customerHtml,
      })
    ),
  ]);

  const errors = [
    ownerEmailRes.error ? `Owner Email: ${ownerEmailRes.error}` : null,
    ownerWaRes.error ? `Owner WhatsApp: ${ownerWaRes.error}` : null,
    customerEmailRes.error ? `Customer Email: ${customerEmailRes.error}` : null,
  ].filter(Boolean);

  await store.updateBookingNotificationFlags({
    bookingId: booking.id,
    emailStatus: ownerEmailRes.status,
    whatsappStatus: ownerWaRes.status,
    customerEmailStatus: customerEmailRes.status,
    lastError: errors.length ? errors.join(' | ') : null,
  });

  return {
    bookingCode: booking.booking_code,
    ownerEmail: ownerEmailRes.status,
    ownerWhatsApp: ownerWaRes.status,
    customerEmail: customerEmailRes.status,
    errors,
  };
}

/**
 * Notifies the customer via Email (and WhatsApp if configured) when the owner
 * accepts, rejects, completes a booking, or assigns a driver.
 */
async function notifyCustomerStatusChange(bookingId, newStatus) {
  const booking = await store.getFullBookingById(bookingId);
  if (!booking) return null;

  const businessName = process.env.BUSINESS_NAME || 'SwiftMove Logistics';
  const statusLabel = newStatus.toUpperCase();
  const driverLine = booking.driver_name
    ? `Assigned Driver: ${booking.driver_name} (${booking.driver_mobile})`
    : '';

  const text = [
    `Hello ${booking.customer_name},`,
    ``,
    `Your ${businessName} booking (${booking.booking_code}) is now: ${statusLabel}.`,
    `Vehicle: ${booking.vehicle_model} (${booking.vehicle_type.toUpperCase()} — ${booking.registration_number})`,
    `Route: ${booking.pickup_location} -> ${booking.drop_location}`,
    `Start: ${formatIST(booking.start_time)}`,
    `End: ${formatIST(booking.end_time)}`,
    `Estimated Fare: ${formatINR(booking.estimated_fare_inr)}`,
    driverLine,
  ]
    .filter(Boolean)
    .join('\n');

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 10px; overflow: hidden;">
      <div style="background: #0f4c81; color: #ffffff; padding: 16px 24px;">
        <h2 style="margin: 0;">Booking Status Update — ${businessName}</h2>
        <p style="margin: 6px 0 0; color: #fed7aa;">
          Booking ID: <strong>${booking.booking_code}</strong> • Status: <strong>${statusLabel}</strong>
        </p>
      </div>
      <div style="padding: 20px 24px; color: #1e293b; font-size: 14px;">
        <p>Hi ${booking.customer_name},</p>
        <p>Your booking status has been updated to <strong>${statusLabel}</strong>.</p>
        <ul>
          <li><strong>Vehicle:</strong> ${booking.vehicle_model} (${booking.vehicle_type.toUpperCase()} — ${booking.registration_number})</li>
          <li><strong>Pickup:</strong> ${booking.pickup_location}</li>
          <li><strong>Drop:</strong> ${booking.drop_location}</li>
          <li><strong>Start:</strong> ${formatIST(booking.start_time)}</li>
          <li><strong>End:</strong> ${formatIST(booking.end_time)}</li>
          <li><strong>Estimated Fare:</strong> ${formatINR(booking.estimated_fare_inr)}</li>
          ${booking.driver_name ? `<li><strong>Assigned Driver:</strong> ${booking.driver_name} (${booking.driver_mobile})</li>` : ''}
        </ul>
      </div>
    </div>
  `;

  const emailRes = await runWithRetries(booking.id, 'customer_email', booking.customer_email, () =>
    sendEmail({
      to: booking.customer_email,
      subject: `Booking ${booking.booking_code} Update: ${statusLabel} — ${businessName}`,
      text,
      html,
    })
  );

  // Best-effort WhatsApp update to customer if provider is configured
  const provider = (process.env.WHATSAPP_PROVIDER || 'none').toLowerCase();
  if (provider !== 'none') {
    await sendWhatsAppMessage(booking.customer_mobile, text).catch((err) => {
      console.warn('Customer WhatsApp update failed:', err.message);
    });
  }

  return { customerEmail: emailRes.status };
}

module.exports = {
  dispatchBookingNotifications,
  notifyCustomerStatusChange,
};
