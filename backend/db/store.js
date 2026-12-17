const db = require('./index');
const {
  readData,
  writeData,
  getISTDateKey,
  getISTMonthKey,
} = require('./localStore');

function isLocalMode() {
  if (String(process.env.USE_LOCAL_DB || '').toLowerCase() === 'true') {
    return true;
  }
  const dbUrl = process.env.DATABASE_URL || '';
  return !dbUrl || dbUrl.includes('your-project-ref');
}

const TYPE_ORDER = { bike: 1, car: 2, bus: 3, lorry: 4 };
const ACTIVE_BOOKING_STATUSES = [
  'pending',
  'accepted',
  'dispatched',
  'in_transit',
  'out_for_delivery',
];

const STATUS_PROGRESS_DEFAULT = {
  pending: 5,
  accepted: 20,
  dispatched: 40,
  in_transit: 65,
  out_for_delivery: 88,
  completed: 100,
  rejected: 0,
  cancelled: 0,
};

// ---------------- CUSTOMERS (AUTH) ----------------

async function createCustomer({ name, mobile, email, address, passwordHash }) {
  if (isLocalMode()) {
    const data = readData();
    if (data.customers.some((c) => c.mobile === mobile || c.email === email)) {
      const err = new Error('An account with this mobile number or email already exists.');
      err.statusCode = 409;
      throw err;
    }
    data.counters.customers += 1;
    const created = {
      id: data.counters.customers,
      name,
      mobile,
      email,
      address,
      password_hash: passwordHash,
      created_at: new Date().toISOString(),
    };
    data.customers.push(created);
    writeData(data);
    return created;
  }

  try {
    const { rows } = await db.query(
      `INSERT INTO customers (name, mobile, email, address, password_hash)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, name, mobile, email, address, created_at`,
      [name, mobile, email, address, passwordHash]
    );
    return rows[0];
  } catch (err) {
    if (err.code === '23505') {
      const conflictErr = new Error('An account with this mobile number or email already exists.');
      conflictErr.statusCode = 409;
      throw conflictErr;
    }
    throw err;
  }
}

async function findCustomerByLogin(loginIdentifier, normalizedMobile) {
  if (isLocalMode()) {
    const data = readData();
    const emailLower = String(loginIdentifier || '').trim().toLowerCase();
    return (
      data.customers.find(
        (c) => c.email === emailLower || (normalizedMobile && c.mobile === normalizedMobile)
      ) || null
    );
  }

  const emailLower = String(loginIdentifier || '').trim().toLowerCase();
  const { rows } = await db.query(
    `SELECT * FROM customers WHERE email = $1 OR ($2::text IS NOT NULL AND mobile = $2) LIMIT 1`,
    [emailLower, normalizedMobile]
  );
  return rows[0] || null;
}

async function getCustomerById(customerId) {
  if (isLocalMode()) {
    const data = readData();
    const c = data.customers.find((r) => r.id === Number(customerId));
    if (!c) return null;
    const { password_hash: _pw, ...safe } = c;
    return safe;
  }

  const { rows } = await db.query(
    `SELECT id, name, mobile, email, address, created_at FROM customers WHERE id = $1`,
    [customerId]
  );
  return rows[0] || null;
}

async function listBookingsByCustomer(customerId, mobile) {
  if (isLocalMode()) {
    const data = readData();
    return data.bookings
      .filter((b) => b.customer_id === Number(customerId) || b.customer_mobile === mobile)
      .map((b) => {
        const v = data.vehicles.find((veh) => veh.id === b.vehicle_id);
        const d = b.assigned_driver_id
          ? data.drivers.find((drv) => drv.id === b.assigned_driver_id)
          : null;
        return {
          ...b,
          vehicle_type: v?.type,
          vehicle_model: v?.model,
          registration_number: v?.registration_number,
          driver_name: d?.name || null,
          driver_mobile: d?.mobile || null,
        };
      })
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }

  const { rows } = await db.query(
    `SELECT b.*, v.type AS vehicle_type, v.model AS vehicle_model, v.registration_number,
            d.name AS driver_name, d.mobile AS driver_mobile
     FROM bookings b
     JOIN vehicles v ON v.id = b.vehicle_id
     LEFT JOIN drivers d ON d.id = b.assigned_driver_id
     WHERE b.customer_id = $1 OR b.customer_mobile = $2
     ORDER BY b.created_at DESC`,
    [customerId, mobile]
  );
  return rows;
}

// ---------------- VEHICLES ----------------

async function listVehicles({ type, availableOnly } = {}) {
  if (isLocalMode()) {
    const data = readData();
    return data.vehicles
      .filter((v) => (!type || type === 'all' ? true : v.type === type))
      .filter((v) => (availableOnly ? v.is_available : true))
      .sort(
        (a, b) =>
          (TYPE_ORDER[a.type] || 99) - (TYPE_ORDER[b.type] || 99) ||
          Number(a.price_per_km) - Number(b.price_per_km)
      );
  }

  const conditions = [];
  const params = [];
  if (type && type !== 'all') {
    params.push(type);
    conditions.push(`type = $${params.length}`);
  }
  if (availableOnly) {
    conditions.push(`is_available = TRUE`);
  }
  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const { rows } = await db.query(
    `SELECT id, type, model, registration_number, capacity_label,
            seat_capacity, load_capacity_kg, price_per_km, price_per_day,
            driver_daily_rate, photo_url, is_available
     FROM vehicles
     ${whereClause}
     ORDER BY CASE type
       WHEN 'bike' THEN 1 WHEN 'car' THEN 2 WHEN 'bus' THEN 3 WHEN 'lorry' THEN 4
     END, price_per_km ASC`,
    params
  );
  return rows;
}

async function getVehicleById(vehicleId) {
  if (isLocalMode()) {
    const data = readData();
    return data.vehicles.find((v) => v.id === Number(vehicleId)) || null;
  }
  const { rows } = await db.query(`SELECT * FROM vehicles WHERE id = $1`, [vehicleId]);
  return rows[0] || null;
}

async function createVehicle(fields) {
  if (isLocalMode()) {
    const data = readData();
    if (
      data.vehicles.some(
        (v) => v.registration_number.toUpperCase() === fields.registrationNumber
      )
    ) {
      const err = new Error('A vehicle with this registration number already exists.');
      err.statusCode = 409;
      throw err;
    }
    data.counters.vehicles += 1;
    const created = {
      id: data.counters.vehicles,
      type: fields.type,
      model: fields.model,
      registration_number: fields.registrationNumber,
      capacity_label: fields.capacityLabel,
      seat_capacity: fields.seatCapacity,
      load_capacity_kg: fields.loadCapacityKg,
      price_per_km: fields.pricePerKm,
      price_per_day: fields.pricePerDay,
      driver_daily_rate: fields.driverDailyRate,
      photo_url: fields.photoUrl || null,
      is_available: fields.isAvailable,
      created_at: new Date().toISOString(),
    };
    data.vehicles.push(created);
    writeData(data);
    return created;
  }

  const { rows } = await db.query(
    `INSERT INTO vehicles (
      type, model, registration_number, capacity_label,
      seat_capacity, load_capacity_kg, price_per_km, price_per_day,
      driver_daily_rate, photo_url, is_available
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
    RETURNING *`,
    [
      fields.type,
      fields.model,
      fields.registrationNumber,
      fields.capacityLabel,
      fields.seatCapacity,
      fields.loadCapacityKg,
      fields.pricePerKm,
      fields.pricePerDay,
      fields.driverDailyRate,
      fields.photoUrl || null,
      fields.isAvailable,
    ]
  );
  return rows[0];
}

async function updateVehicle(vehicleId, updates) {
  if (isLocalMode()) {
    const data = readData();
    const idx = data.vehicles.findIndex((v) => v.id === Number(vehicleId));
    if (idx === -1) return null;
    const v = data.vehicles[idx];
    data.vehicles[idx] = {
      ...v,
      model: updates.model ?? v.model,
      capacity_label: updates.capacityLabel ?? v.capacity_label,
      seat_capacity: updates.seatCapacity ?? v.seat_capacity,
      load_capacity_kg: updates.loadCapacityKg ?? v.load_capacity_kg,
      price_per_km: updates.pricePerKm ?? v.price_per_km,
      price_per_day: updates.pricePerDay ?? v.price_per_day,
      driver_daily_rate: updates.driverDailyRate ?? v.driver_daily_rate,
      photo_url: updates.photoUrl ?? v.photo_url,
      is_available:
        typeof updates.isAvailable === 'boolean' ? updates.isAvailable : v.is_available,
    };
    writeData(data);
    return data.vehicles[idx];
  }

  const { rows } = await db.query(
    `UPDATE vehicles
     SET model = COALESCE($1, model),
         capacity_label = COALESCE($2, capacity_label),
         seat_capacity = COALESCE($3, seat_capacity),
         load_capacity_kg = COALESCE($4, load_capacity_kg),
         price_per_km = COALESCE($5, price_per_km),
         price_per_day = COALESCE($6, price_per_day),
         driver_daily_rate = COALESCE($7, driver_daily_rate),
         photo_url = COALESCE($8, photo_url),
         is_available = COALESCE($9, is_available)
     WHERE id = $10
     RETURNING *`,
    [
      updates.model ?? null,
      updates.capacityLabel ?? null,
      updates.seatCapacity ?? null,
      updates.loadCapacityKg ?? null,
      updates.pricePerKm ?? null,
      updates.pricePerDay ?? null,
      updates.driverDailyRate ?? null,
      updates.photoUrl ?? null,
      typeof updates.isAvailable === 'boolean' ? updates.isAvailable : null,
      vehicleId,
    ]
  );
  return rows[0] || null;
}

async function deleteVehicle(vehicleId) {
  if (isLocalMode()) {
    const data = readData();
    const hasBookings = data.bookings.some((b) => b.vehicle_id === Number(vehicleId));
    if (hasBookings) return { conflict: true };
    const before = data.vehicles.length;
    data.vehicles = data.vehicles.filter((v) => v.id !== Number(vehicleId));
    if (data.vehicles.length === before) return { notFound: true };
    writeData(data);
    return { deleted: true };
  }

  const { rows: existingBookings } = await db.query(
    `SELECT 1 FROM bookings WHERE vehicle_id = $1 LIMIT 1`,
    [vehicleId]
  );
  if (existingBookings.length > 0) return { conflict: true };
  const { rowCount } = await db.query(`DELETE FROM vehicles WHERE id = $1`, [vehicleId]);
  if (!rowCount) return { notFound: true };
  return { deleted: true };
}

// ---------------- OTP ----------------

async function insertOtp({ mobile, otpHash, expiresAt }) {
  if (isLocalMode()) {
    const data = readData();
    data.counters.otp_verifications += 1;
    data.otp_verifications.push({
      id: data.counters.otp_verifications,
      mobile,
      otp_hash: otpHash,
      expires_at: expiresAt.toISOString(),
      verified: false,
      attempts: 0,
      created_at: new Date().toISOString(),
    });
    writeData(data);
    return;
  }

  await db.query(
    `INSERT INTO otp_verifications (mobile, otp_hash, expires_at) VALUES ($1, $2, $3)`,
    [mobile, otpHash, expiresAt]
  );
}

async function getLatestUnverifiedOtp(mobile) {
  if (isLocalMode()) {
    const data = readData();
    const matches = data.otp_verifications.filter(
      (r) => r.mobile === mobile && !r.verified
    );
    return matches[matches.length - 1] || null;
  }

  const { rows } = await db.query(
    `SELECT * FROM otp_verifications
     WHERE mobile = $1 AND verified = FALSE
     ORDER BY created_at DESC LIMIT 1`,
    [mobile]
  );
  return rows[0] || null;
}

async function incrementOtpAttempts(id) {
  if (isLocalMode()) {
    const data = readData();
    const row = data.otp_verifications.find((r) => r.id === id);
    if (row) row.attempts += 1;
    writeData(data);
    return;
  }
  await db.query(`UPDATE otp_verifications SET attempts = attempts + 1 WHERE id = $1`, [id]);
}

async function markOtpVerified(id) {
  if (isLocalMode()) {
    const data = readData();
    const row = data.otp_verifications.find((r) => r.id === id);
    if (row) row.verified = true;
    writeData(data);
    return;
  }
  await db.query(`UPDATE otp_verifications SET verified = TRUE WHERE id = $1`, [id]);
}

// ---------------- BOOKINGS ----------------

async function findOverlappingBooking(vehicleId, startTime, endTime) {
  if (isLocalMode()) {
    const data = readData();
    const startMs = startTime.getTime();
    const endMs = endTime.getTime();
    return (
      data.bookings.find(
        (b) =>
          b.vehicle_id === Number(vehicleId) &&
          ACTIVE_BOOKING_STATUSES.includes(b.status) &&
          new Date(b.start_time).getTime() < endMs &&
          new Date(b.end_time).getTime() > startMs
      ) || null
    );
  }

  const { rows } = await db.query(
    `SELECT booking_code, start_time, end_time
     FROM bookings
     WHERE vehicle_id = $1
       AND status IN ('pending', 'accepted', 'dispatched', 'in_transit', 'out_for_delivery')
       AND start_time < $3
       AND end_time > $2
     LIMIT 1`,
    [vehicleId, startTime.toISOString(), endTime.toISOString()]
  );
  return rows[0] || null;
}

async function createBookingTransaction({ vehicleId, validateAndCompute }) {
  if (isLocalMode()) {
    const data = readData();
    const vehicle = data.vehicles.find((v) => v.id === Number(vehicleId)) || null;
    const prepared = await validateAndCompute(vehicle, (s, e) => {
      const startMs = s.getTime();
      const endMs = e.getTime();
      return (
        data.bookings.find(
          (b) =>
            b.vehicle_id === Number(vehicleId) &&
            ACTIVE_BOOKING_STATUSES.includes(b.status) &&
            new Date(b.start_time).getTime() < endMs &&
            new Date(b.end_time).getTime() > startMs
        ) || null
      );
    });
    if (prepared.errorResponse) return prepared;

    const { payload } = prepared;
    data.counters.bookings += 1;
    const now = new Date().toISOString();
    const saved = {
      id: data.counters.bookings,
      booking_code: payload.bookingCode,
      tracking_id: payload.trackingId,
      invoice_number: payload.invoiceNumber,
      customer_id: payload.customerId || null,
      vehicle_id: Number(vehicleId),
      assigned_driver_id: null,
      customer_name: payload.customerName,
      customer_mobile: payload.customerMobile,
      customer_email: payload.customerEmail,
      customer_address: payload.customerAddress,
      pickup_location: payload.pickupLocation,
      drop_location: payload.dropLocation,
      start_time: payload.startTime.toISOString(),
      end_time: payload.endTime.toISOString(),
      estimated_km: payload.estimatedKm,
      passengers_count: payload.passengersCount,
      goods_type: payload.goodsType,
      goods_weight_kg: payload.goodsWeightKg,
      with_driver: payload.withDriver,
      notes: payload.notes || null,
      estimated_fare_inr: payload.estimatedFareInr,
      status: 'pending',
      payment_status: 'unpaid',
      payment_method: null,
      payment_id: null,
      paid_at: null,
      gps_lat: 12.9716,
      gps_lng: 77.5946,
      gps_location_name: payload.pickupLocation,
      gps_speed_kmh: 0,
      gps_progress_percent: 5,
      gps_updated_at: now,
      email_notification_status: 'pending',
      whatsapp_notification_status: 'pending',
      customer_email_status: 'pending',
      notification_attempts: 0,
      last_notification_error: null,
      created_at: now,
      updated_at: now,
    };
    data.bookings.push(saved);

    data.counters.delivery_tracking_events += 1;
    data.delivery_tracking_events.push({
      id: data.counters.delivery_tracking_events,
      booking_id: saved.id,
      status: 'pending',
      location_name: payload.pickupLocation,
      lat: 12.9716,
      lng: 77.5946,
      note: 'Booking created & awaiting dispatch approval.',
      created_at: now,
    });

    writeData(data);
    return { saved, vehicle };
  }

  const client = await db.getClient();
  let committed = false;
  try {
    await client.query('BEGIN');
    const { rows: vehicleRows } = await client.query(
      `SELECT * FROM vehicles WHERE id = $1 FOR UPDATE`,
      [vehicleId]
    );
    const vehicle = vehicleRows[0] || null;

    const prepared = await validateAndCompute(vehicle, async (s, e) => {
      const { rows } = await client.query(
        `SELECT id, booking_code, start_time, end_time
         FROM bookings
         WHERE vehicle_id = $1
           AND status IN ('pending', 'accepted', 'dispatched', 'in_transit', 'out_for_delivery')
           AND start_time < $3
           AND end_time > $2
         LIMIT 1`,
        [vehicleId, s.toISOString(), e.toISOString()]
      );
      return rows[0] || null;
    });

    if (prepared.errorResponse) {
      await client.query('ROLLBACK');
      return prepared;
    }

    const { payload } = prepared;
    const { rows: insertedRows } = await client.query(
      `INSERT INTO bookings (
        booking_code, tracking_id, invoice_number, customer_id, vehicle_id,
        customer_name, customer_mobile, customer_email, customer_address,
        pickup_location, drop_location, start_time, end_time, estimated_km,
        passengers_count, goods_type, goods_weight_kg, with_driver, notes,
        estimated_fare_inr, status, payment_status,
        gps_lat, gps_lng, gps_location_name, gps_speed_kmh, gps_progress_percent, gps_updated_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20,
        'pending', 'unpaid', 12.9716, 77.5946, $10, 0, 5, NOW()
      )
      RETURNING *`,
      [
        payload.bookingCode,
        payload.trackingId,
        payload.invoiceNumber,
        payload.customerId || null,
        vehicleId,
        payload.customerName,
        payload.customerMobile,
        payload.customerEmail,
        payload.customerAddress,
        payload.pickupLocation,
        payload.dropLocation,
        payload.startTime.toISOString(),
        payload.endTime.toISOString(),
        payload.estimatedKm,
        payload.passengersCount,
        payload.goodsType,
        payload.goodsWeightKg,
        payload.withDriver,
        payload.notes || null,
        payload.estimatedFareInr,
      ]
    );

    const saved = insertedRows[0];
    await client.query(
      `INSERT INTO delivery_tracking_events (booking_id, status, location_name, lat, lng, note)
       VALUES ($1, 'pending', $2, 12.9716, 77.5946, 'Booking created & awaiting dispatch approval.')`,
      [saved.id, payload.pickupLocation]
    );

    await client.query('COMMIT');
    committed = true;
    return { saved, vehicle };
  } catch (err) {
    if (!committed) await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

async function getBookingNotificationStatus(bookingCode) {
  if (isLocalMode()) {
    const data = readData();
    const b = data.bookings.find(
      (r) => r.booking_code.toUpperCase() === String(bookingCode).toUpperCase()
    );
    if (!b) return null;
    return {
      booking_code: b.booking_code,
      email_notification_status: b.email_notification_status,
      whatsapp_notification_status: b.whatsapp_notification_status,
      customer_email_status: b.customer_email_status,
      notification_attempts: b.notification_attempts,
      last_notification_error: b.last_notification_error,
    };
  }

  const { rows } = await db.query(
    `SELECT booking_code, email_notification_status, whatsapp_notification_status,
            customer_email_status, notification_attempts, last_notification_error
     FROM bookings WHERE booking_code = $1`,
    [bookingCode]
  );
  return rows[0] || null;
}

async function findBookingForTracking(codeOrTrackingId, mobile) {
  const codeUpper = String(codeOrTrackingId || '').trim().toUpperCase();
  if (isLocalMode()) {
    const data = readData();
    const b = data.bookings.find(
      (r) =>
        (r.booking_code.toUpperCase() === codeUpper ||
          (r.tracking_id || '').toUpperCase() === codeUpper) &&
        r.customer_mobile === mobile
    );
    if (!b) return null;
    const v = data.vehicles.find((veh) => veh.id === b.vehicle_id);
    const d = b.assigned_driver_id
      ? data.drivers.find((drv) => drv.id === b.assigned_driver_id)
      : null;
    const events = (data.delivery_tracking_events || [])
      .filter((e) => e.booking_id === b.id)
      .sort((a, x) => new Date(a.created_at).getTime() - new Date(x.created_at).getTime());
    return {
      ...b,
      vehicle_type: v?.type,
      vehicle_model: v?.model,
      registration_number: v?.registration_number,
      capacity_label: v?.capacity_label,
      driver_name: d?.name || null,
      driver_mobile: d?.mobile || null,
      events,
    };
  }

  const { rows } = await db.query(
    `SELECT b.*, v.type AS vehicle_type, v.model AS vehicle_model,
            v.registration_number, v.capacity_label,
            d.name AS driver_name, d.mobile AS driver_mobile
     FROM bookings b
     JOIN vehicles v ON v.id = b.vehicle_id
     LEFT JOIN drivers d ON d.id = b.assigned_driver_id
     WHERE (UPPER(b.booking_code) = $1 OR UPPER(b.tracking_id) = $1) AND b.customer_mobile = $2
     LIMIT 1`,
    [codeUpper, mobile]
  );
  if (!rows[0]) return null;
  const { rows: events } = await db.query(
    `SELECT * FROM delivery_tracking_events WHERE booking_id = $1 ORDER BY created_at ASC`,
    [rows[0].id]
  );
  return { ...rows[0], events };
}

async function getBookingForInvoice(bookingCode) {
  const codeUpper = String(bookingCode || '').trim().toUpperCase();
  if (isLocalMode()) {
    const data = readData();
    const b = data.bookings.find(
      (r) =>
        r.booking_code.toUpperCase() === codeUpper ||
        (r.tracking_id || '').toUpperCase() === codeUpper
    );
    if (!b) return null;
    const v = data.vehicles.find((veh) => veh.id === b.vehicle_id);
    const d = b.assigned_driver_id
      ? data.drivers.find((drv) => drv.id === b.assigned_driver_id)
      : null;
    return {
      ...b,
      vehicle_type: v?.type,
      vehicle_model: v?.model,
      registration_number: v?.registration_number,
      price_per_km: v?.price_per_km,
      price_per_day: v?.price_per_day,
      driver_name: d?.name || null,
      driver_mobile: d?.mobile || null,
    };
  }

  const { rows } = await db.query(
    `SELECT b.*, v.type AS vehicle_type, v.model AS vehicle_model,
            v.registration_number, v.price_per_km, v.price_per_day,
            d.name AS driver_name, d.mobile AS driver_mobile
     FROM bookings b
     JOIN vehicles v ON v.id = b.vehicle_id
     LEFT JOIN drivers d ON d.id = b.assigned_driver_id
     WHERE UPPER(b.booking_code) = $1 OR UPPER(b.tracking_id) = $1
     LIMIT 1`,
    [codeUpper]
  );
  return rows[0] || null;
}

async function markBookingPayment({ bookingCode, paymentStatus, paymentMethod, paymentId }) {
  const codeUpper = String(bookingCode || '').trim().toUpperCase();
  if (isLocalMode()) {
    const data = readData();
    const b = data.bookings.find((r) => r.booking_code.toUpperCase() === codeUpper);
    if (!b) return null;
    const now = new Date().toISOString();
    b.payment_status = paymentStatus;
    b.payment_method = paymentMethod;
    b.payment_id = paymentId;
    b.paid_at = paymentStatus === 'paid' ? now : null;
    b.updated_at = now;
    writeData(data);
    return b;
  }

  const { rows } = await db.query(
    `UPDATE bookings
     SET payment_status = $1,
         payment_method = $2,
         payment_id = $3,
         paid_at = CASE WHEN $1 = 'paid' THEN NOW() ELSE NULL END,
         updated_at = NOW()
     WHERE UPPER(booking_code) = $4
     RETURNING *`,
    [paymentStatus, paymentMethod, paymentId, codeUpper]
  );
  return rows[0] || null;
}

async function cancelBookingByCustomer(bookingCode, mobile) {
  if (isLocalMode()) {
    const data = readData();
    const b = data.bookings.find(
      (r) =>
        r.booking_code.toUpperCase() === bookingCode.toUpperCase() &&
        r.customer_mobile === mobile
    );
    if (!b) return { notFound: true };
    if (!['pending', 'accepted'].includes(b.status)) {
      return { invalidStatus: b.status };
    }
    b.status = 'cancelled';
    b.updated_at = new Date().toISOString();
    writeData(data);
    return { cancelled: true };
  }

  const { rows } = await db.query(
    `SELECT id, status FROM bookings
     WHERE UPPER(booking_code) = $1 AND customer_mobile = $2 LIMIT 1`,
    [bookingCode, mobile]
  );
  const booking = rows[0];
  if (!booking) return { notFound: true };
  if (!['pending', 'accepted'].includes(booking.status)) {
    return { invalidStatus: booking.status };
  }
  await db.query(
    `UPDATE bookings SET status = 'cancelled', updated_at = NOW() WHERE id = $1`,
    [booking.id]
  );
  return { cancelled: true };
}

// ---------------- NOTIFICATIONS ----------------

async function getFullBookingById(bookingId) {
  if (isLocalMode()) {
    const data = readData();
    const b = data.bookings.find((r) => r.id === Number(bookingId));
    if (!b) return null;
    const v = data.vehicles.find((veh) => veh.id === b.vehicle_id);
    const d = b.assigned_driver_id
      ? data.drivers.find((drv) => drv.id === b.assigned_driver_id)
      : null;
    return {
      ...b,
      vehicle_type: v?.type,
      vehicle_model: v?.model,
      registration_number: v?.registration_number,
      driver_name: d?.name || null,
      driver_mobile: d?.mobile || null,
    };
  }

  const { rows } = await db.query(
    `SELECT b.*, v.type AS vehicle_type, v.model AS vehicle_model, v.registration_number,
            d.name AS driver_name, d.mobile AS driver_mobile
     FROM bookings b
     JOIN vehicles v ON v.id = b.vehicle_id
     LEFT JOIN drivers d ON d.id = b.assigned_driver_id
     WHERE b.id = $1`,
    [bookingId]
  );
  return rows[0] || null;
}

async function logNotificationAttempt({
  bookingId,
  channel,
  recipient,
  status,
  attemptNumber,
  errorMessage,
}) {
  if (isLocalMode()) {
    const data = readData();
    data.counters.notification_logs += 1;
    data.notification_logs.push({
      id: data.counters.notification_logs,
      booking_id: bookingId,
      channel,
      recipient,
      status,
      attempt_number: attemptNumber,
      error_message: errorMessage,
      created_at: new Date().toISOString(),
    });
    writeData(data);
    return;
  }

  await db.query(
    `INSERT INTO notification_logs (booking_id, channel, recipient, status, attempt_number, error_message)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [bookingId, channel, recipient, status, attemptNumber, errorMessage]
  );
}

async function updateBookingNotificationFlags({
  bookingId,
  emailStatus,
  whatsappStatus,
  customerEmailStatus,
  lastError,
}) {
  if (isLocalMode()) {
    const data = readData();
    const b = data.bookings.find((r) => r.id === Number(bookingId));
    if (b) {
      b.email_notification_status = emailStatus;
      b.whatsapp_notification_status = whatsappStatus;
      b.customer_email_status = customerEmailStatus;
      b.notification_attempts += 1;
      b.last_notification_error = lastError;
      b.updated_at = new Date().toISOString();
      writeData(data);
    }
    return;
  }

  await db.query(
    `UPDATE bookings
     SET email_notification_status = $1,
         whatsapp_notification_status = $2,
         customer_email_status = $3,
         notification_attempts = notification_attempts + 1,
         last_notification_error = $4,
         updated_at = NOW()
     WHERE id = $5`,
    [emailStatus, whatsappStatus, customerEmailStatus, lastError, bookingId]
  );
}

// ---------------- ADMIN ----------------

async function getAdminSummary() {
  if (isLocalMode()) {
    const data = readData();
    const todayKey = getISTDateKey(new Date());
    const monthKey = getISTMonthKey(new Date());

    let todayBookings = 0;
    let todayEarningsInr = 0;
    let monthBookings = 0;
    let monthEarningsInr = 0;
    let pendingBookings = 0;
    let failedNotificationsCount = 0;

    for (const b of data.bookings) {
      const bDay = getISTDateKey(b.created_at);
      const bMonth = getISTMonthKey(b.created_at);
      const countsAsRevenue =
        ['accepted', 'dispatched', 'in_transit', 'out_for_delivery', 'completed'].includes(
          b.status
        ) || b.payment_status === 'paid';

      if (bDay === todayKey) {
        todayBookings += 1;
        if (countsAsRevenue) todayEarningsInr += Number(b.estimated_fare_inr);
      }
      if (bMonth === monthKey) {
        monthBookings += 1;
        if (countsAsRevenue) monthEarningsInr += Number(b.estimated_fare_inr);
      }
      if (b.status === 'pending') pendingBookings += 1;
      if (
        b.email_notification_status === 'failed' ||
        b.whatsapp_notification_status === 'failed'
      ) {
        failedNotificationsCount += 1;
      }
    }

    return {
      todayBookings,
      todayEarningsInr,
      monthBookings,
      monthEarningsInr,
      pendingBookings,
      failedNotificationsCount,
    };
  }

  const { rows } = await db.query(`
    SELECT
      COUNT(*) FILTER (
        WHERE (created_at AT TIME ZONE 'Asia/Kolkata')::date = (NOW() AT TIME ZONE 'Asia/Kolkata')::date
      )::int AS today_bookings,
      COALESCE(SUM(estimated_fare_inr) FILTER (
        WHERE (created_at AT TIME ZONE 'Asia/Kolkata')::date = (NOW() AT TIME ZONE 'Asia/Kolkata')::date
          AND status IN ('accepted', 'dispatched', 'in_transit', 'out_for_delivery', 'completed')
      ), 0)::numeric(12,2) AS today_earnings_inr,
      COUNT(*) FILTER (
        WHERE DATE_TRUNC('month', created_at AT TIME ZONE 'Asia/Kolkata') =
              DATE_TRUNC('month', NOW() AT TIME ZONE 'Asia/Kolkata')
      )::int AS month_bookings,
      COALESCE(SUM(estimated_fare_inr) FILTER (
        WHERE DATE_TRUNC('month', created_at AT TIME ZONE 'Asia/Kolkata') =
              DATE_TRUNC('month', NOW() AT TIME ZONE 'Asia/Kolkata')
          AND status IN ('accepted', 'dispatched', 'in_transit', 'out_for_delivery', 'completed')
      ), 0)::numeric(12,2) AS month_earnings_inr,
      COUNT(*) FILTER (WHERE status = 'pending')::int AS pending_bookings,
      COUNT(*) FILTER (
        WHERE email_notification_status = 'failed' OR whatsapp_notification_status = 'failed'
      )::int AS failed_notifications_count
    FROM bookings
  `);
  const s = rows[0];
  return {
    todayBookings: s.today_bookings,
    todayEarningsInr: Number(s.today_earnings_inr),
    monthBookings: s.month_bookings,
    monthEarningsInr: Number(s.month_earnings_inr),
    pendingBookings: s.pending_bookings,
    failedNotificationsCount: s.failed_notifications_count,
  };
}

async function listAdminBookings({ status, type, failedOnly, search } = {}) {
  if (isLocalMode()) {
    const data = readData();
    const q = search ? String(search).trim().toLowerCase() : '';
    return data.bookings
      .map((b) => {
        const v = data.vehicles.find((veh) => veh.id === b.vehicle_id);
        const d = b.assigned_driver_id
          ? data.drivers.find((drv) => drv.id === b.assigned_driver_id)
          : null;
        return {
          ...b,
          vehicle_type: v?.type,
          vehicle_model: v?.model,
          registration_number: v?.registration_number,
          driver_name: d?.name || null,
          driver_mobile: d?.mobile || null,
        };
      })
      .filter((b) => (!status || status === 'all' ? true : b.status === status))
      .filter((b) => (!type || type === 'all' ? true : b.vehicle_type === type))
      .filter((b) =>
        failedOnly
          ? b.email_notification_status === 'failed' ||
            b.whatsapp_notification_status === 'failed'
          : true
      )
      .filter((b) => {
        if (!q) return true;
        return (
          b.booking_code.toLowerCase().includes(q) ||
          (b.tracking_id || '').toLowerCase().includes(q) ||
          b.customer_name.toLowerCase().includes(q) ||
          b.customer_mobile.toLowerCase().includes(q) ||
          (b.registration_number || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }

  const conditions = [];
  const params = [];
  if (status && status !== 'all') {
    params.push(status);
    conditions.push(`b.status = $${params.length}`);
  }
  if (type && type !== 'all') {
    params.push(type);
    conditions.push(`v.type = $${params.length}`);
  }
  if (failedOnly) {
    conditions.push(
      `(b.email_notification_status = 'failed' OR b.whatsapp_notification_status = 'failed')`
    );
  }
  if (search && String(search).trim()) {
    params.push(`%${String(search).trim()}%`);
    const idx = params.length;
    conditions.push(
      `(b.booking_code ILIKE $${idx} OR b.tracking_id ILIKE $${idx} OR b.customer_name ILIKE $${idx} OR b.customer_mobile ILIKE $${idx} OR v.registration_number ILIKE $${idx})`
    );
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const { rows } = await db.query(
    `SELECT b.*, v.type AS vehicle_type, v.model AS vehicle_model, v.registration_number,
            d.name AS driver_name, d.mobile AS driver_mobile
     FROM bookings b
     JOIN vehicles v ON v.id = b.vehicle_id
     LEFT JOIN drivers d ON d.id = b.assigned_driver_id
     ${where}
     ORDER BY b.created_at DESC
     LIMIT 200`,
    params
  );
  return rows;
}

async function updateDeliveryStatusAndGps({
  bookingId,
  status,
  locationName,
  lat,
  lng,
  speedKmh,
  progressPercent,
  note,
}) {
  const defaultProgress = STATUS_PROGRESS_DEFAULT[status] ?? 20;

  if (isLocalMode()) {
    const data = readData();
    const b = data.bookings.find((r) => r.id === Number(bookingId));
    if (!b) return null;
    const now = new Date().toISOString();
    if (status) b.status = status;
    if (locationName) b.gps_location_name = locationName;
    if (lat !== undefined && lat !== null) b.gps_lat = Number(lat);
    if (lng !== undefined && lng !== null) b.gps_lng = Number(lng);
    if (speedKmh !== undefined && speedKmh !== null) b.gps_speed_kmh = Number(speedKmh);
    b.gps_progress_percent =
      progressPercent !== undefined && progressPercent !== null
        ? Number(progressPercent)
        : status
          ? defaultProgress
          : b.gps_progress_percent;
    b.gps_updated_at = now;
    b.updated_at = now;

    data.counters.delivery_tracking_events += 1;
    data.delivery_tracking_events.push({
      id: data.counters.delivery_tracking_events,
      booking_id: b.id,
      status: b.status,
      location_name: b.gps_location_name || b.pickup_location,
      lat: b.gps_lat,
      lng: b.gps_lng,
      note: note || `Status updated to ${b.status.replace(/_/g, ' ')}`,
      created_at: now,
    });

    writeData(data);
    return b;
  }

  const { rows } = await db.query(
    `UPDATE bookings
     SET status = COALESCE($1, status),
         gps_location_name = COALESCE($2, gps_location_name),
         gps_lat = COALESCE($3, gps_lat),
         gps_lng = COALESCE($4, gps_lng),
         gps_speed_kmh = COALESCE($5, gps_speed_kmh),
         gps_progress_percent = COALESCE($6, gps_progress_percent),
         gps_updated_at = NOW(),
         updated_at = NOW()
     WHERE id = $7
     RETURNING *`,
    [
      status ?? null,
      locationName ?? null,
      lat ?? null,
      lng ?? null,
      speedKmh ?? null,
      progressPercent ?? (status ? defaultProgress : null),
      bookingId,
    ]
  );
  if (!rows[0]) return null;
  const updated = rows[0];
  await db.query(
    `INSERT INTO delivery_tracking_events (booking_id, status, location_name, lat, lng, note)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [
      updated.id,
      updated.status,
      updated.gps_location_name || updated.pickup_location,
      updated.gps_lat,
      updated.gps_lng,
      note || `Status updated to ${updated.status.replace(/_/g, ' ')}`,
    ]
  );
  return updated;
}

async function updateBookingStatusById(bookingId, status) {
  return updateDeliveryStatusAndGps({
    bookingId,
    status,
    note: `Booking ${status.replace(/_/g, ' ')} by Admin.`,
  });
}

async function assignDriverToBooking(bookingId, driverId) {
  if (isLocalMode()) {
    const data = readData();
    if (driverId !== null) {
      const driver = data.drivers.find((d) => d.id === Number(driverId) && d.is_active);
      if (!driver) return { driverNotFound: true };
    }
    const b = data.bookings.find((r) => r.id === Number(bookingId));
    if (!b) return { bookingNotFound: true };
    b.assigned_driver_id = driverId;
    b.updated_at = new Date().toISOString();
    writeData(data);
    return { booking: { id: b.id, booking_code: b.booking_code, status: b.status } };
  }

  if (driverId !== null) {
    const { rows: dRows } = await db.query(
      `SELECT id FROM drivers WHERE id = $1 AND is_active = TRUE`,
      [driverId]
    );
    if (!dRows[0]) return { driverNotFound: true };
  }

  const { rows } = await db.query(
    `UPDATE bookings SET assigned_driver_id = $1, updated_at = NOW() WHERE id = $2 RETURNING id, booking_code, status`,
    [driverId, bookingId]
  );
  if (!rows[0]) return { bookingNotFound: true };
  return { booking: rows[0] };
}

async function listDrivers() {
  if (isLocalMode()) {
    const data = readData();
    return [...data.drivers].sort((a, b) => a.name.localeCompare(b.name));
  }
  const { rows } = await db.query(`SELECT * FROM drivers ORDER BY name ASC`);
  return rows;
}

async function createDriver({ name, mobile, licenseNumber }) {
  if (isLocalMode()) {
    const data = readData();
    if (data.drivers.some((d) => d.license_number === licenseNumber)) {
      const err = new Error('A driver with this license number already exists.');
      err.statusCode = 409;
      throw err;
    }
    data.counters.drivers += 1;
    const created = {
      id: data.counters.drivers,
      name,
      mobile,
      license_number: licenseNumber,
      is_active: true,
      created_at: new Date().toISOString(),
    };
    data.drivers.push(created);
    writeData(data);
    return created;
  }

  const { rows } = await db.query(
    `INSERT INTO drivers (name, mobile, license_number) VALUES ($1, $2, $3) RETURNING *`,
    [name, mobile, licenseNumber]
  );
  return rows[0];
}

module.exports = {
  isLocalMode,
  createCustomer,
  findCustomerByLogin,
  getCustomerById,
  listBookingsByCustomer,
  listVehicles,
  getVehicleById,
  createVehicle,
  updateVehicle,
  deleteVehicle,
  insertOtp,
  getLatestUnverifiedOtp,
  incrementOtpAttempts,
  markOtpVerified,
  findOverlappingBooking,
  createBookingTransaction,
  getBookingNotificationStatus,
  findBookingForTracking,
  getBookingForInvoice,
  markBookingPayment,
  cancelBookingByCustomer,
  getFullBookingById,
  logNotificationAttempt,
  updateBookingNotificationFlags,
  getAdminSummary,
  listAdminBookings,
  updateBookingStatusById,
  updateDeliveryStatusAndGps,
  assignDriverToBooking,
  listDrivers,
  createDriver,
};
